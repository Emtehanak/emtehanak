// تعليم اللغات — the eleven languages of the section, in display
// order. Each language's metadata/script/grammar lives in its own
// .ts file; the dictionary entries live in data/<lang>.txt asset
// files. Japanese is deliberately NOT part of the section (owner's
// call, 2026-12-08: «اعمل كله عدا الياباني»).
//
// LOCAL DICTIONARY CACHE (2026-12-11, owner's request: «تحميل محلي
// بحيث يحمل أول مرة بس بعد كده يشتغل بسرعة كل مرة»): dictionaries
// download ONCE per language, on demand — opening the section
// downloads nothing. The first time a language is opened its files
// (aligned data/<lang>.txt + supplementary data/extra-<lang>.txt,
// plus the shared data/shared.txt once) are fetched with progress
// and persisted on the device (Cache Storage API, IndexedDB
// fallback); every later open — including fully offline — reads
// them from local storage with no network. Cache keys carry
// DICT_CACHE_VERSION and the bundler's content-hashed asset URLs,
// so a dictionary update (new hash and/or version bump) misses the
// old entry, downloads fresh, and stale entries are pruned — stale
// data is never served forever. If storage is unavailable or the
// quota is exceeded the language still works from memory for the
// session and the UI says honestly that it could not be saved.

import {
CATEGORIES, PHRASE_MEANINGS, baseHeadword, countsOf, fillTranslit, parseMeanings,
setSharedData, vocabOf, type Category, type ExtraEntry, type LanguageData,
type LanguageMeta, type Pos,
} from "./shared";
import sharedDataUrl from "./data/shared.txt" with { type: "file" };
import extraEnUrl from "./data/extra-en.txt" with { type: "file" };
import extraFrUrl from "./data/extra-fr.txt" with { type: "file" };
import extraDeUrl from "./data/extra-de.txt" with { type: "file" };
import extraEsUrl from "./data/extra-es.txt" with { type: "file" };
import extraItUrl from "./data/extra-it.txt" with { type: "file" };
import extraPtUrl from "./data/extra-pt.txt" with { type: "file" };
import extraRuUrl from "./data/extra-ru.txt" with { type: "file" };
import extraTrUrl from "./data/extra-tr.txt" with { type: "file" };
import extraZhUrl from "./data/extra-zh.txt" with { type: "file" };
import extraKoUrl from "./data/extra-ko.txt" with { type: "file" };
import extraHiUrl from "./data/extra-hi.txt" with { type: "file" };
import { EN } from "./en";
import { FR } from "./fr";
import { DE } from "./de";
import { ES } from "./es";
import { IT } from "./it";
import { PT } from "./pt";
import { RU } from "./ru";
import { TR } from "./tr";
import { ZH } from "./zh";
import { KO } from "./ko";
import { HI } from "./hi";

export * from "./shared";

/** Language metadata in display order — available instantly, with
 *  no dictionary download (the home cards render from this). */
export const LANGUAGE_METAS: LanguageMeta[] = [EN, FR, DE, ES, IT, PT, RU, TR, ZH, KO, HI];

/** Supplementary bulk dictionary assets, one per language
 *  (data/extra-<lang>.txt), in the same order as LANGUAGE_METAS. */
const EXTRA_URLS: string[] = [
  extraEnUrl, extraFrUrl, extraDeUrl, extraEsUrl, extraItUrl, extraPtUrl,
  extraRuUrl, extraTrUrl, extraZhUrl, extraKoUrl, extraHiUrl,
];

/** Bump when dictionary files change in a way the content-hashed
 *  asset URL might not capture; old-version caches are deleted. */
export const DICT_CACHE_VERSION = "b51-2026-12-11";
const CACHE_NAME = `emtehanak-dict-${DICT_CACHE_VERSION}`;
const MANIFEST_KEY = "emtehanak-dict-manifest-v1";

/** Exact dictionary sizes/counts per language (Batch 51), so the
 *  home cards and download prompts are honest before anything is
 *  downloaded. `bytes` = raw text size on device (aligned + extra);
 *  `downloadBytes` = approximate compressed size over the network.
 *  Shared data (categories/phrases) is ~1.07MB raw / ~0.40MB
 *  download, fetched once with the first language. */
export const SHARED_BYTES = 1071976;
export const SHARED_DOWNLOAD_BYTES = 402482;
export interface DictInfo {
  vocab: number; uniqueHeadwords: number; extra: number;
  bytes: number; downloadBytes: number;
}
export const DICT_INFO: Record<string, DictInfo> = {
  en: { vocab: 104920, uniqueHeadwords: 104920, extra: 70822, bytes: 13999425, downloadBytes: 3429633 },
  fr: { vocab: 104608, uniqueHeadwords: 104608, extra: 70510, bytes: 14221328, downloadBytes: 3742973 },
  de: { vocab: 106126, uniqueHeadwords: 106126, extra: 72028, bytes: 15627544, downloadBytes: 4197558 },
  es: { vocab: 104231, uniqueHeadwords: 104231, extra: 70133, bytes: 14264382, downloadBytes: 3663426 },
  it: { vocab: 103757, uniqueHeadwords: 103757, extra: 69659, bytes: 14691655, downloadBytes: 3688783 },
  pt: { vocab: 102828, uniqueHeadwords: 102828, extra: 68730, bytes: 14027024, downloadBytes: 3536433 },
  ru: { vocab: 106386, uniqueHeadwords: 106386, extra: 72288, bytes: 18606916, downloadBytes: 4388556 },
  tr: { vocab: 100484, uniqueHeadwords: 100484, extra: 66386, bytes: 13028806, downloadBytes: 3216671 },
  zh: { vocab: 104384, uniqueHeadwords: 104384, extra: 70286, bytes: 13600179, downloadBytes: 3852946 },
  ko: { vocab: 104303, uniqueHeadwords: 104303, extra: 70205, bytes: 14223928, downloadBytes: 3728028 },
  hi: { vocab: 84701, uniqueHeadwords: 84701, extra: 50603, bytes: 15033584, downloadBytes: 3250672 },
};

/** Languages whose dictionary is loaded (parsed) this session, in
 *  display order. The mixed exam uses this after loadAllLanguages. */
export let LANGUAGES: LanguageData[] = [];
const loadedById = new Map<string, LanguageData>();
let sharedLoaded = false;

export function isLanguageLoaded(id: string): boolean {
  return loadedById.has(id);
}
export function loadedLanguage(id: string): LanguageData | null {
  return loadedById.get(id) ?? null;
}
export function allLanguagesLoaded(): boolean {
  return loadedById.size >= LANGUAGE_METAS.length;
}

function parseShared(raw: string): { cats: Category[]; phrases: { ar: string; en: string }[] } {
  const cats: Category[] = [];
  let phrases: { ar: string; en: string }[] = [];
  for (const block of raw.trimEnd().split(/\n(?=#)/)) {
    const nl = block.indexOf("\n");
    const head = block.slice(0, nl);
    const body = block.slice(nl + 1);
    if (head === "#phrases") {
      phrases = body.split("\n").map((line) => {
        const [ar = "", en = ""] = line.split("|");
        return { ar, en };
      });
    } else if (head.startsWith("#cat:")) {
      const [id = "", ar = "", en = "", icon = ""] = head.slice(5).split("|");
      cats.push({ id, ar, en, icon, meanings: parseMeanings(body) });
    }
  }
  return { cats, phrases };
}

function parseExtra(raw: string): ExtraEntry[] {
  const out: ExtraEntry[] = [];
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    const [word = "", translit = "", arPron = "", meaningAr = "",
      meaningEn = "", pos = "n", example = "", exampleAr = ""] = line.split("|");
    out.push({
      word, translit, arPron, meaningAr, meaningEn,
      pos: pos as Pos, example, exampleAr,
    });
  }
  return out;
}

function parseLanguage(meta: LanguageMeta, raw: string, extraRaw: string): LanguageData {
  let numbers: string[] = [];
  let phrases: string[] = [];
  const vocab: Record<string, string[]> = {};
  for (const block of raw.trimEnd().split(/\n(?=#)/)) {
    const nl = block.indexOf("\n");
    const head = block.slice(0, nl);
    const rows = block.slice(nl + 1).split("\n").map(fillTranslit);
    if (head === "#numbers") numbers = rows;
    else if (head === "#phrases") phrases = rows;
    else if (head.startsWith("#vocab:")) vocab[head.slice(7)] = rows;
  }
  const { dataUrl: _dataUrl, ...rest } = meta;
  return { ...rest, numbers, phrases, vocab, extra: parseExtra(extraRaw) };
}

// ------------------------------------------------------------------
// Local persistence: Cache Storage first, IndexedDB fallback, then
// memory-only. Every storage call is guarded — a quota error or a
// blocked API never breaks the dictionary itself.
// ------------------------------------------------------------------
export interface DictProgress {
  langId: string;
  /** "cache" = reading from device, "download" = network,
   *  "parse" = building the dictionary in memory. */
  phase: "cache" | "download" | "parse";
  /** Raw (decompressed) bytes received/read so far for this
   *  language, shared file included when it had to load too. */
  loadedBytes: number;
  totalBytes: number;
  /** Position within a download-all run (0-based). */
  langIndex: number;
  langCount: number;
}
export interface DictLoadResult {
  data: LanguageData;
  /** True when no network was needed (device cache or memory). */
  fromCache: boolean;
  /** False when the device refused storage (quota/blocked): the
   *  language works now but will download again next visit. */
  stored: boolean;
  /** Milliseconds spent loading+parsing (for honest reporting). */
  ms: number;
}

const memoryRaw = new Map<string, string>();

function cacheKey(url: string): string {
  try {
    const u = new URL(url, window.location.href);
    u.searchParams.set("__dict", DICT_CACHE_VERSION);
    return u.href;
  } catch {
    return `${url}?__dict=${DICT_CACHE_VERSION}`;
  }
}

let cachePromise: Promise<Cache | null> | null = null;
function openCache(): Promise<Cache | null> {
  if (!cachePromise) {
    cachePromise = (async () => {
      try {
        if (!("caches" in window)) return null;
        // Delete caches from older dictionary versions.
        const names = await caches.keys();
        await Promise.all(
          names
            .filter((n) => n.startsWith("emtehanak-dict-") && n !== CACHE_NAME)
            .map((n) => caches.delete(n).catch(() => false)),
        );
        return await caches.open(CACHE_NAME);
      } catch {
        return null;
      }
    })();
  }
  return cachePromise;
}

// Minimal IndexedDB fallback (used only when Cache Storage is
// unavailable, e.g. a non-secure context).
function idbOpen(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open("emtehanak-dict", 1);
      req.onupgradeneeded = () => { req.result.createObjectStore("files"); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
async function idbGet(key: string): Promise<string | null> {
  const db = await idbOpen();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = db.transaction("files", "readonly").objectStore("files").get(key);
      req.onsuccess = () => resolve(typeof req.result === "string" ? req.result : null);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}
async function idbHas(key: string): Promise<boolean> {
  const db = await idbOpen();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const req = db.transaction("files", "readonly").objectStore("files").getKey(key);
      req.onsuccess = () => resolve(req.result !== undefined);
      req.onerror = () => resolve(false);
    } catch { resolve(false); }
  });
}
async function idbPut(key: string, text: string): Promise<boolean> {
  const db = await idbOpen();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction("files", "readwrite");
      tx.objectStore("files").put(text, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch { resolve(false); }
  });
}
async function idbClear(): Promise<void> {
  const db = await idbOpen();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction("files", "readwrite");
      tx.objectStore("files").clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch { resolve(); }
  });
}

interface Manifest { version: string; langs: Record<string, { bytes: number; at: number }> }
function readManifest(): Manifest {
  try {
    const raw = localStorage.getItem(MANIFEST_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Manifest;
      if (p && p.version === DICT_CACHE_VERSION && p.langs) return p;
    }
  } catch { /* blocked */ }
  return { version: DICT_CACHE_VERSION, langs: {} };
}
function writeManifest(m: Manifest): void {
  try { localStorage.setItem(MANIFEST_KEY, JSON.stringify(m)); } catch { /* blocked */ }
}

function allFileUrls(): string[] {
  return [sharedDataUrl, ...LANGUAGE_METAS.map((m) => m.dataUrl), ...EXTRA_URLS];
}

/** Remove cached entries that no longer belong to the current
 *  dictionary build (old content hashes after an update). */
let pruned = false;
async function pruneStaleEntries(): Promise<void> {
  if (pruned) return;
  pruned = true;
  try {
    const cache = await openCache();
    if (!cache) return;
    const keep = new Set(allFileUrls().map(cacheKey));
    const keys = await cache.keys();
    await Promise.all(
      keys.filter((k) => !keep.has(k.url)).map((k) => cache.delete(k).catch(() => false)),
    );
  } catch { /* best effort */ }
}

async function storedText(url: string): Promise<string | null> {
  const key = cacheKey(url);
  const mem = memoryRaw.get(key);
  if (mem !== undefined) return mem;
  try {
    const cache = await openCache();
    if (cache) {
      const hit = await cache.match(key);
      if (hit) {
        const text = await hit.text();
        if (text.length > 1000) { memoryRaw.set(key, text); return text; }
        await cache.delete(key).catch(() => false);
      }
    }
  } catch { /* fall through to IDB/network */ }
  const fromIdb = await idbGet(key);
  if (fromIdb && fromIdb.length > 1000) {
    memoryRaw.set(key, fromIdb);
    return fromIdb;
  }
  return null;
}

async function persistText(url: string, text: string): Promise<boolean> {
  const key = cacheKey(url);
  memoryRaw.set(key, text);
  try {
    const cache = await openCache();
    if (cache) {
      await cache.put(key, new Response(text, {
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      }));
      return true;
    }
  } catch { /* quota/blocked — try IDB */ }
  return idbPut(key, text);
}

interface RawResult { text: string; fromCache: boolean; stored: boolean }

async function fetchRaw(
  url: string,
  onBytes: (received: number, fromCache: boolean) => void,
  signal?: AbortSignal,
): Promise<RawResult> {
  const cached = await storedText(url);
  if (cached !== null) {
    onBytes(cached.length, true);
    return { text: cached, fromCache: true, stored: true };
  }
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`dictionary download failed (${res.status})`);
  let text: string;
  if (res.body && typeof res.body.getReader === "function") {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.byteLength;
        onBytes(received, false);
      }
    }
    const all = new Uint8Array(received);
    let off = 0;
    for (const c of chunks) { all.set(c, off); off += c.byteLength; }
    text = new TextDecoder("utf-8").decode(all);
  } else {
    text = await res.text();
    onBytes(text.length, false);
  }
  if (text.length <= 1000) throw new Error("dictionary download was empty");
  const stored = await persistText(url, text);
  return { text, fromCache: false, stored };
}

function requestPersistentStorage(): void {
  try {
    void navigator.storage?.persist?.().catch(() => false);
  } catch { /* unsupported */ }
}

const inflight = new Map<string, Promise<DictLoadResult>>();

/** Load ONE language's dictionary: from the device cache when it
 *  was downloaded before (no network, works offline), otherwise
 *  download it once with progress and save it on the device. */
export function loadLanguage(
  id: string,
  onProgress?: (p: DictProgress) => void,
  signal?: AbortSignal,
  langIndex = 0,
  langCount = 1,
): Promise<DictLoadResult> {
  const existing = loadedById.get(id);
  if (existing) {
    return Promise.resolve({ data: existing, fromCache: true, stored: true, ms: 0 });
  }
  const pending = inflight.get(id);
  if (pending) return pending;

  const idx = LANGUAGE_METAS.findIndex((m) => m.id === id);
  const meta = LANGUAGE_METAS[idx];
  if (!meta) return Promise.reject(new Error(`unknown language: ${id}`));
  const extraUrl = EXTRA_URLS[idx] ?? "";
  const info = DICT_INFO[id];
  const totalBytes = (info?.bytes ?? 0) + (sharedLoaded ? 0 : SHARED_BYTES);

  const job = (async (): Promise<DictLoadResult> => {
    const started = performance.now();
    void pruneStaleEntries();
    const received = new Map<string, number>();
    let sawNetwork = false;
    const report = (phase: DictProgress["phase"]) => {
      const loaded = [...received.values()].reduce((n, v) => n + v, 0);
      onProgress?.({
        langId: id, phase,
        loadedBytes: Math.min(loaded, totalBytes || loaded),
        totalBytes, langIndex, langCount,
      });
    };
    const track = (url: string) => (bytes: number, fromCache: boolean) => {
      received.set(url, bytes);
      if (!fromCache) sawNetwork = true;
      report(sawNetwork ? "download" : "cache");
    };

    const [shared, aligned, extra] = await Promise.all([
      sharedLoaded
        ? Promise.resolve<RawResult>({ text: "", fromCache: true, stored: true })
        : fetchRaw(sharedDataUrl, track(sharedDataUrl), signal),
      fetchRaw(meta.dataUrl, track(meta.dataUrl), signal),
      fetchRaw(extraUrl, track(extraUrl), signal),
    ]);
    if (!sharedLoaded) {
      const { cats, phrases } = parseShared(shared.text);
      setSharedData(cats, phrases);
      sharedLoaded = true;
    }
    report("parse");
    // Yield once so the progress UI can paint "preparing" before
    // the (synchronous) parse of ~100k entries.
    await new Promise((r) => setTimeout(r, 0));
    const data = parseLanguage(meta, aligned.text, extra.text);
    loadedById.set(id, data);
    LANGUAGES = LANGUAGE_METAS
      .map((m) => loadedById.get(m.id))
      .filter((d): d is LanguageData => d !== undefined);
    const stored = shared.stored && aligned.stored && extra.stored;
    if (stored) {
      const manifest = readManifest();
      manifest.langs[id] = { bytes: info?.bytes ?? aligned.text.length + extra.text.length, at: Date.now() };
      writeManifest(manifest);
      requestPersistentStorage();
    }
    return {
      data,
      fromCache: shared.fromCache && aligned.fromCache && extra.fromCache,
      stored,
      ms: Math.round(performance.now() - started),
    };
  })().finally(() => { inflight.delete(id); });

  inflight.set(id, job);
  return job;
}

/** Download/load every language sequentially (explicit user action
 *  or the mixed exam — never automatic on section open). */
export async function loadAllLanguages(
  onProgress?: (p: DictProgress) => void,
  signal?: AbortSignal,
): Promise<DictLoadResult[]> {
  const results: DictLoadResult[] = [];
  for (let i = 0; i < LANGUAGE_METAS.length; i++) {
    const meta = LANGUAGE_METAS[i]!;
    results.push(await loadLanguage(meta.id, onProgress, signal, i, LANGUAGE_METAS.length));
  }
  return results;
}

/** Back-compat: load everything (used by verification scripts). */
export async function loadLanguages(): Promise<void> {
  await loadAllLanguages();
}

export interface DictCacheStatus {
  /** Verified present in device storage (not just the manifest). */
  cached: boolean;
  /** Approximate download size in bytes (for display). */
  downloadBytes: number;
}

/** Which languages are actually saved on this device right now.
 *  Verifies against Cache Storage / IndexedDB so an evicted cache
 *  never shows a false «محمّل على الجهاز ✓». */
export async function dictCacheStatus(): Promise<Record<string, DictCacheStatus>> {
  void pruneStaleEntries();
  const cache = await openCache().catch(() => null);
  const manifest = readManifest();
  const out: Record<string, DictCacheStatus> = {};
  let manifestDirty = false;
  for (let i = 0; i < LANGUAGE_METAS.length; i++) {
    const meta = LANGUAGE_METAS[i]!;
    const urls = [meta.dataUrl, EXTRA_URLS[i] ?? ""];
    let cached = loadedById.has(meta.id) && manifest.langs[meta.id] !== undefined;
    if (!cached) {
      cached = true;
      for (const url of urls) {
        const key = cacheKey(url);
        let present = memoryRaw.has(key) && manifest.langs[meta.id] !== undefined;
        if (!present && cache) {
          try { present = (await cache.match(key)) !== undefined; } catch { present = false; }
        }
        if (!present) present = await idbHas(key);
        if (!present) { cached = false; break; }
      }
    }
    if (cached && !manifest.langs[meta.id]) {
      manifest.langs[meta.id] = { bytes: DICT_INFO[meta.id]?.bytes ?? 0, at: Date.now() };
      manifestDirty = true;
    }
    if (!cached && manifest.langs[meta.id] && !loadedById.has(meta.id)) {
      delete manifest.langs[meta.id];
      manifestDirty = true;
    }
    out[meta.id] = { cached, downloadBytes: DICT_INFO[meta.id]?.downloadBytes ?? 0 };
  }
  if (manifestDirty) writeManifest(manifest);
  return out;
}

/** Delete every downloaded dictionary from the device (and from
 *  memory, so the next open honestly downloads again). */
export async function clearDictCache(): Promise<void> {
  try {
    const names = await caches.keys();
    await Promise.all(
      names.filter((n) => n.startsWith("emtehanak-dict-"))
        .map((n) => caches.delete(n).catch(() => false)),
    );
  } catch { /* Cache Storage unavailable */ }
  cachePromise = null;
  await idbClear();
  try { localStorage.removeItem(MANIFEST_KEY); } catch { /* blocked */ }
  memoryRaw.clear();
  loadedById.clear();
  LANGUAGES = [];
  sharedLoaded = false;
  pruned = false;
}

/** Completeness checklist: every language must carry an entry for
 *  EVERY shared meaning (no word missing inside a covered
 *  category), plus full numbers and phrases. Returns human-readable
 *  problems; empty means complete. Used by the batch verification
 *  script and surfaced in dev if data ever drifts. */
export function completenessProblems(): string[] {
  const problems: string[] = [];
  for (const lang of LANGUAGES) {
    for (const cat of CATEGORIES) {
      const rows = lang.vocab[cat.id] ?? [];
      if (rows.length !== cat.meanings.length) {
        problems.push(
          `${lang.id}/${cat.id}: ${rows.length} entries for ${cat.meanings.length} meanings`,
        );
      }
      rows.forEach((row, i) => {
        const parts = row.split("|");
        if (parts.length !== 3 || parts.some((p) => !p.trim())) {
          problems.push(`${lang.id}/${cat.id}[${i}]: malformed entry "${row}"`);
        }
      });
    }
    if (lang.numbers.length !== 17) problems.push(`${lang.id}: numbers ${lang.numbers.length}/17`);
    if (lang.phrases.length !== PHRASE_MEANINGS.length) {
      problems.push(`${lang.id}: phrases ${lang.phrases.length}/${PHRASE_MEANINGS.length}`);
    }
    lang.phrases.forEach((row, i) => {
      const parts = row.split("|");
      if (parts.length !== 3 || parts.some((p) => !p.trim())) {
        problems.push(`${lang.id}/phrases[${i}]: malformed entry "${row}"`);
      }
    });
    if (lang.extra.length === 0) problems.push(`${lang.id}: supplementary dictionary empty`);
    lang.extra.forEach((e, i) => {
      if (!e.word || !e.translit || !e.arPron || !e.meaningAr || !e.meaningEn ||
          !e.example || !e.exampleAr || !["n", "v", "adj", "x"].includes(e.pos)) {
        problems.push(`${lang.id}/extra[${i}]: malformed entry "${e.word}"`);
      }
    });
    const seen = new Set<string>();
    for (const e of vocabOf(lang)) {
      const b = baseHeadword(e.word);
      if (seen.has(b)) problems.push(`${lang.id}: duplicate headword "${e.word}"`);
      seen.add(b);
    }
    if (lang.grammar.length < 204) problems.push(`${lang.id}: grammar ${lang.grammar.length}/204`);
    if (lang.script.length === 0) problems.push(`${lang.id}: no script chart`);
  }
  return problems;
}

/** Exact per-language counts (vocabulary words, numbers, phrases,
 *  script items) — reported in the UI and in batch reports. */
export function languageCounts(): { id: string; vocab: number; alignedVocab: number; extra: number; uniqueHeadwords: number; numbers: number; phrases: number; scriptItems: number; total: number }[] {
  return LANGUAGES.map((l) => ({ id: l.id, ...countsOf(l) }));
}
