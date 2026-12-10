// ============================================================================
// Emtehanak — natural-voice proxy for the GitHub Pages edition.
//
// WHY THIS FUNCTION EXISTS (diagnosed live, 2026-12-05): the Pages
// edition used to call Microsoft's Edge Read-Aloud WebSocket directly
// from the student's browser. The synthesis protocol and the v2
// Sec-MS-GEC token are correct — verified end-to-end from a server
// (a real ar-EG-SalmaNeural MP3 came back). But since Microsoft's v2
// rollout the service ALSO gates on the User-Agent: the handshake is
// answered 101 only when the UA carries a current Edge token
// (Edg/143…, EdgA/143…); a Chrome/Android UA gets 403 Forbidden no
// matter how valid the token is. A web page cannot set the
// User-Agent of its WebSocket, so from Chrome on the students'
// phones the direct path can NEVER succeed — every sentence fell
// back to Google Translate's read-aloud voice / the device voice,
// which is exactly the robotic "Google Assistant" sound the owner
// rejected. This function performs the very same synthesis from the
// server side, where the Edge UA can be sent, and returns the MP3
// over plain HTTPS, which any browser can play.
//
// TRANSPORT HISTORY: round 1 used the `ws` npm package — on
// Supabase's Edge Runtime (Deno's Node-compatibility layer) every
// synthesis came back 403 ("Not implemented:
// ClientRequest.options.agent"), so round 2 rewrote the transport
// as a hand-rolled WebSocket over Deno.connectTls (this file writes
// the upgrade request byte-for-byte itself and speaks RFC 6455
// framing directly — no npm package and no Node-compat layer).
// Round 3 rebuilt the caller gate (structural JWT validation
// instead of byte equality with the injected env key — see
// `presentedKeyAccepted`). Two upstreams are tried in order, both
// verified live with this token scheme:
//   1. speech.platform.bing.com …/readaloud/edge/v1
//      (TrustedClientToken query parameter)
//   2. api.msedgeservices.com …/cognitiveservices/websocket/v1
//      (Ocp-Apim-Subscription-Key query parameter)
// Voices: ar-EG-SalmaNeural (real Egyptian Arabic neural voice),
// en-US-AvaNeural, and — since the languages section (تعليم اللغات,
// 2026-12-08) — a native neural voice for French, German, Spanish,
// Italian, Portuguese, Russian, Turkish, Mandarin Chinese,
// Korean and Hindi (see VOICES below; mirrors
// client/src/ttsVoices.ts). Every answer is stamped X-Voice-Lang so
// the client can prove the right voice spoke: the previous
// deployment voiced every unknown lang with the Arabic voice, and
// the client now refuses such audio for the new languages until
// this updated file is redeployed (one paste, see REDEPLOY below).
//
// ROUND 4 — BOUNDED RESOURCE USE (2026-12-05): after the round-3
// redeploy, a live POST with the site's own anon key ran ~2.5
// minutes and died with 546 WORKER_RESOURCE_LIMIT — the isolate was
// killed at the platform wall/CPU limit instead of answering. The
// round-2/3 code LOOKED bounded (a 12s timer per upstream that
// closed the socket), but three defects defeated it:
//   1. The deadline only closed the socket AFTER connect had
//      succeeded (the `active` handle was set in a post-connect
//      callback). A connectTls that stalls — a dropped SYN, a slow
//      TLS handshake — left the timer with nothing to close, and
//      the leaked attempt kept its async ops alive in the isolate.
//   2. The buffered reader trusted `Conn.read` to always block
//      until data or EOF. On a runtime whose read can resolve with
//      ZERO bytes (would-block surfaced as an empty read, TLS
//      control records, …), `readExact`'s fill loop becomes a hot
//      microtask spin: it never yields to the timer queue, so the
//      deadline timer itself can never fire, and the isolate burns
//      CPU until the platform kills it. That is the failure shape
//      the live test showed (full wall-clock, then 546) — and why
//      the same file verified fine under a local Deno, whose TCP
//      stack blocks properly.
//   3. Nothing capped the work itself: frames up to 16MB were
//      accepted, the message loop had no count limit, the header
//      scan re-decoded the whole buffer as UTF-8 on every fill,
//      and every fill re-copied the entire backlog (O(n²) in the
//      bytes buffered).
// The Sec-MS-GEC crypto was measured and is NOT the problem: 200
// token computations take ~18ms (~0.09ms each). It is unchanged,
// and is now additionally cached per 5-minute window per isolate.
// Round 4 therefore keeps the protocol, voices, token and gate
// byte-for-byte and rebuilds ONLY the resource envelope:
//   • ONE total deadline (17s) per request and an 8s budget per
//     upstream attempt, enforced COOPERATIVELY: the deadline is
//     checked inside every reader/frame/message loop iteration.
//   • The connect phase is raced against a 4s timer; a connect
//     that resolves after losing the race is closed immediately,
//     so no socket can leak into the isolate.
//   • A watchdog timer closes the socket at the attempt deadline —
//     it is a backstop, and it CAN fire now because no loop can
//     spin without yielding (see the empty-read rule).
//   • Empty reads back off on a real timer (15ms) and fail the
//     attempt after a few in a row — a would-block read can no
//     longer starve the event loop.
//   • The reader is a chunk queue: fills append, reads consume
//     from the head; nothing re-copies the backlog, and the header
//     terminator is searched in raw bytes, not decoded text.
//   • Hard caps everywhere: 16KB handshake headers, ~1.1MB of
//     buffered unread bytes (one max frame plus slack), 1MB per
//     frame/message, 2MB of audio, 300 frames per message, 600
//     messages per synthesis.
// Worst case for one POST is now ~17 seconds of wall time and a
// few milliseconds of CPU, after which the caller gets a clean 502
// and the site falls back — never a 546 again. Verified locally
// with the real file driven against scripted fake servers (happy
// path, byte-at-a-time delivery, silent upstream → failover,
// endless ping flood, both upstreams silent): every scenario
// finished inside its budget (see the TTS-546 note in
// DATA-PLAN.md).
//
// REDEPLOY (owner, one paste): Supabase dashboard → project
// Emtehanak → Edge Functions → `tts` → replace the code with this
// file → Deploy. No secrets to configure: the function reads the
// project's own anon key from the environment Supabase injects.
// Full steps live in PUBLISHING.md, section «الصوت الطبيعي في الموقع».
// ============================================================================

const TRUSTED_CLIENT_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
const GEC_VERSION = "2-143.0.3650.75";
const EDGE_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0";
const EDGE_ORIGIN = "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold";
const UPSTREAMS: { host: string; path: string; authParam: string }[] = [
  {
    host: "speech.platform.bing.com",
    path: "/consumer/speech/synthesize/readaloud/edge/v1",
    authParam: "TrustedClientToken",
  },
  {
    host: "api.msedgeservices.com",
    path: "/tts/cognitiveservices/websocket/v1",
    authParam: "Ocp-Apim-Subscription-Key",
  },
];
// Every language the platform speaks, each with its own native
// neural voice. This table mirrors client/src/ttsVoices.ts — keep
// the two in sync. The languages section (تعليم اللغات) speaks
// French with a French voice, Korean with a Korean voice, etc.
const VOICES: Record<string, { voice: string; xmlLang: string }> = {
  ar: { voice: "ar-EG-SalmaNeural", xmlLang: "ar-EG" },
  en: { voice: "en-US-AvaNeural", xmlLang: "en-US" },
  fr: { voice: "fr-FR-DeniseNeural", xmlLang: "fr-FR" },
  de: { voice: "de-DE-KatjaNeural", xmlLang: "de-DE" },
  es: { voice: "es-ES-ElviraNeural", xmlLang: "es-ES" },
  it: { voice: "it-IT-ElsaNeural", xmlLang: "it-IT" },
  pt: { voice: "pt-BR-FranciscaNeural", xmlLang: "pt-BR" },
  ru: { voice: "ru-RU-SvetlanaNeural", xmlLang: "ru-RU" },
  tr: { voice: "tr-TR-EmelNeural", xmlLang: "tr-TR" },
  zh: { voice: "zh-CN-XiaoxiaoNeural", xmlLang: "zh-CN" },
  ko: { voice: "ko-KR-SunHiNeural", xmlLang: "ko-KR" },
  hi: { voice: "hi-IN-SwaraNeural", xmlLang: "hi-IN" },
};

// ---------- resource envelope (round 4 — see the header note) ----------
/** Whole-request wall budget across BOTH upstreams. */
const TOTAL_DEADLINE_MS = 17_000;
/** Per-upstream budget (connect + handshake + synthesis). */
const ATTEMPT_BUDGET_MS = 8_000;
/** The connect phase alone never gets more than this. */
const CONNECT_TIMEOUT_MS = 4_000;
/** Backoff after a zero-byte read, and how many in a row are tolerated. */
const EMPTY_READ_BACKOFF_MS = 15;
const MAX_EMPTY_READS = 5;
const MAX_HEADER_BYTES = 16_384;
const MAX_FRAME_BYTES = 1_048_576;
/** Unread backlog cap: one largest frame plus one scratch fill, so
 *  any frame the protocol layer accepts always fits the buffer. */
const MAX_BUFFERED_BYTES = MAX_FRAME_BYTES + 65_536;
const MAX_AUDIO_BYTES = 2_097_152;
const MAX_FRAMES_PER_MESSAGE = 300;
const MAX_MESSAGES = 600;

/** A wall-clock deadline checked cooperatively by every loop. */
class Deadline {
  constructor(readonly at: number) {}
  get exceeded(): boolean {
    return Date.now() >= this.at;
  }
  remaining(): number {
    return Math.max(0, this.at - Date.now());
  }
  check(): void {
    if (this.exceeded) throw new Error("deadline_exceeded");
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  // The client checks X-Voice-Lang to prove the right language's
  // voice spoke (an older deployment of this function voiced every
  // unknown lang with the Arabic voice).
  "Access-Control-Expose-Headers": "x-voice-lang",
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

// ---------- Sec-MS-GEC v2 (same verified construction as the client) ----
// The token is "<CS64>-<SHA256v2>" over "<windows ticks><token>",
// where both digests are Microsoft's custom constructions. This is a
// port of the reference implementation (the edge-tts project's DRM
// module), identical to client/src/edgeTts.ts — keep the two in sync.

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

/** The token is constant inside its 5-minute window (the reference
 *  construction floors the timestamp to a 300-second boundary, and
 *  the Windows-epoch offset is an exact multiple of 300s, so the
 *  windows align with Unix 300s boundaries). Cache it per isolate:
 *  one computation per window instead of one per upstream attempt.
 *  (Measured cost is only ~0.09ms — this is hygiene, not the fix.) */
let gecCache: { windowStart: number; token: string } | null = null;
function secMsGecV2Cached(): string {
  const windowStart = Math.floor(Date.now() / 300_000);
  if (gecCache && gecCache.windowStart === windowStart) return gecCache.token;
  const token = secMsGecV2();
  gecCache = { windowStart, token };
  return token;
}

// ---------- hand-rolled WebSocket client over Deno.connectTls --------
// RFC 6455, client side only: we write the HTTP upgrade ourselves
// (so the Edge User-Agent and Origin reach the server byte-for-byte,
// which is the whole point of this function), send masked text
// frames, and read server frames (text / binary / ping / close,
// fragmented messages reassembled). No dependencies.
//
// Round-4 reader rules (see the header note): chunk-queue buffering
// with a hard cap, deadline checks in every loop, zero-byte reads
// back off on a timer instead of spinning, and a connect phase
// raced against its own timer with late-close cleanup.

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

function base64Of(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

async function wsAcceptFor(key: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(key + WS_GUID));
  return base64Of(new Uint8Array(digest));
}

/** A chunk-queue reader over a Deno.Conn. Bytes arrive into a list
 *  of chunks and are consumed from the head — the backlog is never
 *  re-copied per read (round 2 re-copied it on every fill), and the
 *  total unread backlog is capped, so a fast sender cannot grow
 *  memory or CPU without bound. Every wait checks the attempt
 *  deadline, and a zero-byte read backs off on a real timer: on a
 *  runtime whose reads can resolve empty, the loop still yields to
 *  the timer queue, so the watchdog and the deadline stay live. */
class ConnBuffer {
  private chunks: Uint8Array[] = [];
  private head = 0;
  private buffered = 0;
  private scratch = new Uint8Array(16384);
  private emptyReads = 0;

  constructor(private conn: Deno.Conn, private deadline: Deadline) {}

  /** Pulls more bytes from the socket. Returns false on clean EOF. */
  private async fill(): Promise<boolean> {
    this.deadline.check();
    const n = await this.conn.read(this.scratch);
    if (n === null) return false;
    if (n === 0) {
      this.emptyReads += 1;
      if (this.emptyReads > MAX_EMPTY_READS) throw new Error("empty_reads");
      await sleep(EMPTY_READ_BACKOFF_MS);
      return true;
    }
    this.emptyReads = 0;
    this.buffered += n;
    if (this.buffered > MAX_BUFFERED_BYTES) throw new Error("buffer_overflow");
    this.chunks.push(this.scratch.slice(0, n));
    return true;
  }

  private byteAt(index: number): number {
    let i = index + this.head;
    for (const chunk of this.chunks) {
      if (i < chunk.length) return chunk[i]!;
      i -= chunk.length;
    }
    return 0; // unreachable while index < buffered
  }

  private async ensure(n: number): Promise<void> {
    while (this.buffered < n) {
      if (!(await this.fill())) throw new Error("connection_closed");
    }
  }

  /** Reads until the \r\n\r\n header terminator (inclusive). The
   *  terminator is searched in raw bytes — round 2 decoded the
   *  whole buffer as UTF-8 text on every fill, which is both
   *  lossy over binary bytes and O(buffer) per fill. */
  async readHeaders(): Promise<string> {
    for (;;) {
      this.deadline.check();
      let end = -1;
      for (let i = 0; i + 4 <= this.buffered; i++) {
        if (
          this.byteAt(i) === 0x0d && this.byteAt(i + 1) === 0x0a &&
          this.byteAt(i + 2) === 0x0d && this.byteAt(i + 3) === 0x0a
        ) {
          end = i + 4;
          break;
        }
      }
      if (end !== -1) {
        const raw = await this.readExact(end);
        return new TextDecoder().decode(raw);
      }
      if (this.buffered > MAX_HEADER_BYTES) throw new Error("handshake_headers_too_large");
      if (!(await this.fill())) throw new Error("connection_closed_during_handshake");
    }
  }

  async readExact(n: number): Promise<Uint8Array> {
    await this.ensure(n);
    const out = new Uint8Array(n);
    let written = 0;
    while (written < n) {
      const first = this.chunks[0]!;
      const avail = first.length - this.head;
      const take = Math.min(avail, n - written);
      out.set(first.subarray(this.head, this.head + take), written);
      written += take;
      this.buffered -= take;
      this.head += take;
      if (this.head >= first.length) {
        this.chunks.shift();
        this.head = 0;
      }
    }
    return out;
  }

  async writeAll(bytes: Uint8Array): Promise<void> {
    let at = 0;
    while (at < bytes.length) {
      this.deadline.check();
      at += await this.conn.write(bytes.subarray(at));
    }
  }
}

interface WsMessage {
  kind: "text" | "binary";
  data: Uint8Array;
}

/** Opens the TLS connection with a hard timer: if the connect loses
 *  its race it is closed the moment it eventually resolves, so a
 *  stalled handshake can never leak a live socket (or its pending
 *  ops) into the isolate — round 2's uncancellable connect was one
 *  of the two defects behind the 546. */
async function connectWithTimeout(host: string, deadline: Deadline): Promise<Deno.Conn> {
  const budget = Math.min(CONNECT_TIMEOUT_MS, deadline.remaining());
  if (budget <= 0) throw new Error("deadline_exceeded");
  let timedOut = false;
  const attempt: Promise<Deno.Conn | null> = (async () => {
    const conn = await Deno.connectTls({ hostname: host, port: 443 });
    if (timedOut) {
      try { conn.close(); } catch { /* already closed */ }
      return null;
    }
    return conn;
  })();
  // A late rejection after the race is lost must never surface as
  // an unhandled rejection in the isolate.
  attempt.catch(() => undefined);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      reject(new Error("connect_timeout"));
    }, budget);
  });
  try {
    const conn = await Promise.race([attempt, timeout]);
    if (conn === null) throw new Error("connect_timeout");
    return conn;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

class EdgeWs {
  private constructor(private io: ConnBuffer, private conn: Deno.Conn) {}

  static async connect(host: string, pathWithQuery: string, deadline: Deadline): Promise<EdgeWs> {
    const conn = await connectWithTimeout(host, deadline);
    const io = new ConnBuffer(conn, deadline);
    // Watchdog: if the peer accepts the TCP connection but never
    // answers the upgrade, close the socket at the deadline so the
    // blocked header read unwinds instead of hanging the attempt.
    const watchdog = setTimeout(() => {
      try { conn.close(); } catch { /* already closed */ }
    }, deadline.remaining());
    try {
      const keyBytes = new Uint8Array(16);
      crypto.getRandomValues(keyBytes);
      const key = base64Of(keyBytes);
      const request =
        `GET ${pathWithQuery} HTTP/1.1\r\n` +
        `Host: ${host}\r\n` +
        `Upgrade: websocket\r\n` +
        `Connection: Upgrade\r\n` +
        `Sec-WebSocket-Key: ${key}\r\n` +
        `Sec-WebSocket-Version: 13\r\n` +
        `User-Agent: ${EDGE_UA}\r\n` +
        `Origin: ${EDGE_ORIGIN}\r\n` +
        `Pragma: no-cache\r\n` +
        `Cache-Control: no-cache\r\n` +
        `\r\n`;
      await io.writeAll(new TextEncoder().encode(request));
      const head = await io.readHeaders();
      const status = /^HTTP\/1\.1 (\d{3})/.exec(head)?.[1] ?? "???";
      if (status !== "101") throw new Error(`handshake_${status}`);
      const accept = /sec-websocket-accept:\s*(\S+)/i.exec(head)?.[1] ?? "";
      if (accept !== (await wsAcceptFor(key))) throw new Error("handshake_bad_accept");
      return new EdgeWs(io, conn);
    } catch (e) {
      try { conn.close(); } catch { /* already closed */ }
      throw e;
    } finally {
      clearTimeout(watchdog);
    }
  }

  close(): void {
    try { this.conn.close(); } catch { /* already closed */ }
  }

  private async sendFrame(opcode: number, payload: Uint8Array): Promise<void> {
    const mask = new Uint8Array(4);
    crypto.getRandomValues(mask);
    let header: Uint8Array;
    if (payload.length < 126) {
      header = new Uint8Array([0x80 | opcode, 0x80 | payload.length]);
    } else if (payload.length < 65536) {
      header = new Uint8Array([0x80 | opcode, 0x80 | 126, (payload.length >> 8) & 0xff, payload.length & 0xff]);
    } else {
      header = new Uint8Array(10);
      header[0] = 0x80 | opcode;
      header[1] = 0x80 | 127;
      const dv = new DataView(header.buffer);
      dv.setUint32(2, Math.floor(payload.length / 4294967296));
      dv.setUint32(6, payload.length >>> 0);
    }
    const masked = new Uint8Array(payload.length);
    for (let i = 0; i < payload.length; i++) masked[i] = payload[i]! ^ mask[i % 4]!;
    const frame = new Uint8Array(header.length + 4 + masked.length);
    frame.set(header, 0);
    frame.set(mask, header.length);
    frame.set(masked, header.length + 4);
    await this.io.writeAll(frame);
  }

  async sendText(text: string): Promise<void> {
    await this.sendFrame(0x1, new TextEncoder().encode(text));
  }

  /** Next complete message, or null when the server closed. Control
   *  frames are handled inline (ping → pong). The frame count per
   *  message is capped: an endless stream of pings/fragments from
   *  a misbehaving peer fails fast instead of looping forever
   *  (round 2 looped without any count). */
  async nextMessage(deadline: Deadline): Promise<WsMessage | null> {
    let fragKind: "text" | "binary" | null = null;
    let fragParts: Uint8Array[] = [];
    let fragBytes = 0;
    let frames = 0;
    for (;;) {
      deadline.check();
      frames += 1;
      if (frames > MAX_FRAMES_PER_MESSAGE) throw new Error("too_many_frames");
      const head = await this.io.readExact(2);
      const fin = (head[0]! & 0x80) !== 0;
      const opcode = head[0]! & 0x0f;
      let len = head[1]! & 0x7f;
      if (len === 126) {
        const ext = await this.io.readExact(2);
        len = (ext[0]! << 8) | ext[1]!;
      } else if (len === 127) {
        const ext = await this.io.readExact(8);
        const dv = new DataView(ext.buffer, ext.byteOffset, ext.byteLength);
        len = dv.getUint32(0) * 4294967296 + dv.getUint32(4);
      }
      if (len > MAX_FRAME_BYTES) throw new Error("frame_too_large");
      const payload = len > 0 ? await this.io.readExact(len) : new Uint8Array(0);
      if (opcode === 0x9) {
        await this.sendFrame(0xa, payload);
        continue;
      }
      if (opcode === 0x8) return null;
      if (opcode === 0xa) continue;
      if (opcode === 0x1 || opcode === 0x2) {
        fragKind = opcode === 0x1 ? "text" : "binary";
        fragParts = [payload];
        fragBytes = payload.length;
      } else if (opcode === 0x0 && fragKind) {
        fragParts.push(payload);
        fragBytes += payload.length;
        if (fragBytes > MAX_FRAME_BYTES) throw new Error("message_too_large");
      } else {
        continue;
      }
      if (fin && fragKind) {
        const data = new Uint8Array(fragBytes);
        let at = 0;
        for (const c of fragParts) { data.set(c, at); at += c.length; }
        return { kind: fragKind, data };
      }
    }
  }
}

// ---------- synthesis (the exact message flow proven end-to-end) --------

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

const textDecoder = new TextDecoder();

async function synthesizeOn(
  upstream: typeof UPSTREAMS[number],
  text: string,
  lang: string,
  gec: string,
  deadline: Deadline,
): Promise<Uint8Array<ArrayBuffer>> {
  const spec = VOICES[lang]!;
  const query =
    `${upstream.authParam}=${TRUSTED_CLIENT_TOKEN}` +
    `&Sec-MS-GEC=${gec}&Sec-MS-GEC-Version=${GEC_VERSION}&ConnectionId=${randomHexId()}`;
  const ws = await EdgeWs.connect(upstream.host, `${upstream.path}?${query}`, deadline);
  // Watchdog backstop for the streaming phase: closing the socket
  // at the attempt deadline unwinds any blocked read. It can fire
  // reliably because no loop in this file can spin without
  // yielding to the timer queue (see the reader rules above).
  const watchdog = setTimeout(() => ws.close(), deadline.remaining());
  try {
    const stamp = new Date().toISOString();
    await ws.sendText(
      `X-Timestamp:${stamp}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
      `{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}`,
    );
    const ssml =
      `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${spec.xmlLang}'>` +
      `<voice name='${spec.voice}'><prosody pitch='+0Hz' rate='+0%'>${escapeXml(text)}</prosody></voice></speak>`;
    await ws.sendText(`X-RequestId:${randomHexId()}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${stamp}\r\nPath:ssml\r\n\r\n${ssml}`);
    const chunks: Uint8Array[] = [];
    let audioBytes = 0;
    let messages = 0;
    for (;;) {
      deadline.check();
      messages += 1;
      if (messages > MAX_MESSAGES) throw new Error("too_many_messages");
      const msg = await ws.nextMessage(deadline);
      if (msg === null) break;
      if (msg.kind === "text") {
        if (textDecoder.decode(msg.data).includes("Path:turn.end")) break;
        continue;
      }
      if (msg.data.length < 2) continue;
      const headerLen = (msg.data[0]! << 8) | msg.data[1]!;
      const header = textDecoder.decode(msg.data.subarray(2, 2 + headerLen));
      if (header.includes("Path:audio")) {
        const part = msg.data.subarray(2 + headerLen);
        audioBytes += part.length;
        if (audioBytes > MAX_AUDIO_BYTES) throw new Error("audio_too_large");
        chunks.push(part);
      }
    }
    if (chunks.length === 0) throw new Error("empty_audio");
    const out = new Uint8Array(audioBytes);
    let at = 0;
    for (const c of chunks) { out.set(c, at); at += c.length; }
    return out;
  } finally {
    clearTimeout(watchdog);
    ws.close();
  }
}

async function synthesize(text: string, lang: string): Promise<Uint8Array<ArrayBuffer>> {
  const total = new Deadline(Date.now() + TOTAL_DEADLINE_MS);
  const gec = secMsGecV2Cached();
  const failures: string[] = [];
  for (const upstream of UPSTREAMS) {
    if (total.exceeded) break;
    const attempt = new Deadline(Math.min(Date.now() + ATTEMPT_BUDGET_MS, total.at));
    try {
      return await synthesizeOn(upstream, text, lang, gec, attempt);
    } catch (e) {
      failures.push(`${upstream.host}:${e instanceof Error ? e.message : "error"}`);
    }
  }
  throw new Error((failures.join(" | ") || "deadline_exceeded").slice(0, 200));
}

// ---------- caller gate ----------
// Callers must present this project's public anon key (the same key
// the site ships for Supabase Auth/Data), so the function is not an
// anonymous open proxy for arbitrary callers who never saw the site.
// The anon key is public by design — it is printed in the site's own
// bundle — so this gate is an abuse deterrent, not a credential
// check; the real abuse limits are unchanged (POST only, the fixed
// VOICES language list only, text capped at 500 chars, bounded
// synthesis time).
//
// A presented key is accepted when EITHER:
//   1. it exactly matches the SUPABASE_ANON_KEY Supabase injected
//      into this function's environment, or
//   2. it is a well-formed Supabase JWT whose claims check out for
//      THIS project: iss "supabase", role "anon", ref equal to the
//      project ref taken from the injected SUPABASE_URL, and an exp
//      still in the future.
// Path 2 is what the site's key takes: the site ships the legacy
// anon JWT (see client/src/supabasePublic.ts), while the injected
// environment value may be a different representation of the same
// key — byte equality between the two is exactly what broke the
// deployed function with 401s (round 3 note at the top of this
// file). The key may arrive in the `apikey` header (what the site
// sends) or as an `Authorization: Bearer …` token.

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  const segment = parts.length === 3 ? parts[1] : undefined;
  if (!segment) return null;
  try {
    let b64 = segment.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4 !== 0) b64 += "=";
    const parsed: unknown = JSON.parse(atob(b64));
    if (typeof parsed !== "object" || parsed === null) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function presentedKeyAccepted(presented: string): boolean {
  if (!presented) return false;
  const envKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  if (envKey && presented === envKey) return true;
  const claims = decodeJwtPayload(presented);
  if (!claims) return false;
  if (claims.iss !== "supabase" || claims.role !== "anon") return false;
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const ref = /^https:\/\/([a-z0-9-]+)\.supabase\.co/i.exec(supabaseUrl)?.[1] ?? "";
  if (ref && claims.ref !== ref) return false;
  if (typeof claims.exp === "number" && claims.exp * 1000 <= Date.now()) return false;
  return true;
}

// ---------- HTTP surface ----------

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  const presented = req.headers.get("apikey") ??
    (req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "");
  if (!presentedKeyAccepted(presented)) return json(401, { error: "unauthorized" });
  let body: { text?: unknown; lang?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "bad_json" });
  }
  const text = typeof body.text === "string" ? body.text.replace(/\s+/g, " ").trim().slice(0, 500) : "";
  const lang = typeof body.lang === "string" && body.lang in VOICES ? body.lang : "ar";
  if (!text) return json(400, { error: "empty_text" });
  try {
    const mp3 = await synthesize(text, lang);
    return new Response(mp3, {
      status: 200,
      headers: {
        ...CORS,
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
        "X-Voice-Lang": lang,
      },
    });
  } catch (e) {
    return json(502, { error: e instanceof Error ? e.message.slice(0, 200) : "synthesis_failed" });
  }
});
