// ============================================================================
// الصوت العصبي في نسخة GitHub Pages — the natural neural voice chain.
//
// DIAGNOSIS (verified live 2026-12-05, see edgeTts.ts header): the
// Edge Read-Aloud WebSocket now gates on the User-Agent — only an
// Edge UA (Edg/143…, EdgA/143…) gets a 101 handshake; Chrome/Android
// gets 403 no matter how valid the token is, and a page cannot set
// its WebSocket's User-Agent. So the direct path alone can never
// speak on the students' phones, and every sentence used to fall
// through to Google Translate's read-aloud voice — the robotic
// "Google Assistant" sound the owner keeps rejecting.
//
// THE CHAIN (natural first, device voice only as the last resort):
//   1. The project's own Supabase Edge Function `tts`
//      (supabase/functions/tts/index.ts): it performs the identical
//      Edge Read-Aloud synthesis SERVER-side, where the Edge UA can
//      be sent, and returns the MP3 over plain HTTPS — a real
//      Egyptian Arabic neural voice (ar-EG-SalmaNeural) that plays
//      in any browser, Chrome included. Retries with backoff on
//      transient failures; a 404 (function not deployed yet) is
//      rechecked after a minute, never latched for the session, and
//      no failure state is persisted anywhere (no localStorage).
//   2. The direct Edge Read-Aloud WebSocket (edgeTts.ts) — the same
//      neural voices; it answers for students who open the site in
//      Microsoft Edge, whose UA passes the gate.
//   3. (In voice.ts) the device voice — ONLY when both neural tiers
//      fail. Google Translate's read-aloud URL is NOT a tier any
//      more: it IS the Google voice the owner rejected, and keeping
//      it in the chain guaranteed that complaint forever.
//
// Results are cached per exact text (successes only — a failure is
// never cached, so a retry really retries).
// ============================================================================

import { edgeSynthesize } from "./edgeTts";
import type { TtsLang } from "./ttsVoices";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabasePublic";

const FN_URL = `${SUPABASE_URL}/functions/v1/tts`;
const FN_TIMEOUT_MS = 22_000;

/** "missing" = the function answered 404/501 (not deployed yet);
 *  rechecked after a minute rather than latched for the session —
 *  a function deployed mid-session (or one transient 404) must not
 *  silence the natural voice until a page reload. "down" =
 *  transient failures; retried after a short cooldown. No failure
 *  state of any kind is persisted to localStorage. */
let fnMissingUntil = 0;
let fnDownUntil = 0;

type FnResult =
  | { kind: "ok"; url: string }
  | { kind: "missing" }
  | { kind: "outdated" }
  | { kind: "fail" };

/** Languages beyond Arabic/English need the updated `tts` Edge
 *  Function (supabase/functions/tts): the previously deployed
 *  version only knows ar/en and silently voices EVERY other lang
 *  with the Arabic voice — verified live 2026-12-08 (a French and a
 *  Japanese request returned the same Arabic-voice MP3). Teaching a
 *  student French pronounced by an Arabic voice is worse than no
 *  audio, so the updated function stamps every answer with an
 *  `X-Voice-Lang` header and this client REFUSES function audio for
 *  a new language unless the header proves the right voice spoke.
 *  Until the owner redeploys the function, those languages fall
 *  through to the direct Edge path (which speaks them correctly in
 *  Microsoft Edge) and otherwise report failure honestly. */
let fnOutdatedUntil = 0;

async function fnAttempt(text: string, lang: TtsLang): Promise<FnResult> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), FN_TIMEOUT_MS);
  try {
    const res = await fetch(FN_URL, {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text, lang }),
    });
    if (res.status === 404 || res.status === 501) return { kind: "missing" };
    if (!res.ok) return { kind: "fail" };
    if (lang !== "ar" && lang !== "en" && res.headers.get("x-voice-lang") !== lang) {
      try { await res.body?.cancel(); } catch { /* already closed */ }
      return { kind: "outdated" };
    }
    const blob = await res.blob();
    if (blob.size === 0) return { kind: "fail" };
    return { kind: "ok", url: URL.createObjectURL(blob) };
  } catch {
    return { kind: "fail" };
  } finally {
    window.clearTimeout(timer);
  }
}

async function fnSynthesize(text: string, lang: TtsLang): Promise<string | null> {
  if (Date.now() < fnMissingUntil || Date.now() < fnDownUntil) return null;
  if (lang !== "ar" && lang !== "en" && Date.now() < fnOutdatedUntil) return null;
  // Three attempts with growing backoff: the function's cold start,
  // a dropped request or a brief upstream resource squeeze must not
  // cost the student the natural voice for this sentence — a single
  // transient failure used to black out the function for a whole
  // minute (the old 60 s cooldown), which voiced entire answers
  // with the fallback voice and read as "the voice never changes".
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fnAttempt(text, lang);
    if (r.kind === "ok") {
      fnDownUntil = 0;
      return r.url;
    }
    if (r.kind === "missing") {
      fnMissingUntil = Date.now() + 60_000;
      return null;
    }
    if (r.kind === "outdated") {
      // The deployed function predates the languages section. Do not
      // keep asking it for new languages (every answer would be the
      // Arabic voice); recheck in a few minutes in case the owner
      // redeploys it mid-session.
      fnOutdatedUntil = Date.now() + 5 * 60_000;
      return null;
    }
    if (attempt < 2) await new Promise((res) => window.setTimeout(res, attempt === 0 ? 600 : 1500));
  }
  // Short cooldown only, so the NEXT sentence retries the function
  // within seconds instead of inheriting this sentence's bad luck.
  fnDownUntil = Date.now() + 8_000;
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
 * Synthesizes ONE short text (a sentence or two) with the natural
 * neural voice and returns a playable object URL, or null when no
 * neural tier answered (the caller then uses the device voice as
 * the last resort). Successes are cached per exact text; failures
 * are NOT cached, so asking again really retries the chain.
 */
export function neuralSynthesize(text: string, lang: TtsLang): Promise<string | null> {
  const clean = text.replace(/\s+/g, " ").trim().slice(0, 280);
  if (!clean) return Promise.resolve(null);
  const key = `${lang}|${clean}`;
  const have = cache.get(key);
  if (have) return have;
  const p = (async (): Promise<string | null> => {
    const viaFn = await fnSynthesize(clean, lang);
    if (viaFn) return viaFn;
    return await edgeSynthesize(clean, lang);
  })().then((url) => {
    if (!url) cache.delete(key);
    return url;
  }).catch(() => {
    cache.delete(key);
    return null;
  });
  cache.set(key, p);
  evictIfNeeded();
  return p;
}
