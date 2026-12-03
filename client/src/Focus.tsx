// وضع التركيز (بومودورو) — focus mode.
//
// A 25-minute study timer followed by a 5-minute break, driven by an
// absolute end timestamp so it stays accurate while the screen is open.
// Completing a full focus session calls recordFocusSession: the server
// adds the 25 minutes to the student's usage time for the day and
// awards +10 points in the shared pool (max 4 rewarded sessions/day).
// Timer state persists in localStorage so leaving and returning to the
// screen mid-session keeps the countdown honest.

import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Coffee, Lightbulb, Pause, Play, RotateCcw, Timer,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const FOCUS_SEC = 25 * 60;
const BREAK_SEC = 5 * 60;
const LS_KEY = "emtehanak.focus.v1";

type Phase = "idle" | "focus" | "break";
interface FocusState {
  phase: Phase;
  endAt: number | null; // epoch ms while running
  remaining: number; // seconds left when paused / idle display
  date: string; // local date the completed-session count belongs to
  sessions: number; // completed focus sessions today (this device)
}

function loadState(): FocusState {
  const today = localToday();
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const s = JSON.parse(raw) as FocusState;
      if (s.date !== today) return { phase: "idle", endAt: null, remaining: FOCUS_SEC, date: today, sessions: 0 };
      // A timer that expired long ago (the app was closed for hours) is
      // abandoned, not completed — a session only counts when it is
      // witnessed finishing around its real end.
      if (s.endAt !== null && Date.now() - s.endAt > 10 * 60 * 1000) {
        return { phase: "idle", endAt: null, remaining: FOCUS_SEC, date: today, sessions: s.sessions };
      }
      return s;
    }
  } catch { /* fresh state below */ }
  return { phase: "idle", endAt: null, remaining: FOCUS_SEC, date: today, sessions: 0 };
}

function saveState(s: FocusState): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(s));
  } catch { /* storage unavailable */ }
}

function beep(freq: number, delay = 0): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.value = 0.12;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const at = ctx.currentTime + delay;
    osc.start(at);
    osc.stop(at + 0.35);
  } catch { /* audio unavailable */ }
}

export function FocusScreen({ lang, token }: { lang: Lang; token: string | null }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<FocusState>(loadState);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [message, setMessage] = useState<string | null>(null);
  const recordedRef = useRef<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const recordM = useMutation({
    mutationFn: async () => await api.recordFocusSession({ token: token ?? "", localDate: localToday() }),
    onSuccess: (res) => {
      setMessage(res.pointsAwarded > 0
        ? t(lang, "focusDonePoints", { n: res.pointsAwarded })
        : t(lang, "focusDoneNoPoints"));
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
      void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
      void queryClient.invalidateQueries({ queryKey: ["weeklyLeague"] });
    },
    onError: () => setMessage(t(lang, "focusDoneNoPoints")),
  });

  // Tick while a phase is running; detect completion exactly once.
  useEffect(() => {
    if (!state.endAt) return;
    const iv = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(iv);
  }, [state.endAt]);

  useEffect(() => {
    if (!state.endAt) return;
    if (nowMs < state.endAt) return;
    const finishedPhase = state.phase;
    const finishKey = `${state.date}-${state.endAt}`;
    if (finishedPhase === "focus") {
      beep(880);
      beep(1174, 0.4);
      setState((s) => {
        const next: FocusState = { ...s, phase: "break", endAt: null, remaining: BREAK_SEC, sessions: s.sessions + 1 };
        saveState(next);
        return next;
      });
      if (token && recordedRef.current !== finishKey) {
        recordedRef.current = finishKey;
        recordM.mutate();
      } else if (!token) {
        setMessage(t(lang, "focusDoneNoPoints"));
      }
    } else if (finishedPhase === "break") {
      beep(660);
      setMessage(t(lang, "focusBreakDone"));
      setState((s) => {
        const next: FocusState = { ...s, phase: "idle", endAt: null, remaining: FOCUS_SEC };
        saveState(next);
        return next;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowMs, state.endAt, state.phase]);

  const running = state.endAt !== null;
  const totalForPhase = state.phase === "break" ? BREAK_SEC : FOCUS_SEC;
  const remainingSec = running
    ? Math.max(0, Math.ceil((state.endAt! - nowMs) / 1000))
    : state.remaining;
  const mm = `${Math.floor(remainingSec / 60)}`.padStart(2, "0");
  const ss = `${remainingSec % 60}`.padStart(2, "0");
  const frac = totalForPhase > 0 ? remainingSec / totalForPhase : 0;

  const update = (next: FocusState) => {
    saveState(next);
    setState(next);
  };

  const start = () => {
    setMessage(null);
    if (state.phase === "idle") {
      update({ ...state, phase: "focus", endAt: Date.now() + FOCUS_SEC * 1000, remaining: FOCUS_SEC });
    } else {
      update({ ...state, endAt: Date.now() + state.remaining * 1000 });
    }
    setNowMs(Date.now());
  };

  const pause = () => {
    if (!state.endAt) return;
    const rem = Math.max(0, Math.ceil((state.endAt - Date.now()) / 1000));
    update({ ...state, endAt: null, remaining: rem });
  };

  const reset = () => {
    update({ ...state, phase: "idle", endAt: null, remaining: FOCUS_SEC });
    setMessage(null);
  };

  const startBreak = () => {
    update({ ...state, phase: "break", endAt: Date.now() + BREAK_SEC * 1000, remaining: BREAK_SEC });
    setNowMs(Date.now());
  };

  const isBreak = state.phase === "break";

  return (
    <div>
      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="flex items-center gap-2 font-display text-lg font-bold">
          <Timer className="h-5 w-5 text-accent" /> {t(lang, "focusTitle")}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-dim">{t(lang, "focusDesc")}</p>
        <p className="mt-2 flex items-start gap-2 rounded-2xl bg-accentsoft px-3.5 py-2.5 text-sm leading-relaxed text-ink">
          <Lightbulb className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" />
          {t(lang, "focusHow")}
        </p>
      </div>

      <div className="rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
        <p className="flex items-center justify-center gap-2 font-display text-base font-bold"
          style={{ color: isBreak ? "var(--gold)" : "var(--accent)" }}>
          {isBreak ? <Coffee className="h-5 w-5" /> : <Timer className="h-5 w-5" />}
          {isBreak ? t(lang, "focusPhaseBreak") : t(lang, "focusPhaseStudy")}
        </p>
        <p className="my-3 font-display text-6xl font-black tabular-nums tracking-tight" dir="ltr">
          {mm}:{ss}
        </p>
        <div className="mx-auto mb-5 h-2.5 w-full max-w-xs overflow-hidden rounded-full bg-surface2">
          <div className="h-full rounded-full transition-all duration-300"
            style={{ width: `${Math.round(frac * 100)}%`, background: isBreak ? "var(--gold)" : "var(--accent)" }} />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {state.phase === "idle" && (
            <button type="button" onClick={start}
              className="flex min-h-13 items-center justify-center gap-2 rounded-2xl bg-accent px-6 font-display text-lg font-bold text-white">
              <Play className="h-5.5 w-5.5" /> {t(lang, "focusStart")}
            </button>
          )}
          {state.phase !== "idle" && !running && state.remaining === totalForPhase && state.phase === "break" && (
            <button type="button" onClick={startBreak}
              className="flex min-h-13 items-center justify-center gap-2 rounded-2xl px-6 font-display text-lg font-bold text-white" style={{ background: "var(--gold)" }}>
              <Coffee className="h-5.5 w-5.5" /> {t(lang, "focusStartBreak")}
            </button>
          )}
          {state.phase !== "idle" && running && (
            <button type="button" onClick={pause}
              className="flex min-h-13 items-center justify-center gap-2 rounded-2xl bg-accent px-6 font-display text-lg font-bold text-white">
              <Pause className="h-5.5 w-5.5" /> {t(lang, "focusPause")}
            </button>
          )}
          {state.phase !== "idle" && !running && !(state.phase === "break" && state.remaining === totalForPhase) && (
            <button type="button" onClick={start}
              className="flex min-h-13 items-center justify-center gap-2 rounded-2xl bg-accent px-6 font-display text-lg font-bold text-white">
              <Play className="h-5.5 w-5.5" /> {t(lang, "focusResume")}
            </button>
          )}
          {state.phase !== "idle" && (
            <button type="button" onClick={reset}
              className="flex min-h-13 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-5 font-bold text-ink">
              <RotateCcw className="h-5 w-5" /> {t(lang, "focusReset")}
            </button>
          )}
          {isBreak && (
            <button type="button" onClick={reset}
              className="flex min-h-13 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-5 font-bold text-ink">
              {t(lang, "focusSkipBreak")}
            </button>
          )}
        </div>

        <p className="mt-4 text-sm font-bold text-dim">{t(lang, "focusSessionsToday", { n: state.sessions })}</p>
        {message && (
          <p className="pop-in mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" role="status"
            style={{ background: "var(--good-soft)", color: "var(--good)" }}>
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
