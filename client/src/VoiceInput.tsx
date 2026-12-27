// الإدخال الصوتي للمساعد — shared voice-input state machine + bar
// for both assistant surfaces (full screen + floating widget), in
// both editions (the code is client-side, so Pages gets it too).
//
// Why this exists: tapping «اسأل بصوتك» used to be a silent no-op
// whenever the recognizer errored at once (mic permission denied
// earlier, service blocked, offline) — the menu closed, no prompt,
// no listening UI, no error (owner's live report, 2026-12-27). The
// flow here can never do that:
//   tap → «requesting» UI immediately + getUserMedia permission
//   prompt → recognizer starts → «listening» UI with the live
//   transcript streaming into the composer → on finish the question
//   auto-sends (unless the student turned auto-send off, then it
//   stays in the box to review/edit first).
// Every failure — unsupported browser, blocked permission, insecure
// page, silence, no network, no microphone, a recognizer that never
// starts — shows a clear Arabic explanation with retry + type
// instead. Nothing fails silently.

import { useEffect, useRef, useState } from "react";
import { Keyboard, Loader2, Mic, RotateCcw, Square, X } from "lucide-react";
import type { Lang } from "./i18n";
import {
  classifyMicError, requestMicPermission, speechRecognitionSupported,
  startListening, type ListenHandle, type MicErrorKind,
} from "./voice";

export type VoicePhase = "idle" | "requesting" | "listening";

const AUTOSEND_KEY = "emtehanak-voice-autosend";

export interface VoiceInput {
  phase: VoicePhase;
  /** True while requesting permission or listening (composer stop state). */
  active: boolean;
  error: MicErrorKind | null;
  /** Live transcript of the current attempt ("" until speech lands). */
  transcript: string;
  autoSend: boolean;
  setAutoSend: (v: boolean) => void;
  toggle: () => void;
  stop: () => void;
  clearError: () => void;
}

export function useVoiceInput(opts: {
  lang: Lang;
  /** Live transcript, streamed as the student speaks. */
  onTranscript: (text: string) => void;
  /** Final transcript when listening ends and auto-send is on. */
  onFinal: (text: string) => void;
}): VoiceInput {
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [error, setError] = useState<MicErrorKind | null>(null);
  const [transcript, setTranscript] = useState("");
  const [autoSend, setAutoSendState] = useState<boolean>(() => {
    try { return window.localStorage.getItem(AUTOSEND_KEY) !== "0"; } catch { return true; }
  });
  const handleRef = useRef<ListenHandle | null>(null);
  const sessionRef = useRef(0);
  const transcriptRef = useRef("");
  const errorRef = useRef<MicErrorKind | null>(null);
  const userStoppedRef = useRef(false);
  const watchdogRef = useRef<number | null>(null);
  // Latest callbacks, so onEnd never sends through a stale closure.
  const cbRef = useRef(opts);
  cbRef.current = opts;
  const autoSendRef = useRef(autoSend);
  autoSendRef.current = autoSend;

  const setAutoSend = (v: boolean) => {
    setAutoSendState(v);
    try { window.localStorage.setItem(AUTOSEND_KEY, v ? "1" : "0"); } catch { /* private mode */ }
  };

  const clearWatchdog = () => {
    if (watchdogRef.current !== null) {
      window.clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }
  };

  const finish = (session: number) => {
    if (session !== sessionRef.current) return;
    clearWatchdog();
    handleRef.current = null;
    setPhase("idle");
    const q = transcriptRef.current.trim();
    const err = errorRef.current;
    if (q.length >= 2 && autoSendRef.current && err !== "blocked" && err !== "insecure") {
      setError(null);
      errorRef.current = null;
      cbRef.current.onFinal(q);
      return;
    }
    // No usable transcript: surface WHY (never a silent close),
    // unless the student stopped it themselves with nothing said.
    if (q.length < 2 && err && !(userStoppedRef.current && (err === "unknown" || err === "no-speech"))) {
      setError(err);
    } else if (q.length < 2 && !err && !userStoppedRef.current) {
      setError("no-speech");
    }
  };

  const stop = () => {
    userStoppedRef.current = true;
    if (handleRef.current) {
      handleRef.current.stop(); // onEnd → finish()
    } else if (phase !== "idle") {
      // Still waiting on the permission prompt: cancel the attempt.
      sessionRef.current += 1;
      clearWatchdog();
      setPhase("idle");
    }
  };

  const toggle = () => {
    if (phase !== "idle") {
      stop();
      return;
    }
    const session = ++sessionRef.current;
    userStoppedRef.current = false;
    errorRef.current = null;
    transcriptRef.current = "";
    setTranscript("");
    setError(null);
    // The requesting UI shows in the same tap — the student always
    // sees that something is happening, prompt or no prompt.
    setPhase("requesting");
    if (!speechRecognitionSupported()) {
      setPhase("idle");
      setError("unsupported");
      return;
    }
    void (async () => {
      const perm = await requestMicPermission();
      if (session !== sessionRef.current) return; // cancelled meanwhile
      if (perm === "blocked" || perm === "insecure") {
        setPhase("idle");
        setError(perm);
        return;
      }
      const handle = startListening({
        lang: cbRef.current.lang === "ar" ? "ar-EG" : "en-US",
        onStart: () => {
          if (session !== sessionRef.current) return;
          clearWatchdog();
          setPhase("listening");
        },
        onText: (text) => {
          if (session !== sessionRef.current) return;
          transcriptRef.current = text;
          setTranscript(text);
          cbRef.current.onTranscript(text);
        },
        onError: (code) => {
          if (session !== sessionRef.current) return;
          // "aborted" is what Chrome reports for our own stop().
          if (code === "aborted" && userStoppedRef.current) return;
          errorRef.current = classifyMicError(code);
        },
        onEnd: () => finish(session),
      });
      if (session !== sessionRef.current) {
        handle?.stop();
        return;
      }
      if (!handle) {
        setPhase("idle");
        setError(errorRef.current ?? "unknown");
        return;
      }
      handleRef.current = handle;
      // Watchdog: permission granted but the recognizer never
      // actually starts (seen on some Android Chrome builds) —
      // explain and offer a retry instead of hanging forever.
      watchdogRef.current = window.setTimeout(() => {
        if (session !== sessionRef.current) return;
        errorRef.current = "unknown";
        try { handle.stop(); } catch { /* already gone */ }
        finish(session);
      }, 8000);
    })();
  };

  useEffect(() => () => {
    sessionRef.current += 1;
    clearWatchdog();
    handleRef.current?.stop();
  }, []);

  return {
    phase,
    active: phase !== "idle",
    error,
    transcript,
    autoSend,
    setAutoSend,
    toggle,
    stop,
    clearError: () => { setError(null); errorRef.current = null; },
  };
}

// ---------- the bar: requesting / listening / error, always visible ----------

const ERROR_TEXT: Record<MicErrorKind, { ar: string; en: string }> = {
  unsupported: {
    ar: "المتصفح ده مش بيدعم الكلام بالصوت. جرّب تفتح الموقع من متصفح Chrome على الموبايل، أو اكتب سؤالك وهرد عليك على طول.",
    en: "This browser doesn't support voice input. Try opening the site in Chrome on your phone, or type your question instead.",
  },
  blocked: {
    ar: "إذن الميكروفون مقفول للموقع ده، فمش قادر أسمعك. افتح إعدادات الموقع من علامة القفل اللي جنب عنوان الموقع في Chrome واسمح بالميكروفون، واتأكد كمان إن Chrome نفسه مسموح له بالميكروفون من إعدادات الموبايل، وبعدين جرّب تاني — أو اكتب سؤالك.",
    en: "Microphone permission is blocked for this site, so I can't hear you. Allow the microphone from the lock icon next to the site address in Chrome (and check Chrome's own mic permission in your phone settings), then try again — or type your question.",
  },
  insecure: {
    ar: "الصوت بيشتغل بس لما الموقع يكون مفتوح باتصال آمن (https). افتح الموقع من رابطه الرسمي وجرّب تاني، أو اكتب سؤالك.",
    en: "Voice input only works over a secure connection (https). Open the site from its official link and try again, or type your question.",
  },
  "no-speech": {
    ar: "مسمعتش حاجة المرة دي. قرّب الموبايل منك واتكلم بصوت واضح، وجرّب تاني — أو اكتب سؤالك.",
    en: "I didn't hear anything that time. Hold the phone closer, speak clearly, and try again — or type your question.",
  },
  network: {
    ar: "التعرّف على الصوت في Chrome محتاج إنترنت، والاتصال مش واصل دلوقتي. اتأكد من النت وجرّب تاني، أو اكتب سؤالك.",
    en: "Chrome's voice recognition needs an internet connection, which isn't reachable right now. Check your connection and try again, or type your question.",
  },
  capture: {
    ar: "مش لاقي ميكروفون شغال — ممكن يكون مستخدم في تطبيق تاني. اقفل أي تطبيق بيستخدم الميكروفون وجرّب تاني، أو اكتب سؤالك.",
    en: "No working microphone was found — it may be busy in another app. Close anything using the mic and try again, or type your question.",
  },
  unknown: {
    ar: "حصلت مشكلة في تشغيل الميكروفون. جرّب تاني، ولو فضلت كده اقفل الصفحة وافتحها من جديد — أو اكتب سؤالك وهرد عليك.",
    en: "Something went wrong starting the microphone. Try again, and if it persists reload the page — or type your question.",
  },
};

export function VoiceInputBar({ lang, voice, onTypeInstead }: {
  lang: Lang;
  voice: VoiceInput;
  /** Focuses the composer so the student can type instead. */
  onTypeInstead: () => void;
}) {
  const ar = lang === "ar";
  // The full assistant screen can be taller than the phone: bring
  // the bar (and its retry / type-instead buttons) into view the
  // moment it appears, so the explanation is never below the fold.
  const barRef = useRef<HTMLDivElement | null>(null);
  const shown = voice.phase !== "idle" || voice.error !== null;
  useEffect(() => {
    if (shown) barRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [shown, voice.phase, voice.error]);
  if (voice.phase === "requesting") {
    return (
      <div ref={barRef} role="status" className="flex items-center gap-2 rounded-2xl px-3.5 py-3 text-sm font-bold"
        style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
        <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
        <span className="min-w-0 flex-1 leading-relaxed">
          {ar
            ? "بنطلب إذن الميكروفون… لو ظهرت لك رسالة إذن دوس «سماح» عشان أقدر أسمعك."
            : "Asking for microphone permission… if a prompt appears, tap Allow so I can hear you."}
        </span>
        <button type="button" onClick={voice.stop}
          className="min-h-9 shrink-0 rounded-full border border-line bg-surface px-3 text-xs font-black text-ink">
          {ar ? "إلغاء" : "Cancel"}
        </button>
      </div>
    );
  }
  if (voice.phase === "listening") {
    return (
      <div ref={barRef} role="status" className="rounded-2xl px-3.5 py-3"
        style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
        <p className="flex items-center gap-2 text-sm font-black">
          <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
            <span aria-hidden="true" className="anim-bubble-ping absolute inset-0 rounded-full" style={{ background: "var(--accent)" }} />
            <Mic className="relative h-5 w-5 animate-pulse" />
          </span>
          {ar ? "بسمعك… اتكلم دلوقتي" : "Listening… speak now"}
        </p>
        <p className="mt-1.5 min-h-6 text-sm font-bold leading-relaxed text-ink" aria-live="polite">
          {voice.transcript || (ar ? "كلامك هيظهر هنا وانت بتتكلم…" : "Your words will appear here as you speak…")}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" onClick={voice.stop}
            className="flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-black text-white transition active:scale-[0.98]"
            style={{ background: "var(--bad)" }}>
            <Square className="h-4 w-4" />
            {voice.autoSend ? (ar ? "خلصت، ابعت" : "Done, send") : (ar ? "خلصت" : "Done")}
          </button>
          <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-line bg-surface px-3 text-xs font-black text-ink">
            <input type="checkbox" checked={voice.autoSend}
              onChange={(e) => voice.setAutoSend(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]" />
            {ar ? "ابعت تلقائيًا بعد ما أخلص كلام" : "Send automatically when I finish"}
          </label>
        </div>
      </div>
    );
  }
  if (voice.error) {
    return (
      <div ref={barRef} role="alert" className="rounded-2xl px-3.5 py-3"
        style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
        <p className="flex items-start gap-2 text-sm font-bold leading-relaxed">
          <Mic className="mt-0.5 h-5 w-5 shrink-0" />
          <span className="min-w-0 flex-1">{ar ? ERROR_TEXT[voice.error].ar : ERROR_TEXT[voice.error].en}</span>
          <button type="button" onClick={voice.clearError} aria-label={ar ? "إغلاق" : "Dismiss"}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
            <X className="h-4 w-4" />
          </button>
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button type="button" onClick={voice.toggle}
            className="flex min-h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-black text-white transition active:scale-[0.98]">
            <RotateCcw className="h-4 w-4" />
            {ar ? "جرّب تاني" : "Try again"}
          </button>
          <button type="button" onClick={() => { voice.clearError(); onTypeInstead(); }}
            className="flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-sm font-black text-ink transition active:scale-[0.98]">
            <Keyboard className="h-4 w-4" />
            {ar ? "اكتب سؤالك بدل كده" : "Type your question instead"}
          </button>
        </div>
      </div>
    );
  }
  return null;
}
