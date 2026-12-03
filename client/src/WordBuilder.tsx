// لعبة بناء الكلمات العربية — Arabic word-builder game.
//
// The student gets one set of letter tiles (7–8 letters) and a
// countdown, and builds as many real Arabic words as possible from
// those letters — each tile usable at most once per word, exactly
// like the printed anagrams games. Tapping tiles builds the word;
// submitting checks it against the set's own hand-built dictionary
// (every entry machine-verified at build time to be formable from
// the tiles). Points grow with word length (3 letters = 10 … 6+ =
// 40/60), a hint reveals the first and last letters of a missing
// word for 5 points, and the round ends when the clock runs out,
// when every word is found, or when the student ends it early. The
// review screen is the real lesson: every found word and every
// missed word is listed with its meaning, tappable for its card.
// The best score per set is kept on the device; a finished round
// also pays account points server-side through recordChallengeResult
// (kind "wordbuild", 2 points per word found, the quick challenges'
// shared anti-farming rule). All content is built-in — nothing is
// fetched. Bilingual inline (ar/en) like the rest of the platform.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Check, ChevronLeft, ChevronRight, Clock, Crown, Delete, Eraser, Flag,
Lightbulb, Moon, RotateCcw, Shuffle, Sparkles, Star, Sun, Timer,
Trophy, Type,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import { WORD_SETS, normalizeArabic, wordPoints, type WordEntry, type WordSet } from "./wordBuildData";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const num = (n: number, lang: Lang) =>
  new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(n);

const BEST_KEY = "emtehanak.wordbuild.best.v1";

interface BestEntry { score: number; found: number }
type BestMap = Record<string, BestEntry>;

function loadBest(): BestMap {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") return parsed as BestMap;
  } catch { /* private mode */ }
  return {};
}
function saveBest(map: BestMap) {
  try { localStorage.setItem(BEST_KEY, JSON.stringify(map)); } catch { /* private mode */ }
}

/** Deterministic shuffle (seeded, like the other games). */
function shuffled<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed * 9301 + 49297;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = a[i]!; a[i] = a[j]!; a[j] = tmp;
  }
  return a;
}

interface Tile { id: number; ch: string }

type Phase = "pick" | "play" | "done";
type Feedback = { kind: "good" | "bad" | "info"; text: string } | null;

export function WordBuilderScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const queryClient = useQueryClient();

  const [phase, setPhase] = useState<Phase>("pick");
  const [setDef, setSetDef] = useState<WordSet | null>(null);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [used, setUsed] = useState<number[]>([]); // tile ids, in build order
  const [found, setFound] = useState<string[]>([]); // normalised words
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [shake, setShake] = useState(0);
  const [lastGain, setLastGain] = useState<{ points: number; key: number } | null>(null);
  const [selected, setSelected] = useState<WordEntry | null>(null);
  const [best, setBest] = useState<BestMap>(loadBest);
  const [awarded, setAwarded] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);

  const endAtRef = useRef(0);
  const recordedRef = useRef(false);
  const seedRef = useRef(1);

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; total: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "wordbuild", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });

  const dict = useMemo(() => {
    const map = new Map<string, WordEntry>();
    if (setDef) for (const w of setDef.words) map.set(normalizeArabic(w.w), w);
    return map;
  }, [setDef]);

  const builtWord = useMemo(() => {
    const byId = new Map(tiles.map((tl) => [tl.id, tl.ch]));
    return used.map((id) => byId.get(id) ?? "").join("");
  }, [tiles, used]);

  const maxLen = useMemo(
    () => (setDef ? Math.max(...setDef.words.map((w) => [...normalizeArabic(w.w)].length)) : 0),
    [setDef],
  );
  const foundEntries = useMemo(
    () => found.map((k) => dict.get(k)).filter((e): e is WordEntry => !!e)
      .sort((a, b) => [...normalizeArabic(b.w)].length - [...normalizeArabic(a.w)].length),
    [found, dict],
  );
  const missedEntries = useMemo(
    () => (setDef ? setDef.words.filter((w) => !found.includes(normalizeArabic(w.w))) : []),
    [setDef, found],
  );

  /** True wall-clock elapsed seconds of the current round, read
   *  straight from the deadline — never from the ticking state, which
   *  a backgrounded/throttled tab can leave stale. */
  const elapsedNow = () => {
    if (!setDef) return 0;
    const left = Math.max(0, (endAtRef.current - Date.now()) / 1000);
    return Math.min(setDef.seconds, Math.max(0, setDef.seconds - left));
  };

  const finishRound = (finalFound: string[], finalElapsed: number) => {
    if (!setDef) return;
    setElapsed(finalElapsed);
    setPhase("done");
    setBest((prev) => {
      const old = prev[setDef.id];
      const entry: BestEntry = {
        score: Math.max(old?.score ?? 0, score),
        found: Math.max(old?.found ?? 0, finalFound.length),
      };
      const map = { ...prev, [setDef.id]: entry };
      saveBest(map);
      return map;
    });
    if (token && !recordedRef.current) {
      recordedRef.current = true;
      recordM.mutate({ correct: finalFound.length, total: setDef.words.length, durationSec: Math.max(0, Math.round(finalElapsed)) });
    }
  };

  // Countdown — driven by a wall-clock deadline so a backgrounded
  // tab cannot stretch the round.
  useEffect(() => {
    if (phase !== "play" || !setDef) return;
    const id = window.setInterval(() => {
      const left = Math.max(0, (endAtRef.current - Date.now()) / 1000);
      setTimeLeft(left);
      if (left <= 0) {
        window.clearInterval(id);
        finishRound(found, setDef.seconds);
      }
    }, 200);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, setDef, found]);

  const startRound = (s: WordSet) => {
    seedRef.current += 1;
    const base: Tile[] = s.letters.map((ch, i) => ({ id: i, ch }));
    setTiles(shuffled(base, seedRef.current * 13 + s.letters.length));
    setSetDef(s);
    setUsed([]);
    setFound([]);
    setScore(0);
    setFeedback(null);
    setHint(null);
    setHintsUsed(0);
    setLastGain(null);
    setSelected(null);
    setAwarded(null);
    setElapsed(0);
    recordedRef.current = false;
    endAtRef.current = Date.now() + s.seconds * 1000;
    setTimeLeft(s.seconds);
    setPhase("play");
  };

  const tapTile = (tile: Tile) => {
    if (phase !== "play" || used.includes(tile.id)) return;
    setUsed((u) => [...u, tile.id]);
    setFeedback(null);
  };

  const tapBuilt = (pos: number) => {
    setUsed((u) => u.filter((_, i) => i !== pos));
  };

  const submit = () => {
    if (!setDef || phase !== "play") return;
    const norm = normalizeArabic(builtWord);
    const len = [...norm].length;
    if (len < 3) {
      setFeedback({ kind: "bad", text: L(lang, "الكلمة قصيرة — كوّن كلمة من ٣ حروف على الأقل.", "Too short — build a word of at least 3 letters.") });
      setShake((s) => s + 1);
      return;
    }
    if (found.includes(norm)) {
      setFeedback({ kind: "info", text: L(lang, "كوّنت الكلمة دي قبل كده — جرّب كلمة جديدة!", "You already found that word — try a new one!") });
      setUsed([]);
      return;
    }
    const entry = dict.get(norm);
    if (!entry) {
      setFeedback({ kind: "bad", text: L(lang, "الكلمة دي مش موجودة في قاموس الجولة دي — راجع الحروف وجرّب ترتيب تاني.", "That word isn't in this round's dictionary — check the letters and try another arrangement.") });
      setShake((s) => s + 1);
      return;
    }
    const gain = wordPoints(len);
    const nextFound = [...found, norm];
    setFound(nextFound);
    setScore((s) => s + gain);
    setLastGain({ points: gain, key: Date.now() });
    setHint(null);
    setUsed([]);
    if (len >= maxLen) {
      setFeedback({ kind: "good", text: L(lang, `👑 «${entry.w}» — دي أطول كلمة في الجولة! +${num(gain, lang)} نقطة`, `👑 “${entry.w}” — that's the longest word of the round! +${gain} points`) });
    } else {
      setFeedback({ kind: "good", text: L(lang, `صح! «${entry.w}» +${num(gain, lang)} نقطة — معناها: ${entry.mAr}`, `Correct! “${entry.w}” +${gain} points — it means: ${entry.mEn}`) });
    }
    if (nextFound.length >= setDef.words.length) {
      finishRound(nextFound, elapsedNow());
    }
  };

  const useHint = () => {
    if (!setDef || phase !== "play") return;
    const missing = missedEntries;
    if (missing.length === 0) return;
    const pick = missing[Math.floor(Math.random() * missing.length)]!;
    const chars = [...pick.w];
    const pattern = chars.length <= 2
      ? pick.w
      : `${chars[0]}${" ـ ".repeat(chars.length - 2)}${chars[chars.length - 1]}`;
    setScore((s) => Math.max(0, s - 5));
    setHintsUsed((h) => h + 1);
    setHint(L(lang, `تلميح (−٥ نقاط): فيه كلمة من ${num(chars.length, lang)} حروف بتبدأ وتنتهي كده: ${pattern}`, `Hint (−5 points): a ${chars.length}-letter word starts and ends like this: ${pattern}`));
  };

  const endEarly = () => {
    if (!setDef) return;
    finishRound(found, elapsedNow());
  };

  const totalWords = setDef?.words.length ?? 0;
  const foundPct = totalWords ? found.length / totalWords : 0;
  const stars = phase === "done" ? (foundPct >= 0.75 ? 3 : foundPct >= 0.45 ? 2 : foundPct >= 0.2 ? 1 : 0) : 0;
  const mm = Math.floor(timeLeft / 60);
  const ss = Math.floor(timeLeft % 60);
  const lowTime = phase === "play" && timeLeft <= 15;

  const wordChip = (entry: WordEntry, wasFound: boolean) => (
    <button key={entry.w} type="button" onClick={() => setSelected(entry)}
      aria-label={L(lang, `معنى كلمة ${entry.w}`, `Meaning of the word ${entry.w}`)}
      className="min-h-9 rounded-full px-3 text-sm font-bold"
      style={selected?.w === entry.w
        ? { background: "var(--accent)", color: "#fff" }
        : wasFound
          ? { background: "var(--good-soft)", color: "var(--good)" }
          : { background: "var(--surface-2)", color: "var(--ink)" }}>
      {entry.w}
      <span className="ms-1 text-[11px] font-bold opacity-75">+{num(wordPoints([...normalizeArabic(entry.w)].length), lang)}</span>
    </button>
  );

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={phase === "play" ? () => setPhase("pick") : onClose}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Type className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "لعبة بناء الكلمات العربية", "Arabic Word Builder")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {/* ---------------- set picker ---------------- */}
      {phase === "pick" && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">
              {L(lang,
                "هيجيلك مجموعة حروف (٧ أو ٨)، ومهمّتك تكوّن منها أكبر عدد من الكلمات العربية الحقيقية قبل ما الوقت يخلص! اضغط على الحروف بالترتيب عشان تبني كلمتك — كل حرف تقدر تستخدمه مرة واحدة بس في الكلمة الواحدة. الكلمة الأطول بتجيب نقاط أكتر: ٣ حروف = ١٠ نقاط، و٤ = ١٥، و٥ = ٢٥، و٦ = ٤٠، و٧ فأكتر = ٦٠. وفي الآخر هتشوف كل الكلمات اللي لقّيتها واللي فاتتك بمعانيها — درس مفردات كامل في كل جولة.",
                "You get a set of letters (7 or 8), and your mission is to build as many real Arabic words as you can from them before the clock runs out! Tap the letters in order to build your word — each tile can be used only once per word. Longer words score more: 3 letters = 10 points, 4 = 15, 5 = 25, 6 = 40, 7+ = 60. At the end you'll see every word you found and every word you missed, with meanings — a full vocabulary lesson in every round.")}
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
              <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
                <Type className="h-4 w-4" />
                {L(lang, `${num(WORD_SETS.reduce((a, s) => a + s.words.length, 0), lang)} كلمة حقيقية في ٥ مجموعات`, `${WORD_SETS.reduce((a, s) => a + s.words.length, 0)} real words in 5 sets`)}
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-surface2 px-3 py-1">
                <Timer className="h-4 w-4 text-accent" />
                {L(lang, "ضد الوقت", "Against the clock")}
              </span>
            </p>
          </div>

          <div className="flex flex-col gap-3" role="group" aria-label={L(lang, "اختر مجموعة الحروف", "Choose a letter set")}>
            {WORD_SETS.map((s) => {
              const b = best[s.id];
              return (
                <button key={s.id} type="button" onClick={() => startRound(s)}
                  className="rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                  <span className="flex items-start gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-ink">{L(lang, s.titleAr, s.titleEn)}</span>
                        <span className="rounded-full bg-surface2 px-2 py-0.5 text-[11px] font-bold text-dim">{L(lang, s.levelAr, s.levelEn)}</span>
                        <span className="flex items-center gap-1 rounded-full bg-surface2 px-2 py-0.5 text-[11px] font-bold text-dim">
                          <Clock className="h-3 w-3" /> {num(s.seconds, lang)} {L(lang, "ثانية", "sec")}
                        </span>
                        {b && (
                          <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                            <Check className="h-3 w-3" /> {L(lang, "اتلعبت قبل كده", "Played before")}
                          </span>
                        )}
                      </span>
                      <span className="mt-2 flex flex-wrap gap-1.5" aria-hidden="true">
                        {s.letters.map((ch, i) => (
                          <span key={i} className="flex h-9 w-9 items-center justify-center rounded-xl bg-accentsoft font-display text-lg font-black text-accent">{ch}</span>
                        ))}
                      </span>
                      <span className="mt-2 block text-xs leading-relaxed text-dim">
                        {L(lang, `تقدر تكوّن ${num(s.words.length, lang)} كلمة من الحروف دي — أطولها ${num(Math.max(...s.words.map((w) => [...normalizeArabic(w.w)].length)), lang)} حروف.`,
                          `You can build ${s.words.length} words from these letters — the longest is ${Math.max(...s.words.map((w) => [...normalizeArabic(w.w)].length))} letters.`)}
                        {b && <> · <Trophy className="inline h-3.5 w-3.5 text-gold" /> {L(lang, `أفضل نتيجة: ${num(b.score, lang)} نقطة (${num(b.found, lang)} كلمة)`, `Best: ${b.score} points (${b.found} words)`)}</>}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- play ---------------- */}
      {phase === "play" && setDef && (
        <div>
          {/* scoreboard */}
          <div className="mb-3 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-display text-base font-bold text-ink">
                <Trophy className="h-5 w-5 text-gold" />
                {num(score, lang)} {L(lang, "نقطة", "pts")}
                {lastGain && (
                  <span key={lastGain.key} className="anim-float-up text-sm font-black" style={{ color: "var(--good)" }}>
                    +{num(lastGain.points, lang)}
                  </span>
                )}
              </span>
              <span className="rounded-full bg-accentsoft px-3 py-1 text-sm font-bold text-accent">
                {num(found.length, lang)} / {num(totalWords, lang)} {L(lang, "كلمة", "words")}
              </span>
              <span className="flex items-center gap-1.5 font-display text-base font-bold"
                style={{ color: lowTime ? "var(--bad)" : "var(--ink)" }} role="timer" aria-label={L(lang, "الوقت المتبقي", "Time left")}>
                <Timer className="h-5 w-5" />
                {num(mm, lang)}:{String(ss).padStart(2, "0")}
              </span>
            </div>
            <div className="mt-3 flex gap-2">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar" aria-valuenow={Math.round(timeLeft)} aria-valuemax={setDef.seconds} aria-label={L(lang, "شريط الوقت", "Time bar")}>
                <div className="h-full rounded-full transition-all duration-200" style={{ width: `${(timeLeft / setDef.seconds) * 100}%`, background: lowTime ? "var(--bad)" : "var(--accent)" }} />
              </div>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar" aria-valuenow={found.length} aria-valuemax={totalWords} aria-label={L(lang, "شريط الكلمات", "Words bar")}>
                <div className="h-full rounded-full transition-all" style={{ width: `${foundPct * 100}%`, background: "var(--gold)" }} />
              </div>
            </div>
          </div>

          {/* built word */}
          <div key={shake} className={shake ? "anim-shake" : ""}>
            <div className="mb-3 flex min-h-16 flex-wrap items-center justify-center gap-1.5 rounded-3xl border-2 border-dashed px-3 py-3"
              style={{ borderColor: "var(--border)", background: "var(--surface)" }}
              aria-label={L(lang, "الكلمة التي تبنيها الآن", "The word you are building")}
              aria-live="polite">
              {used.length === 0 ? (
                <span className="text-sm font-bold text-dim">{L(lang, "اضغط على الحروف تحت عشان تبني كلمتك…", "Tap the letters below to build your word…")}</span>
              ) : (
                used.map((id, pos) => {
                  const tile = tiles.find((tl) => tl.id === id);
                  return (
                    <button key={`${id}-${pos}`} type="button" onClick={() => tapBuilt(pos)}
                      aria-label={L(lang, `احذف حرف ${tile?.ch ?? ""} من الكلمة`, `Remove the letter ${tile?.ch ?? ""}`)}
                      className="pop-in flex h-12 w-12 items-center justify-center rounded-2xl font-display text-2xl font-black text-white shadow-sm"
                      style={{ background: "var(--accent)" }}>
                      {tile?.ch ?? ""}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* letter tiles */}
          <div className="mb-3 flex flex-wrap items-center justify-center gap-2" role="group" aria-label={L(lang, "حروف الجولة", "Round letters")}>
            {tiles.map((tile) => {
              const isUsed = used.includes(tile.id);
              return (
                <button key={tile.id} type="button" onClick={() => tapTile(tile)} disabled={isUsed}
                  aria-label={L(lang, `حرف ${tile.ch}`, `Letter ${tile.ch}`)}
                  className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 font-display text-3xl font-black shadow-sm transition active:scale-95"
                  style={isUsed
                    ? { borderColor: "var(--border)", background: "var(--surface-2)", color: "var(--dim)", opacity: 0.45 }
                    : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                  {tile.ch}
                </button>
              );
            })}
          </div>

          {/* actions */}
          <div className="mb-3 grid grid-cols-4 gap-2">
            <button type="button" onClick={submit} disabled={used.length === 0}
              className="col-span-2 flex min-h-12 items-center justify-center gap-1.5 rounded-2xl font-display text-base font-bold text-white disabled:opacity-40"
              style={{ background: "var(--good)" }}>
              <Check className="h-5 w-5" /> {L(lang, "كوّن الكلمة", "Build it")}
            </button>
            <button type="button" onClick={() => setUsed((u) => u.slice(0, -1))} disabled={used.length === 0}
              aria-label={L(lang, "احذف آخر حرف", "Delete last letter")}
              className="flex min-h-12 items-center justify-center gap-1 rounded-2xl border-2 font-bold disabled:opacity-40"
              style={{ borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
              <Delete className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => setUsed([])} disabled={used.length === 0}
              aria-label={L(lang, "امسح الكلمة كلها", "Clear the whole word")}
              className="flex min-h-12 items-center justify-center gap-1 rounded-2xl border-2 font-bold disabled:opacity-40"
              style={{ borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
              <Eraser className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => { seedRef.current += 1; setTiles((tls) => shuffled(tls, seedRef.current * 7 + 3)); }}
              className="col-span-2 flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-2 text-sm font-bold"
              style={{ borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
              <Shuffle className="h-4.5 w-4.5" /> {L(lang, "اخلط الحروف", "Shuffle letters")}
            </button>
            <button type="button" onClick={useHint}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-2 text-sm font-bold"
              style={{ borderColor: "var(--border)", color: "var(--gold)", background: "var(--surface)" }}>
              <Lightbulb className="h-4.5 w-4.5" /> {L(lang, "تلميح −٥", "Hint −5")}
            </button>
            <button type="button" onClick={endEarly}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-2 text-sm font-bold"
              style={{ borderColor: "var(--border)", color: "var(--bad)", background: "var(--surface)" }}>
              <Flag className="h-4.5 w-4.5" /> {L(lang, "إنهاء", "Finish")}
            </button>
          </div>

          {hint && (
            <p className="mb-3 flex items-start gap-1.5 rounded-xl px-3 py-2 text-sm font-bold leading-relaxed" style={{ background: "var(--gold-soft)", color: "var(--gold)" }} role="status">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" /> {hint}
            </p>
          )}
          {feedback && (
            <p className="mb-3 rounded-xl px-3.5 py-2.5 text-center text-sm font-bold leading-relaxed" role="status"
              style={feedback.kind === "good"
                ? { background: "var(--good-soft)", color: "var(--good)" }
                : feedback.kind === "bad"
                  ? { background: "var(--bad-soft)", color: "var(--bad)" }
                  : { background: "var(--accent-soft)", color: "var(--accent)" }}>
              {feedback.text}
            </p>
          )}

          {/* found words */}
          {foundEntries.length > 0 && (
            <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "الكلمات التي كوّنتها", "Words you built")}>
              <h2 className="mb-2 flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                <Sparkles className="h-4 w-4 text-accent" />
                {L(lang, `كلماتك (${num(foundEntries.length, lang)}) — اضغط على أي كلمة عشان تشوف معناها`, `Your words (${foundEntries.length}) — tap any word for its meaning`)}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {foundEntries.map((e) => wordChip(e, true))}
              </div>
              {selected && found.includes(normalizeArabic(selected.w)) && (
                <p className="pop-in mt-3 rounded-xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-ink" aria-live="polite">
                  <strong className="font-display">{selected.w}</strong>: {L(lang, selected.mAr, selected.mEn)}
                </p>
              )}
            </section>
          )}
        </div>
      )}

      {/* ---------------- done ---------------- */}
      {phase === "done" && setDef && (
        <div>
          <div className="pop-in mb-4 rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
            <div className="flex items-center justify-center gap-1" aria-label={L(lang, `تقييمك: ${num(stars, lang)} من ٣ نجوم`, `Your rating: ${stars} of 3 stars`)}>
              {[0, 1, 2].map((i) => (
                <Star key={i} className="h-8 w-8" style={{ color: i < stars ? "var(--gold)" : "var(--border)", fill: i < stars ? "var(--gold)" : "transparent" }} />
              ))}
            </div>
            <p className="mt-2 font-display text-2xl font-black text-ink">
              {found.length >= totalWords
                ? L(lang, "مذهل! لقّيت كل الكلمات 👑", "Amazing! You found every word 👑")
                : foundPct >= 0.45
                  ? L(lang, "جولة قوية! 🎉", "A strong round! 🎉")
                  : L(lang, "جولة حلوة — واللي جاي أحلى", "A good round — the next one will be better")}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              {L(lang, `كوّنت ${num(found.length, lang)} كلمة من أصل ${num(totalWords, lang)} في ${num(Math.round(elapsed), lang)} ثانية، وسجّلت ${num(score, lang)} نقطة.`,
                `You built ${found.length} of ${totalWords} words in ${Math.round(elapsed)} seconds and scored ${score} points.`)}
              {hintsUsed > 0 && <> {L(lang, `استخدمت ${num(hintsUsed, lang)} تلميح.`, `You used ${hintsUsed} hint${hintsUsed > 1 ? "s" : ""}.`)}</>}
            </p>
            {awarded !== null && awarded > 0 && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                <Trophy className="h-4 w-4" />
                {L(lang, `أضفنا ${num(awarded, lang)} نقطة لحسابك في المنصة`, `${awarded} points added to your platform account`)}
              </p>
            )}
            {token === null && (
              <p className="mt-2 text-xs leading-relaxed text-dim">
                {L(lang, "سجّل دخولك عشان نقاط الجولات دي تتضاف لحسابك ومستواك في المنصة.", "Sign in so round points like these land on your account and level.")}
              </p>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => startRound(setDef)}
                className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl font-display font-bold text-white"
                style={{ background: "var(--accent)" }}>
                <RotateCcw className="h-5 w-5" /> {L(lang, "العب تاني", "Play again")}
              </button>
              <button type="button" onClick={() => setPhase("pick")}
                className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border-2 font-display font-bold"
                style={{ borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                <Type className="h-5 w-5" /> {L(lang, "مجموعة تانية", "Another set")}
              </button>
            </div>
          </div>

          {selected && (
            <p className="pop-in mb-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-ink shadow-sm" aria-live="polite">
              <strong className="font-display text-base">{selected.w}</strong>
              <span className="ms-1 rounded-full bg-accentsoft px-2 py-0.5 text-[11px] font-bold text-accent">
                {num([...normalizeArabic(selected.w)].length, lang)} {L(lang, "حروف", "letters")} · +{num(wordPoints([...normalizeArabic(selected.w)].length), lang)} {L(lang, "نقطة", "pts")}
              </span>
              <span className="mt-1 block">{L(lang, selected.mAr, selected.mEn)}</span>
            </p>
          )}

          {foundEntries.length > 0 && (
            <section className="mb-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "الكلمات التي كوّنتها", "Words you built")}>
              <h2 className="mb-2 flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                <Check className="h-4 w-4" style={{ color: "var(--good)" }} />
                {L(lang, `كوّنتها (${num(foundEntries.length, lang)})`, `You built (${foundEntries.length})`)}
              </h2>
              <div className="flex flex-wrap gap-1.5">{foundEntries.map((e) => wordChip(e, true))}</div>
            </section>
          )}

          {missedEntries.length > 0 && (
            <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "الكلمات التي فاتتك", "Words you missed")}>
              <h2 className="mb-2 flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                <Crown className="h-4 w-4 text-gold" />
                {L(lang, `فاتتك (${num(missedEntries.length, lang)}) — اضغط على أي كلمة واتعلّم معناها للجولة الجاية`, `You missed (${missedEntries.length}) — tap any word and learn it for next time`)}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {[...missedEntries]
                  .sort((a, b) => [...normalizeArabic(b.w)].length - [...normalizeArabic(a.w)].length)
                  .map((e) => wordChip(e, false))}
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
