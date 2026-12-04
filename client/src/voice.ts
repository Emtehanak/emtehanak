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

// ---------- browser speech (the natural voice, device fallback) ----------
//
// Speech for content that has no platform-server audio (Pages-edition
// answers and segments, and local/Gemini answers in the hosted
// edition) is voiced through a three-tier chain, natural first:
//   1. the free neural Read-Aloud service (edgeTts.ts: a real
//      Egyptian-Arabic neural voice for Arabic, natural voices for
//      English — the closest a serverless page can get to the
//      platform's natural production voice),
//   2. Google Translate's hosted read-aloud voice (a plain audio
//      URL, no key — a natural voice on networks where tier 1 is
//      blocked),
//   3. the BROWSER's own speech synthesis with the best
//      Arabic/English voice the device offers.
// Quality depends on which tier answers; the written text is always
// there regardless. The hosted edition keeps using the platform
// voice above for server answers.

import { edgeSynthesize } from "./edgeTts";

/** Google read-aloud breaker: after one failed attempt, skip the
 *  tier for a minute so a blocked network costs a single try. */
let googleBreakerUntil = 0;

/** Splits text into ≤180-character chunks at word boundaries (the
 *  Google read-aloud endpoint's per-request limit). */
function googleTtsChunks(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= 180) return clean ? [clean] : [];
  const chunks: string[] = [];
  let rest = clean;
  while (rest.length > 180) {
    let cut = rest.lastIndexOf(" ", 180);
    if (cut < 60) cut = 180;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);
  return chunks.filter((c) => c.length > 0);
}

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
 * The shared playback engine behind BrowserSpeaker and
 * SegmentSpeaker: plays a queue of sentences, each one voiced by the
 * natural neural service when it answers (prefetching the next
 * sentence's audio while the current one plays) and by the device
 * voice when it does not. `stop()` interrupts whichever channel is
 * playing and settles every pending wait, so a stopped speaker never
 * leaves its owner believing speech is still running.
 */
class NaturalPlayback {
  private session = 0;
  private audio: HTMLAudioElement | null = null;
  private mode: "none" | "audio" | "device" = "none";
  private stopWaiters: (() => void)[] = [];

  constructor(private onState: (speaking: boolean) => void) {}

  stop(): void {
    this.session += 1;
    if (this.audio) {
      try { this.audio.pause(); } catch { /* already stopped */ }
      this.audio.removeAttribute("src");
      this.audio = null;
    }
    if (browserSpeechSupported()) {
      try { window.speechSynthesis.cancel(); } catch { /* nothing playing */ }
    }
    this.mode = "none";
    const waiters = this.stopWaiters.splice(0);
    for (const w of waiters) w();
    this.onState(false);
  }

  pause(): void {
    if (this.mode === "audio" && this.audio) {
      try { this.audio.pause(); } catch { /* ignore */ }
    } else if (this.mode === "device" && browserSpeechSupported()) {
      window.speechSynthesis.pause();
    }
  }

  resume(): void {
    if (this.mode === "audio" && this.audio) {
      void this.audio.play().catch(() => undefined);
    } else if (this.mode === "device" && browserSpeechSupported()) {
      window.speechSynthesis.resume();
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

  /** Tier 2: Google Translate's read-aloud voice (a natural hosted
   *  voice, playable cross-origin as a plain audio URL — no key).
   *  Chunks of ≤180 characters (the endpoint's per-request limit)
   *  play back to back. Resolves false when every chunk failed, so
   *  the caller drops to the device voice. A failure also trips a
   *  one-minute breaker so a blocked network costs one attempt. */
  private async playViaGoogle(text: string, lang: "ar" | "en", session: number): Promise<boolean> {
    if (Date.now() < googleBreakerUntil) return false;
    const chunks = googleTtsChunks(text);
    for (const chunk of chunks) {
      if (session !== this.session) return false;
      const tl = lang === "ar" ? "ar-EG" : "en-US";
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(chunk)}`;
      const ok = await this.playUrl(url, session);
      if (!ok) {
        if (session !== this.session) return false;
        googleBreakerUntil = Date.now() + 60_000;
        return false;
      }
    }
    return true;
  }

  private speakWithDevice(text: string, lang: "ar" | "en", session: number): Promise<void> {
    return new Promise<void>((resolve) => {
      if (!browserSpeechSupported() || session !== this.session) {
        resolve();
        return;
      }
      this.mode = "device";
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      const start = () => {
        if (session !== this.session) { finish(); return; }
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang === "ar" ? "ar-EG" : "en-US";
        const voice = pickVoice(lang);
        if (voice) u.voice = voice;
        u.rate = 0.98;
        u.onend = finish;
        u.onerror = finish;
        try {
          window.speechSynthesis.speak(u);
        } catch {
          finish();
        }
      };
      // Voices may load asynchronously; a short defer lets pickVoice
      // see them on first use without delaying feedback noticeably.
      if (window.speechSynthesis.getVoices().length === 0) {
        const onVoices = () => {
          window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
          start();
        };
        window.speechSynthesis.addEventListener("voiceschanged", onVoices);
        window.setTimeout(() => {
          window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
          start();
        }, 600);
      } else {
        start();
      }
      void this.whenStopped(session).then(finish);
    });
  }

  /**
   * Plays `items` in order. `onItem` fires when an item's first
   * sentence starts. Returns false when neither the natural service
   * nor the device can speak at all (no speechSynthesis) — the
   * caller then shows its text-only fallback note.
   */
  async playQueue(
    items: { seg: number; text: string }[],
    lang: "ar" | "en",
    onItem: (seg: number) => void,
  ): Promise<boolean> {
    if (!browserSpeechSupported() && !naturalVoiceAvailable()) return false;
    this.stop();
    const session = ++this.session;
    if (items.length === 0) return true;
    this.onState(true);
    // Prefetch the first two sentences' natural audio immediately.
    void edgeSynthesize(items[0]!.text, lang);
    if (items[1]) void edgeSynthesize(items[1]!.text, lang);
    let lastSeg = -1;
    for (let i = 0; i < items.length; i++) {
      if (session !== this.session) return true;
      const item = items[i]!;
      if (item.seg !== lastSeg) {
        lastSeg = item.seg;
        onItem(item.seg);
      }
      if (items[i + 1]) void edgeSynthesize(items[i + 1]!.text, lang);
      if (items[i + 2]) void edgeSynthesize(items[i + 2]!.text, lang);
      const url = await edgeSynthesize(item.text, lang);
      if (session !== this.session) return true;
      if (url && (await this.playUrl(url, session))) {
        if (session !== this.session) return true;
        continue;
      }
      if (session !== this.session) return true;
      // Tier 2: Google's hosted read-aloud voice; tier 3: device.
      if (!(await this.playViaGoogle(item.text, lang, session))) {
        if (session !== this.session) return true;
        await this.speakWithDevice(item.text, lang, session);
      }
      if (session !== this.session) return true;
    }
    if (session === this.session) {
      this.mode = "none";
      this.onState(false);
    }
    return true;
  }
}

function naturalVoiceAvailable(): boolean {
  return typeof WebSocket !== "undefined";
}

function splitSentences(clean: string): string[] {
  const parts = clean.match(/[^.!؟?…]+[.!؟?…]*/g) ?? [clean];
  return parts.map((s) => s.trim()).filter((s) => s.length > 0);
}

/**
 * Speaks arbitrary assistant text, sentence by sentence so a long
 * answer can be stopped cleanly: the natural neural voice first,
 * the device voice as fallback. One instance per chat surface,
 * mirroring AnswerSpeaker's contract.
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
    const clean = text.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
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
 * voiced by the natural neural service first and the device voice on
 * fallback, and is split into sentences internally; `onSegment`
 * fires once when a segment's first sentence starts.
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
      const clean = raw.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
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

/** Speaks ONE short text (natural voice first, device fallback);
 *  returns true when a speech channel exists. Used by the small
 *  one-shot voice buttons (pronunciation model, question reading)
 *  in the Pages edition. */
export function speakTextOnce(text: string, lang: "ar" | "en"): boolean {
  if (!onceSpeaker) onceSpeaker = new SegmentSpeaker(() => undefined);
  return onceSpeaker.speakSegments([text], lang, 0, () => undefined);
}

/** Cancels any browser speech in flight (shared stop for the
 *  one-shot helpers above, whose speaker instance is not retained). */
export function stopBrowserSpeech(): void {
  if (onceSpeaker) onceSpeaker.stop();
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
