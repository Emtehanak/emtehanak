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

type FnResult = { kind: "ok"; url: string } | { kind: "missing" } | { kind: "fail" };

async function fnAttempt(text: string, lang: "ar" | "en"): Promise<FnResult> {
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
    const blob = await res.blob();
    if (blob.size === 0) return { kind: "fail" };
    return { kind: "ok", url: URL.createObjectURL(blob) };
  } catch {
    return { kind: "fail" };
  } finally {
    window.clearTimeout(timer);
  }
}

async function fnSynthesize(text: string, lang: "ar" | "en"): Promise<string | null> {
  if (Date.now() < fnMissingUntil || Date.now() < fnDownUntil) return null;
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
export function neuralSynthesize(text: string, lang: "ar" | "en"): Promise<string | null> {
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
