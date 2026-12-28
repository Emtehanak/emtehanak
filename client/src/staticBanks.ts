// ============================================================================
// Static question banks for the GitHub Pages edition.
//
// On the Muse-hosted platform the banks live on the server and are
// sampled by the privileged host handlers (server/src/privileged.ts).
// The Pages edition ships the same bank JSON files next to the site
// (banks/<bankId>.json, copied by pages/build-pages.sh) and runs the
// SAME logic in the browser: identical topic derivation (the bank's own
// labels, then the per-bank keyword rules in server/src/topic-rules.ts)
// and the identical seeded sampler, so a seed produces the same exam in
// both editions. Nothing here invents content — every question served
// comes from the bank file itself.
// ============================================================================

import { NUMERIC_FALLBACK, TOPIC_RULES } from "../../server/src/topic-rules";

export interface BankQuestion {
  q: string;
  options: string[];
  answer: number;
  why: string;
  ref?: string;
  unit?: string;
  track?: string;
}

const bankCache = new Map<string, BankQuestion[]>();

export async function loadBank(bankId: string): Promise<BankQuestion[]> {
  const cached = bankCache.get(bankId);
  if (cached) return cached;
  const res = await fetch(`banks/${bankId}.json`);
  if (!res.ok) throw new Error(`bank_load_failed:${bankId}`);
  const parsed = (await res.json()) as BankQuestion[];
  bankCache.set(bankId, parsed);
  return parsed;
}

type QuranFile = { number: number; ayahs: string[] }[];
let quranCache: QuranFile | null = null;

export async function loadQuran(): Promise<QuranFile> {
  if (quranCache) return quranCache;
  const res = await fetch("banks/quran.json");
  if (!res.ok) throw new Error("quran_load_failed");
  quranCache = (await res.json()) as QuranFile;
  return quranCache;
}

// ---------- topics (ported verbatim from server/src/privileged.ts) ----------

const CHAPTER_ORDINALS = [
  "الأول", "الثاني", "الثالث", "الرابع", "الخامس",
  "السادس", "السابع", "الثامن", "التاسع", "العاشر",
] as const;
const CHAPTER_RE = new RegExp(`الفصل\\s+(${CHAPTER_ORDINALS.join("|")})`);
const CHAPTER_BANKS = new Set(["prim1-math", "sec1-math"]);

const UNIT_ORDINALS_F = [
  "الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة",
  "السادسة", "السابعة", "الثامنة", "التاسعة", "العاشرة",
] as const;
const UNIT_RE = new RegExp(`الوحدة\\s+(${UNIT_ORDINALS_F.join("|")})`);
const AXIS_RE = new RegExp(`المحور\\s+(${CHAPTER_ORDINALS.join("|")})`);
const BOOK_LABEL_RE = /^\s*الكتاب\s*\(([^)]{2,80})\)/;
const MULTI_AXIS_LABEL_RE = /^المحور\s+\S+\s+و/;
const PRIM1_EN_UNIT_RE = /Unit\s+(\d+)/;
const PREP3_AR_TRAINING_RE = /\[تدريب مؤلف على ([^\]]{4,300})\]/;
const PREP3_EN_TAG_RE = /^\s*\(([^()]{2,45})\)/;
const PREP3_EN_TAG_UNIT_RE = /\bU(\d)\b/;
const PREP3_EN_REVIEW_TAGS = new Set([
  "Review 1, mixed grammar", "Review 2, mixed grammar",
  "Review 1, functions", "Review 2, functions",
  "Review 1, dialog", "Review 1, listening",
]);

function topicLayerA(bankId: string, q: BankQuestion): string | null {
  if (q.unit && q.unit.trim()) return q.unit.trim();
  if (CHAPTER_BANKS.has(bankId)) {
    const m = CHAPTER_RE.exec(q.why);
    return m ? `الفصل ${m[1]}` : null;
  }
  if (bankId === "prim1-science") {
    const m = BOOK_LABEL_RE.exec(q.why);
    if (m) {
      const label = m[1]!.trim();
      if (!(MULTI_AXIS_LABEL_RE.test(label) && !label.includes("،"))) return label;
    }
    const a = AXIS_RE.exec(q.why.slice(0, 60));
    return a ? `المحور ${a[1]}` : null;
  }
  if (bankId === "prim1-religion") {
    const u = UNIT_RE.exec(q.why.slice(0, 80));
    if (u) return `الوحدة ${u[1]}`;
    const m = BOOK_LABEL_RE.exec(q.why);
    if (m) {
      const label = m[1]!.trim();
      if (!label.startsWith("الوحدة")) return label;
    }
    return null;
  }
  if (bankId === "prim1-english") {
    const m = PRIM1_EN_UNIT_RE.exec(q.why);
    return m ? `Unit ${m[1]}` : null;
  }
  if (bankId === "prep3-arabic") {
    const m = PREP3_AR_TRAINING_RE.exec(q.why);
    if (m) {
      const head = m[1]!.split("؛")[0]!.trim().replace(/\s+/g, " ");
      if (head.length >= 3 && head.length <= 90) return head;
    }
    return null;
  }
  if (bankId === "prep3-english") {
    const m = PREP3_EN_TAG_RE.exec(q.q);
    if (m) {
      const tag = m[1]!.trim();
      const low = tag.toLowerCase();
      const mu = PREP3_EN_TAG_UNIT_RE.exec(tag);
      if (
        mu &&
        (low.includes("review") || low.includes("vocab") ||
          low.includes("functions") || low.startsWith("u"))
      ) {
        return `Unit ${mu[1]}`;
      }
      if (tag.startsWith("School Garden")) return "The School Garden";
      if (tag.startsWith("Writing")) return "Writing";
      if (PREP3_EN_REVIEW_TAGS.has(tag)) return "Reviews & Mixed Skills";
      return tag;
    }
    return null;
  }
  return null;
}

const MARKS_RE = /[\u064B-\u065F\u0670\u0640\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
function stripMarks(s: string): string {
  return s.replace(MARKS_RE, "");
}

type CompiledTopicRule = { name: string; res: RegExp[] };
const compiledTopicRules = new Map<string, CompiledTopicRule[]>();

function topicRulesFor(bankId: string): CompiledTopicRule[] {
  let rules = compiledTopicRules.get(bankId);
  if (rules) return rules;
  rules = (TOPIC_RULES[bankId] ?? []).map(([name, patterns]) => ({
    name,
    res: patterns.map((p) => new RegExp(stripMarks(p), "i")),
  }));
  compiledTopicRules.set(bankId, rules);
  return rules;
}

const NUMERIC_Q_RE = /^[\s\d٠-٩.,،+\-−×÷/=()٪%_….]*[؟?]?$/;
const HAS_DIGIT_RE = /[\d٠-٩]/;
const HAS_OP_RE = /[×÷/=+\-−]/;

export function questionTopic(bankId: string, q: BankQuestion): string | null {
  const labelled = topicLayerA(bankId, q);
  if (labelled) return labelled;
  const rules = topicRulesFor(bankId);
  if (rules.length > 0) {
    const text = stripMarks(`${q.q} ${q.why}`);
    for (const rule of rules) {
      for (const re of rule.res) {
        if (re.test(text)) return rule.name;
      }
    }
  }
  const fallback = NUMERIC_FALLBACK[bankId];
  if (fallback) {
    const stem = q.q.trim();
    if (NUMERIC_Q_RE.test(stem) && HAS_DIGIT_RE.test(stem) && HAS_OP_RE.test(stem)) {
      return fallback;
    }
  }
  return null;
}

/** Deterministic PRNG so a seed always reproduces the same sample. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledIndices(length: number, rand: () => number): number[] {
  const indices = Array.from({ length }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = indices[i]!;
    indices[i] = indices[j]!;
    indices[j] = tmp;
  }
  return indices;
}

// ---------- sampling / topics / units / search (same semantics as the server) ----------

export async function sampleBank(args: {
  bankId: string;
  count: number;
  seed: number;
  topic?: string;
}): Promise<{ total: number; questions: BankQuestion[] }> {
  const bank = await loadBank(args.bankId);
  const pool = args.topic
    ? bank.filter((q) => questionTopic(args.bankId, q) === args.topic)
    : bank;
  const rand = mulberry32(args.seed);
  const indices = shuffledIndices(pool.length, rand);
  const picked = indices.slice(0, Math.min(args.count, pool.length));
  return { total: bank.length, questions: picked.map((i) => pool[i]!) };
}

export async function sampleBankTopics(args: {
  bankId: string;
  count: number;
  seed: number;
}): Promise<{
  total: number;
  questions: { q: string; options: string[]; answer: number; why: string; topic: string | null }[];
}> {
  const bank = await loadBank(args.bankId);
  const rand = mulberry32(args.seed);
  const indices = shuffledIndices(bank.length, rand);
  const picked = indices.slice(0, Math.min(args.count, bank.length));
  return {
    total: bank.length,
    questions: picked.map((i) => {
      const q = bank[i]!;
      return {
        q: q.q,
        options: q.options,
        answer: q.answer,
        why: q.why,
        topic: questionTopic(args.bankId, q),
      };
    }),
  };
}

export async function bankTopics(args: {
  bankId: string;
}): Promise<{ total: number; topics: { name: string; count: number }[] }> {
  const bank = await loadBank(args.bankId);
  const counts = new Map<string, number>();
  for (const q of bank) {
    const topic = questionTopic(args.bankId, q);
    if (topic) counts.set(topic, (counts.get(topic) ?? 0) + 1);
  }
  const topics = [...counts.entries()].map(([name, count]) => ({ name, count }));
  if (CHAPTER_BANKS.has(args.bankId)) {
    topics.sort((a, b) => {
      const ia = CHAPTER_ORDINALS.findIndex((o) => a.name === `الفصل ${o}`);
      const ib = CHAPTER_ORDINALS.findIndex((o) => b.name === `الفصل ${o}`);
      return ia - ib;
    });
  } else if (args.bankId === "prim1-english") {
    topics.sort((a, b) => {
      const na = /^Unit (\d+)$/.exec(a.name);
      const nb = /^Unit (\d+)$/.exec(b.name);
      return (na ? Number(na[1]) : 999) - (nb ? Number(nb[1]) : 999);
    });
  } else if (TOPIC_RULES[args.bankId] && args.bankId !== "prep3-english") {
    const rank = new Map<string, number>();
    TOPIC_RULES[args.bankId]!.forEach(([name], i) => {
      if (!rank.has(name)) rank.set(name, i);
    });
    topics.sort((a, b) => (rank.get(a.name) ?? 999) - (rank.get(b.name) ?? 999));
  }
  return { total: bank.length, topics };
}

export async function bankUnits(args: {
  bankId: string;
}): Promise<{ total: number; units: { name: string; count: number }[] }> {
  const bank = await loadBank(args.bankId);
  const counts = new Map<string, number>();
  for (const q of bank) {
    if (q.unit && q.unit.trim()) counts.set(q.unit, (counts.get(q.unit) ?? 0) + 1);
  }
  const units = [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
  return { total: bank.length, units };
}

// ---------- unified search normalization (same folding as the server) ----------

export function normalizeSearchText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "") // Arabic vowel marks / tanwin / superscript alef
    .replace(/\u0640/g, "") // tatweel
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function searchTokens(norm: string): string[] {
  return norm.split(" ").filter((w) => w.length >= 2);
}

function tokenOverlap(queryTokens: string[], haystack: string): number {
  if (queryTokens.length === 0) return 0;
  let hit = 0;
  for (const tok of queryTokens) if (haystack.includes(tok)) hit += 1;
  return hit / queryTokens.length;
}

export async function searchBanks(args: { bankIds: string[]; query: string }): Promise<{
  topics: { bankId: string; name: string; count: number; score: number }[];
  questions: { bankId: string; q: string; options: string[]; answer: number; why: string; topic: string | null }[];
}> {
  const queryNorm = normalizeSearchText(args.query);
  const queryTokens = searchTokens(queryNorm);
  type TopicHit = { bankId: string; name: string; count: number; score: number };
  type QuestionHit = {
    bankId: string; q: string; options: string[]; answer: number;
    why: string; topic: string | null; score: number;
  };
  const topicHits: TopicHit[] = [];
  const questionHits: QuestionHit[] = [];
  // Load every bank in parallel first (they were fetched one by one,
  // which made the assistant's grounding search crawl on phones).
  const banks = await Promise.all(args.bankIds.map((bankId) => loadBank(bankId).catch(() => [] as BankQuestion[])));
  for (let bi = 0; bi < args.bankIds.length; bi++) {
    const bankId = args.bankIds[bi]!;
    const bank = banks[bi] ?? [];
    const counts = new Map<string, number>();
    const topicsOf: (string | null)[] = new Array(bank.length);
    for (let i = 0; i < bank.length; i++) {
      const topic = questionTopic(bankId, bank[i]!);
      topicsOf[i] = topic;
      if (topic) counts.set(topic, (counts.get(topic) ?? 0) + 1);
    }
    for (const [name, count] of counts) {
      const nameNorm = normalizeSearchText(name);
      let score = 0;
      if (nameNorm === queryNorm) score = 100;
      else if (queryNorm.length >= 3 && nameNorm.includes(queryNorm)) score = 92;
      else if (nameNorm.length >= 3 && queryNorm.includes(nameNorm)) score = 88;
      else {
        const overlap = tokenOverlap(queryTokens, nameNorm);
        if (overlap >= 0.5 && overlap > 0) score = Math.round(60 + overlap * 25);
      }
      if (score > 0) topicHits.push({ bankId, name, count, score });
    }
    for (let i = 0; i < bank.length; i++) {
      const item = bank[i]!;
      const qNorm = normalizeSearchText(item.q);
      let score = 0;
      if (queryNorm.length >= 3 && qNorm.includes(queryNorm)) {
        score = 95;
      } else {
        const overlap = tokenOverlap(queryTokens, `${qNorm} ${normalizeSearchText(item.why)}`);
        if (queryTokens.length === 1) {
          if (qNorm.includes(queryTokens[0]!)) score = 70;
        } else if (overlap >= 0.6) {
          score = Math.round(50 + overlap * 35);
        }
      }
      if (score > 0) {
        questionHits.push({
          bankId, q: item.q, options: item.options, answer: item.answer,
          why: item.why, topic: topicsOf[i] ?? null, score,
        });
      }
    }
  }
  topicHits.sort((a, b) => b.score - a.score || b.count - a.count);
  questionHits.sort((a, b) => b.score - a.score);
  return {
    topics: topicHits.slice(0, 10).map(({ bankId, name, count, score }) => ({ bankId, name, count, score })),
    questions: questionHits.slice(0, 8).map(({ bankId, q, options, answer, why, topic }) => ({
      bankId, q, options, answer, why, topic,
    })),
  };
}

export async function flashcardDeck(args: {
  bankId: string;
  count: number;
  seed: number;
  firstIndices: number[];
  skipIndices: number[];
}): Promise<{ total: number; cards: { index: number; front: string; answer: string; why: string }[] }> {
  const bank = await loadBank(args.bankId);
  const skip = new Set(args.skipIndices);
  const seen = new Set<number>();
  const picked: number[] = [];
  for (const idx of args.firstIndices) {
    if (idx >= 0 && idx < bank.length && !seen.has(idx) && picked.length < args.count) {
      seen.add(idx);
      picked.push(idx);
    }
  }
  if (picked.length < args.count) {
    const rand = mulberry32(args.seed);
    const rest = bank.map((_, i) => i).filter((i) => !seen.has(i) && !skip.has(i));
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = rest[i]!;
      rest[i] = rest[j]!;
      rest[j] = tmp;
    }
    for (const idx of rest) {
      if (picked.length >= args.count) break;
      picked.push(idx);
    }
  }
  if (picked.length < args.count) {
    for (let i = 0; i < bank.length && picked.length < args.count; i++) {
      if (!seen.has(i) && !picked.includes(i)) picked.push(i);
    }
  }
  return {
    total: bank.length,
    cards: picked.map((i) => {
      const q = bank[i]!;
      return { index: i, front: q.q, answer: q.options[q.answer] ?? "", why: q.why };
    }),
  };
}

function cleanFact(why: string, dropSourceTail: boolean): string {
  let s = why.replace(/\s+/g, " ").trim();
  s = s.replace(/^الإجابة الصحيحة هي\s*«[^»]{1,80}»\s*[:：]?\s*/, "");
  s = s.replace(/^الإجابة الصحيحة هي\s*[^:：]{1,80}[:：]\s*/, "");
  s = s.replace(/^الكتاب\s*\([^)]{1,80}\)\s*[:：]?\s*/, "");
  if (dropSourceTail) s = s.replace(/\s*مصدر النطاق:.*$/, "");
  return s.trim();
}

export async function topicScript(args: { bankId: string; topic: string }): Promise<{
  script: string;
  facts: number;
  chars: number;
  segments: { q: string; answer: string; why: string; fact: string }[];
}> {
  const bank = await loadBank(args.bankId);
  const pool = bank.filter((q) => questionTopic(args.bankId, q) === args.topic);
  const facts: { q: string; answer: string; why: string; fact: string }[] = [];
  const seenHeads = new Set<string>();
  const stride = Math.max(1, Math.floor(pool.length / 24));
  for (let i = 0; i < pool.length && facts.length < 14; i += stride) {
    const q = pool[i]!;
    const fact = cleanFact(q.why, false);
    if (fact.length < 45) continue;
    const head = fact.slice(0, 48);
    if (seenHeads.has(head)) continue;
    seenHeads.add(head);
    facts.push({ q: q.q, answer: q.options[q.answer] ?? "", why: q.why, fact });
  }
  const chosen: typeof facts = [];
  let chars = 0;
  for (const f of facts) {
    if (chosen.length > 0 && chars + f.fact.length > 1150) break;
    chosen.push(f);
    chars += f.fact.length;
  }
  const script = chosen
    .map((f) => (/[.!؟?]$/.test(f.fact) ? f.fact : `${f.fact}.`))
    .join(" ");
  return { script, facts: chosen.length, chars: script.length, segments: chosen };
}

function capPoint(s: string, cap: number, minEnd: number): string {
  if (s.length <= cap) return s;
  const cut = s.slice(0, cap);
  const end = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("؟"), cut.lastIndexOf("!"));
  return end > minEnd ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : cap)}…`;
}

export async function topicSummary(args: { bankId: string; topic: string }): Promise<{
  topicCount: number;
  keyPoints: string[];
  examples: { q: string; answer: string; why: string }[];
}> {
  const bank = await loadBank(args.bankId);
  const pool = bank.filter((q) => questionTopic(args.bankId, q) === args.topic);
  const keyPoints: string[] = [];
  const seenHeads = new Set<string>();
  const stride = Math.max(1, Math.floor(pool.length / 36));
  for (let i = 0; i < pool.length && keyPoints.length < 12; i += stride) {
    const fact = cleanFact(pool[i]!.why, true);
    if (fact.length < 40) continue;
    const head = fact.slice(0, 48);
    if (seenHeads.has(head)) continue;
    seenHeads.add(head);
    keyPoints.push(capPoint(fact, 340, 160));
  }
  const examples: { q: string; answer: string; why: string }[] = [];
  const seenQ = new Set<string>();
  const exStride = Math.max(1, Math.floor(pool.length / 8));
  for (let i = 0; i < pool.length && examples.length < 4; i += exStride) {
    const q = pool[i]!;
    if (q.q.length > 260 || q.why.replace(/\s+/g, " ").trim().length < 50) continue;
    const head = q.q.slice(0, 60);
    if (seenQ.has(head)) continue;
    seenQ.add(head);
    const why = q.why.replace(/\s+/g, " ").replace(/\s*مصدر النطاق:.*$/, "").trim();
    examples.push({
      q: q.q,
      answer: q.options[q.answer] ?? "",
      why: why.length > 700 ? `${why.slice(0, 700)}…` : why,
    });
  }
  return { topicCount: pool.length, keyPoints, examples };
}

export async function mindMapData(args: { bankId: string; topic: string }): Promise<{
  topicCount: number;
  keyPoints: string[];
  examples: { q: string; answer: string; why: string }[];
}> {
  const bank = await loadBank(args.bankId);
  const pool = bank.filter((q) => questionTopic(args.bankId, q) === args.topic);
  const arabicSubject = /-(arabic|religion)$/.test(args.bankId);
  const usable = (fact: string): boolean =>
    fact.length >= 35 && !(arabicSubject && /[A-Za-z]{5,}/.test(fact));
  const keyPoints: string[] = [];
  const seenHeads = new Set<string>();
  const stride = Math.max(1, Math.floor(pool.length / 54));
  for (let i = 0; i < pool.length && keyPoints.length < 18; i += stride) {
    const fact = cleanFact(pool[i]!.why, true);
    if (!usable(fact)) continue;
    const head = fact.slice(0, 48);
    if (seenHeads.has(head)) continue;
    seenHeads.add(head);
    keyPoints.push(capPoint(fact, 320, 150));
  }
  if (keyPoints.length < 6) {
    for (const item of pool) {
      if (keyPoints.length >= 12) break;
      const fact = cleanFact(item.why, true);
      if (!usable(fact)) continue;
      const head = fact.slice(0, 48);
      if (seenHeads.has(head)) continue;
      seenHeads.add(head);
      keyPoints.push(capPoint(fact, 320, 150));
    }
  }
  const examples: { q: string; answer: string; why: string }[] = [];
  const seenQ = new Set<string>();
  const exStride = Math.max(1, Math.floor(pool.length / 10));
  for (let i = 0; i < pool.length && examples.length < 5; i += exStride) {
    const q = pool[i]!;
    if (q.q.length > 260 || q.why.replace(/\s+/g, " ").trim().length < 45) continue;
    const head = q.q.slice(0, 60);
    if (seenQ.has(head)) continue;
    seenQ.add(head);
    const why = q.why.replace(/\s+/g, " ").replace(/\s*مصدر النطاق:.*$/, "").trim();
    examples.push({
      q: q.q,
      answer: q.options[q.answer] ?? "",
      why: why.length > 650 ? `${why.slice(0, 650)}…` : why,
    });
  }
  return { topicCount: pool.length, keyPoints, examples };
}
