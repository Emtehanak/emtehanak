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

// ---------- browser speech (Pages edition voice) ----------
//
// In the GitHub Pages edition there is no platform server to voice an
// answer with the natural production voice, so assistant answers from
// the local/Gemini engines are spoken by the BROWSER's own speech
// synthesis, with the best Arabic/English voice the device offers.
// Quality therefore depends on the device (some phones have a good
// Arabic voice, some only a robotic one, and a few have none) — the UI
// says this plainly wherever it offers this voice, and the written
// answer is always there regardless. The hosted edition keeps using
// the platform voice above for server answers; this speaker is used
// only for answers that have no server audio (local/Gemini).

export function browserSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function pickVoice(lang: "ar" | "en"): SpeechSynthesisVoice | null {
  if (!browserSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  const want = lang === "ar" ? "ar" : "en";
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(want));
  if (matching.length === 0) return null;
  // Prefer natural/neural-sounding voices and the Egyptian Arabic
  // dialect when the device offers it.
  const score = (v: SpeechSynthesisVoice): number => {
    let s = 0;
    const name = v.name.toLowerCase();
    if (lang === "ar" && v.lang.toLowerCase().startsWith("ar-eg")) s += 40;
    if (/natural|neural|premium|enhanced/.test(name)) s += 30;
    if (name.includes("google")) s += 20;
    if (name.includes("microsoft")) s += 15;
    if (v.localService) s += 5;
    return s;
  };
  return [...matching].sort((a, b) => score(b) - score(a))[0] ?? null;
}

/** True when the device has ANY voice for the language (else text-only). */
export function browserVoiceAvailable(lang: "ar" | "en"): boolean {
  if (!browserSpeechSupported()) return false;
  // getVoices() can be empty until voiceschanged fires; an empty list
  // means "unknown yet", so only a populated list with no match is a
  // definite no.
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return true;
  return pickVoice(lang) !== null;
}

/**
 * Speaks arbitrary assistant text with the device voice, sentence by
 * sentence so a long answer can be stopped cleanly. One instance per
 * chat surface, mirroring AnswerSpeaker's contract.
 */
export class BrowserSpeaker {
  private session = 0;

  constructor(private onState: (speaking: boolean) => void) {}

  stop(): void {
    this.session += 1;
    if (browserSpeechSupported()) window.speechSynthesis.cancel();
    this.onState(false);
  }

  speak(text: string, lang: "ar" | "en"): void {
    if (!browserSpeechSupported()) return;
    this.stop();
    const session = ++this.session;
    const clean = text.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
    if (!clean) return;
    const sentences = clean.match(/[^.!؟?…]+[.!؟?…]*/g) ?? [clean];
    const voice = pickVoice(lang);
    let index = 0;
    this.onState(true);
    const next = () => {
      if (session !== this.session) return;
      const sentence = sentences[index]?.trim();
      if (!sentence) {
        this.onState(false);
        return;
      }
      index += 1;
      const u = new SpeechSynthesisUtterance(sentence);
      u.lang = lang === "ar" ? "ar-EG" : "en-US";
      if (voice) u.voice = voice;
      u.rate = 0.98;
      u.onend = next;
      u.onerror = next;
      window.speechSynthesis.speak(u);
    };
    // Voices may load asynchronously; a short defer lets pickVoice see
    // them on first use without delaying feedback noticeably.
    if (window.speechSynthesis.getVoices().length === 0) {
      const onVoices = () => {
        window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
        next();
      };
      window.speechSynthesis.addEventListener("voiceschanged", onVoices);
      window.setTimeout(() => {
        window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
        next();
      }, 600);
    } else {
      next();
    }
  }
}

/**
 * Speaks a list of SEGMENTS (one explained question, one dialogue
 * line, one verse range…) with the device voice, reporting which
 * segment is being spoken so the UI can highlight it and scroll it
 * into view — the Pages-edition counterpart of the platform voice's
 * per-segment MP3 playback (AudioExplain, recitation, oral exam).
 * Each segment is split into sentences internally; `onSegment`
 * fires once when a segment's first sentence starts. Pause/resume
 * map onto speechSynthesis.pause()/resume().
 */
export class SegmentSpeaker {
  private session = 0;

  constructor(private onState: (speaking: boolean) => void) {}

  stop(): void {
    this.session += 1;
    if (browserSpeechSupported()) window.speechSynthesis.cancel();
    this.onState(false);
  }

  pause(): void {
    if (browserSpeechSupported()) window.speechSynthesis.pause();
  }

  resume(): void {
    if (browserSpeechSupported()) window.speechSynthesis.resume();
  }

  /** Speaks `texts` from segment `startAt`. Returns false when the
   *  browser has no speech synthesis at all (caller shows its
   *  text-only fallback note). */
  speakSegments(
    texts: string[],
    lang: "ar" | "en",
    startAt: number,
    onSegment: (index: number) => void,
  ): boolean {
    if (!browserSpeechSupported()) return false;
    this.stop();
    const session = ++this.session;
    const queue: { seg: number; text: string }[] = [];
    texts.forEach((raw, seg) => {
      if (seg < startAt) return;
      const clean = raw.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
      if (!clean) return;
      const sentences = clean.match(/[^.!؟?…]+[.!؟?…]*/g) ?? [clean];
      for (const s of sentences) {
        const t = s.trim();
        if (t) queue.push({ seg, text: t });
      }
    });
    if (queue.length === 0) {
        return true;
    }
    this.onState(true);
    let pos = 0;
    let lastSeg = -1;
    const next = () => {
      if (session !== this.session) return;
      const item = queue[pos];
      if (!item) {
            this.onState(false);
        return;
      }
      pos += 1;
      if (item.seg !== lastSeg) {
        lastSeg = item.seg;
        onSegment(item.seg);
      }
      const voice = pickVoice(lang);
      const u = new SpeechSynthesisUtterance(item.text);
      u.lang = lang === "ar" ? "ar-EG" : "en-US";
      if (voice) u.voice = voice;
      u.rate = 0.98;
      u.onend = next;
      u.onerror = next;
      window.speechSynthesis.speak(u);
    };
    if (window.speechSynthesis.getVoices().length === 0) {
      const onVoices = () => {
        window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
        next();
      };
      window.speechSynthesis.addEventListener("voiceschanged", onVoices);
      window.setTimeout(() => {
        window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
        next();
      }, 600);
    } else {
      next();
    }
    return true;
  }
}

/** Speaks ONE short text with the device voice; resolves true when
 *  speech actually started, false when unsupported/empty. Used by the
 *  small one-shot voice buttons (pronunciation model, question
 *  reading) in the Pages edition. */
export function speakTextOnce(text: string, lang: "ar" | "en"): boolean {
  const speaker = new SegmentSpeaker(() => undefined);
  return speaker.speakSegments([text], lang, 0, () => undefined);
}

/** Cancels any device-voice speech in flight (shared stop for the
 *  one-shot helpers above, whose speaker instance is not retained). */
export function stopBrowserSpeech(): void {
  if (browserSpeechSupported()) window.speechSynthesis.cancel();
}

/** Guesses the spoken language of a text from its script. */
export function speechLangOf(text: string): "ar" | "en" {
  return /[\u0600-\u06FF]/.test(text) ? "ar" : "en";
}

/** Plays one short standalone clip (a pronunciation model sentence). */
export function playClip(url: string): HTMLAudioElement {
  const el = new Audio();
  el.src = url;
  void el.play().catch(() => undefined);
  return el;
}
