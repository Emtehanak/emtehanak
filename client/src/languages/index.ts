// تعليم اللغات — the eleven languages of the section, in display
// order. Each language's metadata/script/grammar lives in its own
// .ts file; the dictionary entries live in data/<lang>.txt asset
// files fetched when the section opens (see shared.ts), so later
// batches append vocabulary lines to those text files. Japanese is
// deliberately NOT part of the section (owner's call, 2026-12-08:
// «اعمل كله عدا الياباني»).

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

const METAS: LanguageMeta[] = [EN, FR, DE, ES, IT, PT, RU, TR, ZH, KO, HI];

/** Batch 43 supplementary bulk dictionary assets, one per language
 *  (data/extra-<lang>.txt), in the same order as METAS. */
const EXTRA_URLS: string[] = [
  extraEnUrl, extraFrUrl, extraDeUrl, extraEsUrl, extraItUrl, extraPtUrl,
  extraRuUrl, extraTrUrl, extraZhUrl, extraKoUrl, extraHiUrl,
];

/** Filled by loadLanguages() before the Languages UI renders. */
export let LANGUAGES: LanguageData[] = [];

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

let loadPromise: Promise<void> | null = null;

/** Fetch + parse the dictionary asset files (once). The Languages
 *  screen gates rendering on this, so counts/search/exams always see
 *  the full data. */
export function loadLanguages(): Promise<void> {
  if (!loadPromise) {
    loadPromise = (async () => {
      const [sharedRaw, ...restRaws] = await Promise.all([
        fetch(sharedDataUrl).then((r) => r.text()),
        ...METAS.map((m) => fetch(m.dataUrl).then((r) => r.text())),
        ...EXTRA_URLS.map((u) => fetch(u).then((r) => r.text())),
      ]);
      const langRaws = restRaws.slice(0, METAS.length);
      const extraRaws = restRaws.slice(METAS.length);
      const { cats, phrases } = parseShared(sharedRaw ?? "");
      setSharedData(cats, phrases);
      LANGUAGES = METAS.map((meta, i) =>
        parseLanguage(meta, langRaws[i] ?? "", extraRaws[i] ?? ""));
    })().catch((e) => { loadPromise = null; throw e; });
  }
  return loadPromise;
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
