// الصوت — voice conversation helpers for the smart assistant.
//
// Speech IN uses the browser's built-in speech recognition (the Web
// Speech API) — the only microphone path available to the page; where
// the browser has none, callers show the "not supported" note and the
// student keeps typing. Speech OUT never uses the device synthesizer
// (the robotic phone voice the owner rejected): it plays the
// platform's natural production voice through `getAssistantAudio`,
// which voices the server's stored answer chunk by chunk.

import { api } from "./api";

// ---------- speech recognition (student speaks) ----------

interface RecognitionResultItem { transcript: string }
interface RecognitionResult { isFinal: boolean; 0: RecognitionResultItem }
interface RecognitionEvent { results: ArrayLike<RecognitionResult> }
interface RecognitionErrorEvent { error: string }
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type RecognitionCtor = new () => SpeechRecognitionLike;

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function speechRecognitionSupported(): boolean {
  return typeof window !== "undefined" && recognitionCtor() !== null;
}

export interface ListenHandle { stop: () => void }

/**
 * Starts listening. `onText` receives the running transcript (interim
 * + final concatenated); `onEnd` fires once when recognition stops for
 * any reason (silence, stop(), error). Returns null when unsupported.
 *
 * With `continuous: true` (the memorisation recitation checker, where
 * the student speaks a whole text) the recognizer runs in continuous
 * mode and silently restarts whenever the browser ends a session on
 * its own (a pause in speech), accumulating the transcript across
 * restarts — `onEnd` then fires only on stop() or a fatal error
 * (microphone permission and the like).
 */
export function startListening(opts: {
  lang: "ar-EG" | "en-US";
  onText: (text: string) => void;
  onEnd: () => void;
  onError?: (error: string) => void;
  continuous?: boolean;
}): ListenHandle | null {
  const Ctor = recognitionCtor();
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = opts.lang;
  rec.interimResults = true;
  rec.continuous = !!opts.continuous;
  rec.maxAlternatives = 1;
  let finalText = "";
  // How many of the current session's results were already folded
  // into finalText — a final result is appended exactly once, and the
  // count resets whenever a continuous session restarts (its results
  // list starts over while finalText carries on).
  let finalCount = 0;
  let ended = false;
  let stopped = false;
  const end = () => {
    if (ended) return;
    ended = true;
    opts.onEnd();
  };
  const restart = (): boolean => {
    finalCount = 0;
    try {
      rec.start();
      return true;
    } catch {
      return false;
    }
  };
  rec.onresult = (e) => {
    let interim = "";
    for (let i = 0; i < e.results.length; i++) {
      const r = e.results[i]!;
      if (r.isFinal) {
        if (i >= finalCount) {
          finalText += r[0].transcript;
          finalCount = i + 1;
        }
      } else {
        interim += r[0].transcript;
      }
    }
    opts.onText((finalText + interim).trim());
  };
  rec.onerror = (e) => {
    // In continuous mode a "no-speech" pause is not the end of the
    // recitation — the session restarts (onend follows the error).
    if (opts.continuous && !stopped && (e.error === "no-speech" || e.error === "aborted")) return;
    opts.onError?.(e.error);
    end();
  };
  rec.onend = () => {
    if (opts.continuous && !stopped && !ended) {
      if (restart()) return;
    }
    end();
  };
  try {
    rec.start();
  } catch {
    return null;
  }
  return {
    stop: () => {
      stopped = true;
      try { rec.stop(); } catch { /* already stopped */ }
    },
  };
}

// ---------- assistant speech out (the robot speaks) ----------

/**
 * Plays one stored assistant answer aloud, chunk by chunk, through
 * the platform voice. One instance per chat surface; `play` stops any
 * current playback first, and `onState` reports speaking on/off so the
 * UI can show the stop button and the robot's speaking state.
 */
export class AnswerSpeaker {
  private audio: HTMLAudioElement | null = null;
  private session = 0;
  private cache = new Map<string, Promise<{ ok: boolean; url: string | null; total: number }>>();

  constructor(private onState: (speaking: boolean) => void) {}

  private fetchChunk(token: string, answerId: number, index: number, lang: "ar" | "en") {
    const key = `${answerId}|${index}|${lang}`;
    const have = this.cache.get(key);
    if (have) return have;
    const p = api.getAssistantAudio({ token, answerId, index, lang }).catch(() => ({ ok: false, url: null, total: 0 }));
    this.cache.set(key, p);
    return p;
  }

  stop(): void {
    this.session += 1;
    if (this.audio) {
      this.audio.pause();
      this.audio.src = "";
      this.audio = null;
    }
    this.onState(false);
  }

  async play(token: string, answerId: number, lang: "ar" | "en"): Promise<void> {
    this.stop();
    const session = ++this.session;
    this.onState(true);
    const el = new Audio();
    el.preload = "auto";
    this.audio = el;
    // FAST START: the server splits the answer so the first chunk is
    // one short sentence that synthesizes in a couple of seconds.
    // Kick off the next two chunks IN PARALLEL with the first one, so
    // their synthesis is already running (and usually done) by the
    // time the first chunk finishes playing — no waiting between
    // chunks either.
    void this.fetchChunk(token, answerId, 1, lang);
    void this.fetchChunk(token, answerId, 2, lang);
    let index = 0;
    let total = Number.POSITIVE_INFINITY;
    while (session === this.session && index < total) {
      const res = await this.fetchChunk(token, answerId, index, lang);
      if (session !== this.session) return;
      total = res.total;
      if (!res.ok || !res.url) break;
      // Keep the next two chunks prefetched while this one plays.
      if (index + 1 < total) void this.fetchChunk(token, answerId, index + 1, lang);
      if (index + 2 < total) void this.fetchChunk(token, answerId, index + 2, lang);
      el.src = res.url;
      const done = new Promise<void>((resolve) => {
        el.onended = () => resolve();
        el.onerror = () => resolve();
      });
      try {
        await el.play();
      } catch {
        break;
      }
      await done;
      if (session !== this.session) return;
      index += 1;
    }
    if (session === this.session) {
      this.audio = null;
      this.onState(false);
    }
  }
}

/** Plays one short standalone clip (a pronunciation model sentence). */
export function playClip(url: string): HTMLAudioElement {
  const el = new Audio();
  el.src = url;
  void el.play().catch(() => undefined);
  return el;
}
