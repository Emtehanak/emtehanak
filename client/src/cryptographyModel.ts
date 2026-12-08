// نموذج ورشة الشفرات والتشفير — the pure codes & cryptography model.
// (Batch queue #11 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Real, checkable cryptography in numbers:
//  • Caesar cipher over the 28-letter Arabic alphabet and the
//    26-letter English alphabet: every letter slides by the same
//    key (shift), wrapping around the end. Arabic hamza/taa
//    variants are normalised to their base letter first (أ إ آ ← ا،
//    ة ← ه، ى ← ي) so the cipher always lands on a real letter;
//    spaces, digits and punctuation pass through untouched, and
//    English case is preserved.
//  • Frequency analysis — al-Kindi's 9th-century break: in any long
//    text some letters are far commoner than others (English E
//    ≈12.7%, Arabic ا ≈12.5%), and a Caesar shift preserves that
//    fingerprint, just rotated. We score every candidate shift by
//    chi-squared distance between the decrypted letter counts and
//    the language's expected frequencies; the true shift wins by a
//    wide margin on a paragraph-length sample.
//  • Key strength: a key/password drawn from a pool of P symbols
//    with length L has P^L possibilities = L·log2(P) bits of
//    entropy; at a billion guesses a second the average crack
//    takes half the keyspace. A 4-digit PIN is 10,000 keys
//    (≈13.3 bits, gone in microseconds); Caesar has only 25 useful
//    English keys (27 Arabic); a substitution cipher has 26!
//    ≈ 4×10^26; AES-256 has 2^256 ≈ 1.16×10^77.

export type AlphabetId = "ar" | "en";

export const ARABIC_ALPHABET = "ابتثجحخدذرزسشصضطظعغفقكلمنهوي";
export const ENGLISH_ALPHABET = "abcdefghijklmnopqrstuvwxyz";

export function alphabetOf(id: AlphabetId): string {
  return id === "ar" ? ARABIC_ALPHABET : ENGLISH_ALPHABET;
}

// Arabic variants folded onto the 28 base letters before shifting,
// so أ/إ/آ behave as ا, ة as ه and ى as ي (the usual teaching
// convention; the fold is lossy, which is itself a lesson).
const ARABIC_FOLD: Record<string, string> = {
  "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا",
  "ة": "ه", "ى": "ي", "ؤ": "و", "ئ": "ي",
};

export function foldArabic(text: string): string {
  return [...text].map((ch) => ARABIC_FOLD[ch] ?? ch).join("");
}

function normShift(shift: number, size: number): number {
  return ((shift % size) + size) % size;
}

// Caesar-shift every alphabet letter in `text` by `shift`
// (negative shift decrypts). Non-alphabet characters pass through.
export function caesar(text: string, shift: number, id: AlphabetId): string {
  const alpha = alphabetOf(id);
  const size = alpha.length;
  const s = normShift(shift, size);
  const src = id === "ar" ? foldArabic(text) : text;
  return [...src]
    .map((ch) => {
      if (id === "en") {
        const lower = ch.toLowerCase();
        const i = alpha.indexOf(lower);
        if (i < 0) return ch;
        const out = alpha[(i + s) % size] ?? ch;
        return ch === lower ? out : out.toUpperCase();
      }
      const i = alpha.indexOf(ch);
      if (i < 0) return ch;
      return alpha[(i + s) % size] ?? ch;
    })
    .join("");
}

export function caesarEncrypt(text: string, key: number, id: AlphabetId): string {
  return caesar(text, key, id);
}
export function caesarDecrypt(text: string, key: number, id: AlphabetId): string {
  return caesar(text, -key, id);
}

// Useful (non-identity) Caesar keys: alphabet size minus one.
export function caesarKeyCount(id: AlphabetId): number {
  return alphabetOf(id).length - 1;
}

// ---- Letter frequencies (percent, teaching values) ----
// English: the standard ETAOIN table. Arabic: commonly published
// corpus frequencies, rounded; both sum to ≈100.
export const ENGLISH_FREQ: Record<string, number> = {
  a: 8.2, b: 1.5, c: 2.8, d: 4.3, e: 12.7, f: 2.2, g: 2.0, h: 6.1,
  i: 7.0, j: 0.15, k: 0.77, l: 4.0, m: 2.4, n: 6.7, o: 7.5, p: 1.9,
  q: 0.1, r: 6.0, s: 6.3, t: 9.1, u: 2.8, v: 0.98, w: 2.4, x: 0.15,
  y: 2.0, z: 0.07,
};
export const ARABIC_FREQ: Record<string, number> = {
  "ا": 12.5, "ب": 3.5, "ت": 4.0, "ث": 0.9, "ج": 1.3, "ح": 1.9,
  "خ": 0.8, "د": 2.4, "ذ": 0.7, "ر": 3.9, "ز": 0.9, "س": 2.4,
  "ش": 1.1, "ص": 1.0, "ض": 0.9, "ط": 1.2, "ظ": 0.5, "ع": 3.3,
  "غ": 0.6, "ف": 2.6, "ق": 2.0, "ك": 2.2, "ل": 8.8, "م": 5.8,
  "ن": 5.6, "ه": 5.4, "و": 4.8, "ي": 6.9,
};

export function expectedFreq(id: AlphabetId): Record<string, number> {
  return id === "ar" ? ARABIC_FREQ : ENGLISH_FREQ;
}

export interface LetterCount {
  letter: string;
  count: number;
  pct: number; // share of alphabet letters in the text, 0..100
}

// Count alphabet letters in a text (Arabic folded, English lowered),
// returned in alphabet order.
export function letterCounts(text: string, id: AlphabetId): LetterCount[] {
  const alpha = alphabetOf(id);
  const src = id === "ar" ? foldArabic(text) : text.toLowerCase();
  const counts = new Map<string, number>();
  let total = 0;
  for (const ch of src) {
    if (alpha.includes(ch)) {
      counts.set(ch, (counts.get(ch) ?? 0) + 1);
      total += 1;
    }
  }
  return [...alpha].map((letter) => {
    const count = counts.get(letter) ?? 0;
    return { letter, count, pct: total > 0 ? (count / total) * 100 : 0 };
  });
}

export function mostCommonLetter(text: string, id: AlphabetId): LetterCount | null {
  const rows = letterCounts(text, id).filter((r) => r.count > 0);
  if (rows.length === 0) return null;
  return rows.reduce((best, r) => (r.count > best.count ? r : best), rows[0] as LetterCount);
}

// Chi-squared distance between a candidate plaintext's letter
// counts and the language's expected frequencies (lower = closer
// to real language).
export function chiSquared(text: string, id: AlphabetId): number {
  const rows = letterCounts(text, id);
  const total = rows.reduce((s, r) => s + r.count, 0);
  if (total === 0) return Number.POSITIVE_INFINITY;
  const freq = expectedFreq(id);
  let chi = 0;
  for (const r of rows) {
    const expected = ((freq[r.letter] ?? 0.1) / 100) * total;
    if (expected > 0) chi += ((r.count - expected) ** 2) / expected;
  }
  return chi;
}

export interface ShiftCandidate {
  key: number; // the encryption key this candidate assumes
  plain: string;
  chi: number;
}

// Try every Caesar key and rank the decryptions by how much they
// look like the language (frequency analysis, automated).
export function rankShifts(cipher: string, id: AlphabetId): ShiftCandidate[] {
  const size = alphabetOf(id).length;
  const out: ShiftCandidate[] = [];
  for (let key = 1; key < size; key++) {
    const plain = caesarDecrypt(cipher, key, id);
    out.push({ key, plain, chi: chiSquared(plain, id) });
  }
  return out.sort((a, b) => a.chi - b.chi);
}

// ---- Key strength / entropy ----

export interface KeyAnalysis {
  length: number;
  pool: number; // symbols the key draws from
  bits: number; // entropy estimate, length * log2(pool)
  keyspaceLog10: number; // log10 of the number of possible keys
  crackSeconds: number; // average time at GUESSES_PER_SEC
  classes: { lower: boolean; upper: boolean; digits: boolean; symbols: boolean; arabic: boolean };
}

export const GUESSES_PER_SEC = 1e9;

export function analyseKey(key: string): KeyAnalysis {
  const classes = {
    lower: /[a-z]/.test(key),
    upper: /[A-Z]/.test(key),
    digits: /[0-9٠-٩]/.test(key),
    symbols: /[^a-zA-Z0-9٠-٩\u0600-\u06FF\s]/.test(key),
    arabic: /[\u0627-\u064A]/.test(key),
  };
  let pool = 0;
  if (classes.lower) pool += 26;
  if (classes.upper) pool += 26;
  if (classes.digits) pool += 10;
  if (classes.symbols) pool += 33;
  if (classes.arabic) pool += 28;
  const length = [...key].length;
  const bits = pool > 1 ? length * Math.log2(pool) : 0;
  const keyspaceLog10 = pool > 1 ? length * Math.log10(pool) : 0;
  // Average crack = half the keyspace at the guessing rate; computed
  // in log space so huge keys do not overflow.
  const crackSeconds = pool > 1 && length > 0
    ? Math.pow(10, keyspaceLog10 - Math.log10(2 * GUESSES_PER_SEC))
    : 0;
  return { length, pool, bits, keyspaceLog10, crackSeconds, classes };
}

// log10(n!) — the substitution cipher's keyspace size, 26! ≈ 4×10^26.
export function log10Factorial(n: number): number {
  let s = 0;
  for (let i = 2; i <= n; i++) s += Math.log10(i);
  return s;
}

export const AES256_LOG10 = 256 * Math.log10(2); // ≈ 77.06

// Weak-key smells a student can fix: too short, one class only,
// a straight run (1234 / abcd), one repeated character, or a
// famous weak word.
export type KeyWeakness = "short" | "oneClass" | "run" | "repeat" | "common";
const COMMON_KEYS = [
  "password", "123456", "12345678", "qwerty", "111111", "000000",
  "abc123", "iloveyou", "admin", "letmein", "football", "monkey",
];
export function keyWeaknesses(key: string): KeyWeakness[] {
  const out: KeyWeakness[] = [];
  const lower = key.toLowerCase();
  if ([...key].length > 0 && [...key].length < 8) out.push("short");
  const a = analyseKey(key);
  const classCount = Object.values(a.classes).filter(Boolean).length;
  if (key.length > 0 && classCount <= 1) out.push("oneClass");
  if (/(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|asdf)/.test(lower)) out.push("run");
  if (key.length >= 3 && [...key].every((ch) => ch === key[0])) out.push("repeat");
  if (COMMON_KEYS.some((w) => lower.includes(w))) out.push("common");
  return out;
}

// Strength band from entropy bits (teaching scale).
export function strengthBand(bits: number): 0 | 1 | 2 | 3 | 4 {
  if (bits < 28) return 0; // very weak (a PIN)
  if (bits < 45) return 1; // weak
  if (bits < 60) return 2; // fair
  if (bits < 80) return 3; // strong
  return 4; // very strong
}
