
/** Settings-plus voice speed/pitch (سرعة ونبرة الصوت): applied to every
 *  spoken clip. Pitch rides playbackRate with preservesPitch off. */
export function applyVoicePrefs(el: HTMLAudioElement): void {
  try {
    const rate = Number(localStorage.getItem("emtehanak.plus.voiceRate") ?? "1");
    const pitch = Number(localStorage.getItem("emtehanak.plus.voicePitch") ?? "1");
    const r = Number.isFinite(rate) && rate > 0 ? Math.min(2, Math.max(0.5, rate)) : 1;
    const pi = Number.isFinite(pitch) && pitch > 0 ? Math.min(2, Math.max(0.5, pitch)) : 1;
    el.playbackRate = r * pi;
    (el as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = Math.abs(pi - 1) < 0.01;
  } catch { /* defaults */ }
}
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
  onstart: (() => void) | null;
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

/**
 * Why a voice-input attempt failed, in terms the UI can explain to
 * the student. The assistant's mic used to swallow every one of
 * these (the recognizer errored instantly — permission denied
 * earlier, service blocked, no network — and the menu just closed
 * with no listening UI and no message: the owner's 2026-12-27
 * report). Every failure now lands in one of these buckets and the
 * UI always shows what happened plus a way forward.
 */
export type MicErrorKind =
  | "unsupported" // no SpeechRecognition in this browser at all
  | "blocked" // mic permission denied / service not allowed
  | "insecure" // page not in a secure context, mic APIs unavailable
  | "no-speech" // listened, heard nothing
  | "network" // Chrome's recognizer needs the internet
  | "capture" // no microphone found / busy in another app
  | "unknown";

export function classifyMicError(code: string): MicErrorKind {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "blocked";
    case "no-speech":
      return "no-speech";
    case "network":
      return "network";
    case "audio-capture":
      return "capture";
    default:
      return "unknown";
  }
}

/**
 * Asks for microphone permission up front (getUserMedia), so the
 * browser's permission prompt is guaranteed to appear on the tap —
 * relying on the recognizer alone meant a previously-denied or
 * policy-blocked mic failed silently with no prompt at all. The
 * stream is stopped immediately; it exists only to surface the
 * prompt and learn the answer. "unknown" means the permission API
 * itself is unavailable — the caller still tries the recognizer,
 * whose own error (if any) is then reported.
 */
export async function requestMicPermission(): Promise<"granted" | "blocked" | "insecure" | "unknown"> {
  if (typeof window === "undefined") return "unknown";
  if (!window.isSecureContext) return "insecure";
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia) return "unknown";
  try {
    const stream = await md.getUserMedia({ audio: true });
    for (const track of stream.getTracks()) track.stop();
    return "granted";
  } catch (e) {
    const name = e instanceof Error ? e.name : "";
    if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") {
      return "blocked";
    }
    if (name === "NotFoundError" || name === "OverconstrainedError") return "unknown";
    return "unknown";
  }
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
  lang: string;
  onText: (text: string) => void;
  onEnd: () => void;
  onError?: (error: string) => void;
  /** Fires when the recognizer actually starts hearing (onstart) —
   * the UI's proof that listening is live, not just requested. */
  onStart?: () => void;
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
  rec.onstart = () => opts.onStart?.();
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
    applyVoicePrefs(el);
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

// ---------- browser speech (the natural neural voice ONLY) -----------
//
// Speech for content that has no platform-server audio (Pages-edition
// answers and segments, and local/Gemini answers in the hosted
// edition) is voiced through the neural chain in neuralTts.ts:
//   1. the project's Supabase Edge Function, which synthesizes with
//      Microsoft's neural Read-Aloud voices server-side (a real
//      Egyptian-Arabic neural voice) and returns an MP3 any browser
//      can play,
//   2. the same neural service called directly from the browser
//      (answers in Microsoft Edge; Chrome's User-Agent is refused
//      by the service — see neuralTts.ts for the full diagnosis).
// The DEVICE synthesizer is NOT a tier any more — not even as a last
// resort. The owner rejected that robotic Google/device sound
// repeatedly, and every "fallback" to it read as "the voice is still
// the same". When the neural chain cannot voice a sentence after its
// retries, that sentence is skipped and the next one is tried; when
// nothing at all can be voiced, the speaker reports failure so the
// UI shows its text-only note instead of a robotic voice. The hosted
// edition keeps using the platform voice above for server answers.

import { neuralSynthesize } from "./neuralTts";

export function browserSpeechSupported(): boolean {
  // The speak buttons gate on this; the natural voice is a network
  // channel (an MP3 over HTTPS), so it exists wherever the page runs
  // — it no longer depends on the device having a speech synthesizer.
  return typeof window !== "undefined";
}

/** True when the natural voice channel exists (else text-only). */
export function browserVoiceAvailable(_lang: "ar" | "en"): boolean {
  return typeof window !== "undefined";
}

/**
 * The shared playback engine behind BrowserSpeaker and
 * SegmentSpeaker: plays a queue of sentences, each one voiced by the
 * natural neural service (prefetching the next sentences' audio
 * while the current one plays). There is deliberately NO device
 * voice behind it: a sentence the neural chain cannot voice after
 * its retries is skipped, never re-voiced by the phone's robotic
 * synthesizer. `stop()` interrupts playback and settles every
 * pending wait, so a stopped speaker never leaves its owner
 * believing speech is still running.
 */
class NaturalPlayback {
  private session = 0;
  private audio: HTMLAudioElement | null = null;
  private mode: "none" | "audio" = "none";
  private stopWaiters: (() => void)[] = [];

  constructor(private onState: (speaking: boolean) => void) {}

  stop(): void {
    this.session += 1;
    if (this.audio) {
      try { this.audio.pause(); } catch { /* already stopped */ }
      this.audio.removeAttribute("src");
      this.audio = null;
    }
    this.mode = "none";
    const waiters = this.stopWaiters.splice(0);
    for (const w of waiters) w();
    this.onState(false);
  }

  pause(): void {
    if (this.mode === "audio" && this.audio) {
      try { this.audio.pause(); } catch { /* ignore */ }
    }
  }

  resume(): void {
    if (this.mode === "audio" && this.audio) {
      void this.audio.play().catch(() => undefined);
    }
  }

  /** Resolves when the current session is stopped. */
  private whenStopped(session: number): Promise<void> {
    if (session !== this.session) return Promise.resolve();
    return new Promise<void>((resolve) => this.stopWaiters.push(resolve));
  }

  /** Plays one audio URL; resolves true only when it played to the
   *  end (an error or a stop resolves false, so the caller can fall
   *  through to the next voice tier for the same sentence). */
  private playUrl(url: string, session: number): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const el = new Audio();
    applyVoicePrefs(el);
      el.preload = "auto";
      this.audio = el;
      this.mode = "audio";
      let done = false;
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        resolve(ok);
      };
      el.onended = () => finish(true);
      el.onerror = () => finish(false);
      el.src = url;
      void el.play().catch(() => finish(false));
      void this.whenStopped(session).then(() => finish(false));
    });
  }

  /**
   * Plays `items` in order. `onItem` fires when an item's first
   * sentence starts. Returns false when NOT ONE sentence could be
   * voiced by the natural neural chain — the caller then shows its
   * text-only fallback note. A sentence that fails is retried once
   * fresh (failures are never cached) and then SKIPPED: the device
   * voice is never used, so the student never hears the robotic
   * Google/device sound standing in for the natural voice.
   */
  async playQueue(
    items: { seg: number; text: string }[],
    lang: "ar" | "en",
    onItem: (seg: number) => void,
  ): Promise<boolean> {
    if (typeof window === "undefined") return false;
    this.stop();
    const session = ++this.session;
    if (items.length === 0) return true;
    this.onState(true);
    // Prefetch the first two sentences' natural audio immediately.
    void neuralSynthesize(items[0]!.text, lang);
    if (items[1]) void neuralSynthesize(items[1]!.text, lang);
    let lastSeg = -1;
    let playedAny = false;
    for (let i = 0; i < items.length; i++) {
      if (session !== this.session) return true;
      const item = items[i]!;
      if (item.seg !== lastSeg) {
        lastSeg = item.seg;
        onItem(item.seg);
      }
      if (items[i + 1]) void neuralSynthesize(items[i + 1]!.text, lang);
      if (items[i + 2]) void neuralSynthesize(items[i + 2]!.text, lang);
      let url = await neuralSynthesize(item.text, lang);
      if (session !== this.session) return true;
      if (url && (await this.playUrl(url, session))) {
        playedAny = true;
        if (session !== this.session) return true;
        continue;
      }
      if (session !== this.session) return true;
      // The neural chain failed for this sentence (or its audio
      // would not play): one FRESH neural retry — failures are
      // never cached, so this is a real second attempt through
      // both neural tiers.
      url = await neuralSynthesize(item.text, lang);
      if (session !== this.session) return true;
      if (url && (await this.playUrl(url, session))) {
        playedAny = true;
        if (session !== this.session) return true;
        continue;
      }
      if (session !== this.session) return true;
      // Skipped, on purpose: no device-voice substitution.
    }
    if (session === this.session) {
      this.mode = "none";
      this.onState(false);
    }
    return playedAny;
  }
}

function splitSentences(clean: string): string[] {
  // Split on line breaks first: assistant answers are line-structured
  // (a greeting line, step lines, a closing line) and a whole answer
  // with little terminal punctuation used to collapse into ONE item
  // that the synthesizer then truncated at its per-call cap — the
  // rest of the answer was simply never spoken. Then split each line
  // on sentence punctuation, and hard-chunk anything still long at a
  // word boundary so every chunk fits one synthesis call whole.
  const out: string[] = [];
  for (const line of clean.split(/\n+/)) {
    const parts = line.match(/[^.!؟?…]+[.!؟?…]*/g) ?? [line];
    for (const part of parts) {
      let rest = part.trim();
      while (rest.length > 200) {
        let cut = rest.lastIndexOf(" ", 200);
        if (cut < 80) cut = 200;
        const head = rest.slice(0, cut).trim();
        if (head) out.push(head);
        rest = rest.slice(cut).trim();
      }
      if (rest) out.push(rest);
    }
  }
  return out.filter((s) => s.length > 0);
}

/**
 * Speaks arbitrary assistant text, sentence by sentence so a long
 * answer can be stopped cleanly, in the natural neural voice only.
 * One instance per chat surface, mirroring AnswerSpeaker's contract.
 */
export class BrowserSpeaker {
  private engine: NaturalPlayback;

  constructor(onState: (speaking: boolean) => void) {
    this.engine = new NaturalPlayback(onState);
  }

  stop(): void {
    this.engine.stop();
  }

  speak(text: string, lang: "ar" | "en"): void {
    // Keep the line breaks: splitSentences splits on them first, so
    // a line-structured answer is spoken line by line, whole.
    const clean = text.replace(/\*\*/g, "").replace(/[ \t]+/g, " ").trim();
    if (!clean) return;
    const items = splitSentences(clean).map((text, seg) => ({ seg, text }));
    void this.engine.playQueue(items, lang, () => undefined);
  }
}

/**
 * Speaks a list of SEGMENTS (one explained question, one dialogue
 * line, one verse range…), reporting which segment is being spoken
 * so the UI can highlight it and scroll it into view — the
 * Pages-edition counterpart of the platform voice's per-segment MP3
 * playback (AudioExplain, recitation, oral exam). Each segment is
 * voiced by the natural neural service only, and is split into
 * sentences internally; `onSegment` fires once when a segment's
 * first sentence starts.
 */
export class SegmentSpeaker {
  private engine: NaturalPlayback;

  constructor(onState: (speaking: boolean) => void) {
    this.engine = new NaturalPlayback(onState);
  }

  stop(): void {
    this.engine.stop();
  }

  pause(): void {
    this.engine.pause();
  }

  resume(): void {
    this.engine.resume();
  }

  /** Speaks `texts` from segment `startAt`. Returns false when no
   *  speech channel exists at all (caller shows its text-only
   *  fallback note). */
  speakSegments(
    texts: string[],
    lang: "ar" | "en",
    startAt: number,
    onSegment: (index: number) => void,
  ): boolean {
    const queue: { seg: number; text: string }[] = [];
    texts.forEach((raw, seg) => {
      if (seg < startAt) return;
      const clean = raw.replace(/\*\*/g, "").replace(/[ \t]+/g, " ").trim();
      if (!clean) return;
      for (const s of splitSentences(clean)) queue.push({ seg, text: s });
    });
    if (queue.length === 0) return true;
    void this.engine.playQueue(queue, lang, onSegment).then((ok) => {
      if (!ok) this.engine.stop();
    });
    return true;
  }
}

let onceSpeaker: SegmentSpeaker | null = null;

/** Speaks ONE short text in the natural neural voice; returns true
 *  when a speech channel exists. Used by the small one-shot voice
 *  buttons (pronunciation model, question reading) in the Pages
 *  edition. */
export function speakTextOnce(text: string, lang: "ar" | "en"): boolean {
  if (!onceSpeaker) onceSpeaker = new SegmentSpeaker(() => undefined);
  return onceSpeaker.speakSegments([text], lang, 0, () => undefined);
}

/** Cancels any browser speech in flight (shared stop for the
 *  one-shot helpers above, whose speaker instance is not retained). */
export function stopBrowserSpeech(): void {
  if (onceSpeaker) onceSpeaker.stop();
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try { window.speechSynthesis.cancel(); } catch { /* nothing playing */ }
  }
}

/** Guesses the spoken language of a text from its script. */
export function speechLangOf(text: string): "ar" | "en" {
  return /[\u0600-\u06FF]/.test(text) ? "ar" : "en";
}

/** Plays one short standalone clip (a pronunciation model sentence). */
export function playClip(url: string): HTMLAudioElement {
  const el = new Audio();
    applyVoicePrefs(el);
  el.src = url;
  void el.play().catch(() => undefined);
  return el;
}
