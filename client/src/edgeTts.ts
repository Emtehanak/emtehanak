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
// Reliability contract: synthesis is best-effort. A circuit breaker
// remembers a failure for a minute, so when the service is blocked or
// unreachable (some networks/carriers), callers fall back instantly
// to the device voice (voice.ts) instead of retrying per sentence.
// ============================================================================

const TRUSTED_CLIENT_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
const GEC_VERSION = "1-130.0.2849.68";
const WSS_BASE = "wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1";

const VOICES: Record<"ar" | "en", string> = {
  ar: "ar-EG-SalmaNeural",
  en: "en-US-AvaNeural",
};
const XML_LANG: Record<"ar" | "en", string> = { ar: "ar-EG", en: "en-US" };

const SYNTH_TIMEOUT_MS = 12_000;
const BREAKER_MS = 60_000;
let breakerUntil = 0;

function breakerOpen(): boolean {
  return Date.now() < breakerUntil;
}
function tripBreaker(): void {
  breakerUntil = Date.now() + BREAKER_MS;
}

/** True while the natural voice is worth trying (no recent failure). */
export function naturalVoiceWorthTrying(): boolean {
  return !breakerOpen() && typeof WebSocket !== "undefined" && typeof crypto !== "undefined" && !!crypto.subtle;
}

async function sha256HexUpper(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** The Sec-MS-GEC signed token: SHA-256 of the current time rounded
 *  down to a 5-minute boundary, expressed in Windows ticks, joined
 *  with the public client token — the exact construction the
 *  Read-Aloud protocol validates. */
async function secMsGec(): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const rounded = nowSec - (nowSec % 300);
  const ticks = (BigInt(rounded) + 11644473600n) * 10_000_000n;
  return sha256HexUpper(ticks.toString() + TRUSTED_CLIENT_TOKEN);
}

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

function synthesizeOnce(text: string, lang: "ar" | "en"): Promise<Blob | null> {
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
    void (async () => {
      try {
        const gec = await secMsGec();
        const url = `${WSS_BASE}?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${gec}&Sec-MS-GEC-Version=${GEC_VERSION}&ConnectionId=${randomHexId()}`;
        ws = new WebSocket(url);
        ws.binaryType = "arraybuffer";
        ws.onopen = () => {
          const stamp = new Date().toISOString();
          ws?.send(
            `X-Timestamp:${stamp}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
            `{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}`,
          );
          const ssml =
            `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${XML_LANG[lang]}'>` +
            `<voice name='${VOICES[lang]}'><prosody pitch='+0Hz' rate='+0%'>${escapeXml(text)}</prosody></voice></speak>`;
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
    })();
  });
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
export function edgeSynthesize(text: string, lang: "ar" | "en"): Promise<string | null> {
  const clean = text.replace(/\s+/g, " ").trim().slice(0, 280);
  if (!clean) return Promise.resolve(null);
  if (!naturalVoiceWorthTrying()) return Promise.resolve(null);
  const key = `${lang}|${clean}`;
  const have = cache.get(key);
  if (have) return have;
  const p = synthesizeOnce(clean, lang).then((blob) => {
    if (!blob || blob.size === 0) {
      tripBreaker();
      return null;
    }
    return URL.createObjectURL(blob);
  }).catch(() => {
    tripBreaker();
    return null;
  });
  cache.set(key, p);
  evictIfNeeded();
  return p;
}
