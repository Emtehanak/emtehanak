// ============================================================================
// الصوت الطبيعي في نسخة GitHub Pages — natural neural speech over the
// free Microsoft Edge Read-Aloud service (no key, no account, no server).
//
// The platform's own production voice (Helio) is synthesized by the
// platform SERVER, so the static Pages edition can never reach it.
// The closest free, keyless, genuinely natural voice available to a
// static page is Microsoft's neural Read-Aloud voices — the same
// service the Edge browser reads pages with — which includes a real
// EGYPTIAN Arabic neural voice (ar-EG-SalmaNeural) and natural
// English voices (en-US-AvaNeural). This module speaks to that
// service directly from the student's browser over its public
// WebSocket endpoint, using the service's well-known public client
// token and the signed timestamp token (Sec-MS-GEC) the protocol
// requires — there is no API key and nothing secret in this file.
//
// WHY THIS FILE LOOKS DIFFERENT FROM THE PREVIOUS ROUND: in October
// 2026 Microsoft replaced the v1 Sec-MS-GEC check (a plain SHA-256,
// version strings "1-…") with a v2 check (a custom digest, version
// strings "2-…") and raised the accepted client-version floor past
// the "1-130…" this module used to send. Every handshake from the
// old build is therefore rejected (HTTP 403 before the socket even
// opens), and the voice chain silently fell through to the device
// voice — exactly the "Google Assistant voice" the owner reported.
// The v2 token below is a faithful port of the current reference
// construction (the edge-tts project's DRM module), verified
// byte-for-byte against the reference implementation's outputs for
// fixed timestamps.
//
// THE HARDER TRUTH (diagnosed live 2026-12-05): the v2 token is
// CORRECT — the full protocol was verified end-to-end from a server
// (handshake 101, real ar-EG-SalmaNeural MP3 returned). But the
// service ALSO gates on the User-Agent: only an Edge UA (Edg/143…,
// EdgA/143…) passes; a Chrome/Android UA is answered 403 Forbidden
// regardless of the token, and a web page cannot set its
// WebSocket's User-Agent. So this direct path now only answers for
// students who open the site in Microsoft Edge. For everyone else
// the PRIMARY path is the project's Supabase Edge Function
// (neuralTts.ts tier 1 → supabase/functions/tts), which performs
// this same synthesis server-side where the Edge UA can be sent.
// Synthesis here tries the classic endpoint first and the newer
// api.msedgeservices.com endpoint second, two rounds, before the
// circuit breaker lets callers fall back.
//
// Reliability contract: synthesis is best-effort. A circuit breaker
// remembers a failure for 45 seconds, so when the service is blocked
// or unreachable (some networks/carriers), callers fall back
// instantly instead of retrying per sentence — and a failed text is
// never cached, so a later ask really retries.
// ============================================================================

// Every language the platform speaks, each with its own native
// neural voice (ttsVoices.ts) — the languages section speaks French
// with a French voice, Korean with a Korean voice, and so on.
import { TTS_VOICES, type TtsLang } from "./ttsVoices";

const TRUSTED_CLIENT_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
const GEC_VERSION = "2-143.0.3650.75";
const WSS_ENDPOINTS = [
  "wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1",
  "wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1",
] as const;


const SYNTH_TIMEOUT_MS = 9_000;
const BREAKER_MS = 45_000;
let breakerUntil = 0;

function breakerOpen(): boolean {
  return Date.now() < breakerUntil;
}
function tripBreaker(): void {
  breakerUntil = Date.now() + BREAKER_MS;
}

/** True while the natural voice is worth trying (no recent failure). */
export function naturalVoiceWorthTrying(): boolean {
  return !breakerOpen() && typeof WebSocket !== "undefined";
}

// ---------- Sec-MS-GEC v2 (verified port of the reference DRM) ----------
//
// The token is "<CS64>-<SHA256v2>" over "<windows ticks><token>",
// where both digests are Microsoft's custom constructions (a SHA-256
// variant with adjusted state/constants and a proprietary init, plus
// a CS64 mixing pass). All arithmetic is mod 2^32.

const WIN_EPOCH = 11644473600;

const SHA256_INITIAL = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];
const SHA256_STATE = [
  0xfd9fbea2, 0x91243ce7, 0xbe499094, 0xcd2e1e0a, 0x6c006f49, 0x04bd35ab, 0xfeb0a7e4, 0x03effbd2,
];
const SHA256_SCHEDULE = [
  0xeb24bf9e, 0x1558691f, 0xa0c09ee2, 0x0cfa32ba, 0xa622ee8c, 0xd1dd9491, 0xc0dd25a0, 0xf9e70ab6,
  0xf0c31573, 0x7058ce4e, 0x7188e606, 0x00e5ab33, 0xd258b060, 0x72766564,
];
const SHA256_ROUND_CONSTANTS = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];
const SHA256_ADJUSTMENT = 0xc9dc06a7;
const SHA256_BLOCK_CONSTANTS = SHA256_ROUND_CONSTANTS.map((c, i) => (i === 14 ? SHA256_ADJUSTMENT : c));
const SHA256_SIGMA0_ADJUSTMENT = 0x059c0b80;
const SHA256_SIGMA1_ADJUSTMENT = 0x000b92c0;

const CS64_COEFFICIENTS: [number, number][] = [
  [0xe82e91b1, 0xb32700d0], [0x44de24c6, 0x88dff51d], [0x3beb65bc, 0x29514038], [0xc89c5933, 0xb328cbdf],
  [0x8d1ec211, 0xd405b4d5], [0x314ef5d5, 0x26e55f3c], [0xe92491b1, 0x607801c6], [0xf0a5b9d5, 0x82b2c1fb],
  [0x06064cf3, 0xfa51a3da], [0xda79fa60, 0x207cc464], [0xbed20560, 0x3c3c74f3], [0x89f9c9f8, 0xd2d14b61],
  [0x35fa38c6, 0xbb04a2c1], [0xcb49e3c6, 0xc5626167],
];
const CS64_FACTOR = 0x82893933;
const CS64_ADJUSTMENT0 = 0xf2f90b1a;
const CS64_ADJUSTMENT1 = 0x0b1a0000;

function rotr(x: number, n: number): number {
  return ((x >>> n) | (x << (32 - n))) >>> 0;
}
function rol16(x: number): number {
  return ((x << 16) | (x >>> 16)) >>> 0;
}
function sigma0(x: number): number {
  return (rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)) >>> 0;
}
function sigma1(x: number): number {
  return (rotr(x, 17) ^ rotr(x, 19) ^ (x >>> 10)) >>> 0;
}
function bigSigma0(x: number): number {
  return (rotr(x, 2) ^ rotr(x, 13) ^ rotr(x, 22)) >>> 0;
}
function bigSigma1(x: number): number {
  return (rotr(x, 6) ^ rotr(x, 11) ^ rotr(x, 25)) >>> 0;
}

function expandSchedule(words: number[], firstWord: number): void {
  for (let index = firstWord; index < 64; index++) {
    const x = words[index - 2]!;
    const y = words[index - 15]!;
    words[index] = (sigma1(x) + words[index - 7]! + sigma0(y) + words[index - 16]!) >>> 0;
  }
}

function sha256Rounds(state: number[], words: number[], firstRound: number): number[] {
  const constants = firstRound === 14 ? SHA256_BLOCK_CONSTANTS : SHA256_ROUND_CONSTANTS;
  let [a, b, c, d, e, f, g, h] = state as [number, number, number, number, number, number, number, number];
  for (let index = firstRound; index < 64; index++) {
    const t1 = (h + bigSigma1(e) + (g ^ (e & (f ^ g))) + constants[index]! + words[index]!) >>> 0;
    const t2 = (bigSigma0(a) + ((a & b) | (c & (a | b)))) >>> 0;
    h = g; g = f; f = e; e = (d + t1) >>> 0;
    d = c; c = b; b = a; a = (t1 + t2) >>> 0;
  }
  return [a, b, c, d, e, f, g, h];
}

function sha256Init(data: Uint8Array): number[] {
  const words: number[] = new Array<number>(14).fill(0);
  words.push(((data[0]! << 16) | (data[1]! << 8) | data[2]!) >>> 0);
  words.push(((data[3]! << 24) | (data[4]! << 16) | (data[5]! << 8) | data[6]!) >>> 0);
  for (let index = 16; index < 30; index++) {
    let value = SHA256_SCHEDULE[index - 16]!;
    if (index - 2 >= 14) {
      value += index === 16 ? (sigma1(words[index - 2]!) ^ SHA256_SIGMA1_ADJUSTMENT) : sigma1(words[index - 2]!);
    }
    if (index - 7 >= 14) value += words[index - 7]!;
    if (index - 15 >= 14) {
      value += index === 29 ? (sigma0(words[index - 15]!) ^ SHA256_SIGMA0_ADJUSTMENT) : sigma0(words[index - 15]!);
    }
    words.push(value >>> 0);
  }
  words.push(
    (sigma1(words[28]!) + words[23]! + sigma0(words[15]!) + words[14]! + SHA256_ADJUSTMENT - SHA256_ROUND_CONSTANTS[14]!) >>> 0,
  );
  expandSchedule(words, 31);
  const working = sha256Rounds([...SHA256_STATE], words, 14);
  return SHA256_INITIAL.map((v, i) => (v + working[i]!) >>> 0);
}

function sha256DigestV2(data: Uint8Array): Uint8Array {
  const length = 57 + data.length;
  const zeroPad = (((55 - length) % 64) + 64) % 64;
  const padded = new Uint8Array(data.length - 7 + 1 + zeroPad + 8);
  padded.set(data.subarray(7), 0);
  padded[data.length - 7] = 0x80;
  const bitLen = length * 8;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 4, bitLen >>> 0);
  dv.setUint32(padded.length - 8, Math.floor(bitLen / 4294967296));
  let state = sha256Init(data.subarray(0, 7));
  for (let offset = 0; offset < padded.length; offset += 64) {
    const words: number[] = [];
    for (let i = 0; i < 16; i++) words.push(dv.getUint32(offset + i * 4));
    expandSchedule(words, 16);
    const working = sha256Rounds(state, words, 0);
    state = state.map((v, i) => (v + working[i]!) >>> 0);
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  state.forEach((v, i) => odv.setUint32(i * 4, v));
  return out;
}

function wordsLe4Even(data: Uint8Array): number[] {
  const paddedLen = data.length + ((4 - (data.length % 4)) % 4);
  const words: number[] = [];
  for (let i = 0; i < paddedLen; i += 4) {
    words.push(
      ((data[i] ?? 0) | ((data[i + 1] ?? 0) << 8) | ((data[i + 2] ?? 0) << 16) | ((data[i + 3] ?? 0) << 24)) >>> 0,
    );
  }
  if (words.length % 2) words.push(0);
  return words;
}

function cs64Digest(data: Uint8Array, digest: Uint8Array): [number, number] {
  const dv = new DataView(digest.buffer, digest.byteOffset, digest.byteLength);
  const keyA = (dv.getUint32(0, true) | 1) >>> 0;
  const keyB = (dv.getUint32(4, true) | 1) >>> 0;
  const factors = [Math.imul(keyA, CS64_FACTOR) >>> 0, Math.imul(keyB, CS64_FACTOR) >>> 0];
  const terms: number[] = CS64_COEFFICIENTS.map(([coef], i) => Math.imul(coef, factors[i % 2]!) >>> 0);
  const offsets: number[] = CS64_COEFFICIENTS.map(([, off]) => off);
  const withZero = new Uint8Array(data.length + 1);
  withZero.set(data, 1);
  wordsLe4Even(withZero).forEach((word, index) => {
    let term = Math.imul(word, index % 2 === 0 ? keyA : keyB);
    let offset = Math.imul(rol16(word), index % 2 === 0 ? 0xef0569fb : 0xc31713db);
    if (index === 0) {
      term += Math.imul(CS64_ADJUSTMENT0, factors[0]!);
      offset += CS64_ADJUSTMENT1;
    }
    terms.push(term >>> 0);
    offsets.push(offset >>> 0);
  });
  let swapAcc = 0;
  let swapLast = 0;
  let state = 0;
  let acc = 0;
  for (let index = 0; index < terms.length; index += 2) {
    const x = terms[index]!;
    const y = terms[index + 1]!;
    let t = rol16((offsets[index]! + x) >>> 0);
    let q = Math.imul(t, 0x76f50f34) >>> 0;
    swapAcc = (swapAcc + ((Math.imul(rol16(q), 0xc3efea97) + q) >>> 0)) >>> 0;
    t = rol16((offsets[index + 1]! + y) >>> 0);
    q = Math.imul(t, 0x1881ce3c) >>> 0;
    swapLast = (Math.imul(rol16(q), 0x35bd1ec9) + q) >>> 0;
    swapAcc = (swapAcc + swapLast) >>> 0;

    state = (Math.imul(state, keyA) + x) >>> 0;
    state = Math.imul(rol16(state), 0xcf98b111) >>> 0;
    state = Math.imul(rol16(state), 0x87085b9f) >>> 0;
    state = Math.imul(rol16(state), 0x12ceb96d) >>> 0;
    state = Math.imul(rol16(state), 0x257e1d83) >>> 0;
    acc = (acc + state) >>> 0;
    t = (Math.imul(state, keyB) + y) >>> 0;
    t = Math.imul(rol16(t), 0xa27416f5) >>> 0;
    t = Math.imul(rol16(t), 0xd38396ff) >>> 0;
    state = Math.imul(rol16(Math.imul(rol16(t), 0x7c932b89) >>> 0), 0xbfa49f69) >>> 0;
    acc = (acc + state) >>> 0;
  }
  return [(swapLast ^ state) >>> 0, (swapAcc ^ acc) >>> 0];
}

function hexUpper(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** The v2 Sec-MS-GEC token for "now" (the reference construction:
 *  the current time floored to a 5-minute boundary, in Windows
 *  ticks, joined with the public client token). The float
 *  arithmetic mirrors the reference exactly. */
function secMsGecV2(): string {
  let ticks = Math.floor(Date.now() / 1000) + WIN_EPOCH;
  ticks -= ticks % 300;
  ticks *= 1e7;
  const data = new TextEncoder().encode(`${BigInt(ticks).toString()}${TRUSTED_CLIENT_TOKEN}`);
  const digest = sha256DigestV2(data);
  const [csA, csB] = cs64Digest(data, digest);
  const csBytes = new Uint8Array(8);
  const dv = new DataView(csBytes.buffer);
  dv.setUint32(0, csA, true);
  dv.setUint32(4, csB, true);
  return `${hexUpper(csBytes)}-${hexUpper(digest)}`;
}

// ---------- synthesis ----------

function randomHexId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function synthesizeOnEndpoint(endpoint: string, text: string, lang: TtsLang): Promise<Blob | null> {
  return new Promise<Blob | null>((resolve) => {
    let settled = false;
    let ws: WebSocket | null = null;
    const chunks: Uint8Array[] = [];
    const finish = (blob: Blob | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try { ws?.close(); } catch { /* already closed */ }
      resolve(blob);
    };
    const timer = window.setTimeout(() => finish(null), SYNTH_TIMEOUT_MS);
    try {
      const gec = secMsGecV2();
      const authParam = endpoint.includes("msedgeservices")
        ? `Ocp-Apim-Subscription-Key=${TRUSTED_CLIENT_TOKEN}`
        : `TrustedClientToken=${TRUSTED_CLIENT_TOKEN}`;
      const url = `${endpoint}?${authParam}&Sec-MS-GEC=${gec}&Sec-MS-GEC-Version=${GEC_VERSION}&ConnectionId=${randomHexId()}`;
      ws = new WebSocket(url);
      ws.binaryType = "arraybuffer";
      ws.onopen = () => {
        const stamp = new Date().toISOString();
        ws?.send(
          `X-Timestamp:${stamp}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
          `{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}`,
        );
        const ssml =
          `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${TTS_VOICES[lang].xmlLang}'>` +
          `<voice name='${TTS_VOICES[lang].voice}'><prosody pitch='+0Hz' rate='+0%'>${escapeXml(text)}</prosody></voice></speak>`;
        ws?.send(`X-RequestId:${randomHexId()}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${stamp}\r\nPath:ssml\r\n\r\n${ssml}`);
      };
      ws.onmessage = (ev: MessageEvent) => {
        if (typeof ev.data === "string") {
          if (ev.data.includes("Path:turn.end")) {
            if (chunks.length === 0) finish(null);
            else finish(new Blob(chunks as BlobPart[], { type: "audio/mpeg" }));
          }
          return;
        }
        const buf = new Uint8Array(ev.data as ArrayBuffer);
        if (buf.length < 2) return;
        const headerLen = (buf[0]! << 8) | buf[1]!;
        const header = new TextDecoder().decode(buf.subarray(2, 2 + headerLen));
        if (header.includes("Path:audio")) {
          chunks.push(buf.subarray(2 + headerLen));
        }
      };
      ws.onerror = () => finish(null);
      ws.onclose = () => {
        if (chunks.length > 0) finish(new Blob(chunks as BlobPart[], { type: "audio/mpeg" }));
        else finish(null);
      };
    } catch {
      finish(null);
    }
  });
}

/** One synthesis across the endpoint chain: two full rounds over
 *  both hosts (the classic host and the migrated host), because the
 *  service drops the occasional request and a fresh Sec-MS-GEC is
 *  minted per attempt — a transient rejection must not cost the
 *  student the natural voice for the whole sentence. */
async function synthesizeOnce(text: string, lang: TtsLang): Promise<Blob | null> {
  for (const endpoint of [WSS_ENDPOINTS[0], WSS_ENDPOINTS[1], WSS_ENDPOINTS[0], WSS_ENDPOINTS[1]]) {
    const blob = await synthesizeOnEndpoint(endpoint, text, lang);
    if (blob && blob.size > 0) return blob;
  }
  return null;
}

// ---------- cached public API ----------

const cache = new Map<string, Promise<string | null>>();
const CACHE_MAX = 80;

function evictIfNeeded(): void {
  while (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value as string | undefined;
    if (oldest === undefined) break;
    const p = cache.get(oldest);
    cache.delete(oldest);
    void p?.then((url) => { if (url) URL.revokeObjectURL(url); }).catch(() => undefined);
  }
}

/**
 * Synthesizes ONE short text (a sentence or two, ≤ ~280 chars) with
 * the natural neural voice and returns a playable object URL, or
 * null when the service is unreachable/blocked (the caller then
 * falls back to the device voice). Results are cached per exact
 * text, so replaying the same sentence never re-synthesizes.
 */
export function edgeSynthesize(text: string, lang: TtsLang): Promise<string | null> {
  const clean = text.replace(/\s+/g, " ").trim().slice(0, 280);
  if (!clean) return Promise.resolve(null);
  if (!naturalVoiceWorthTrying()) return Promise.resolve(null);
  const key = `${lang}|${clean}`;
  const have = cache.get(key);
  if (have) return have;
  const p = synthesizeOnce(clean, lang).then((blob) => {
    if (!blob || blob.size === 0) {
      tripBreaker();
      // Failures are not cached: once the breaker cools down, the
      // same sentence must be able to succeed on a fresh attempt.
      cache.delete(key);
      return null;
    }
    return URL.createObjectURL(blob);
  }).catch(() => {
    tripBreaker();
    cache.delete(key);
    return null;
  });
  cache.set(key, p);
  evictIfNeeded();
  return p;
}
