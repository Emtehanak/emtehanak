// تسميع الحفظ بالصوت — memorisation recitation checker.
//
// The student picks a text to recite from memory — any of the 114
// surahs of the complete Qur'an (fully vocalised Uthmani text, served
// from the server one verse range at a time via getQuranSurah; long
// surahs are studied range by range, at most RANGE_MAX verses per
// session), or any text they paste themselves (a lesson paragraph, a
// poem, a hadith) — studies it, then recites it aloud with the text
// hidden. The browser recognizer transcribes the recitation and the
// platform FOLLOWS THE WORDS live: every target word is aligned
// against what was heard (normalised edit alignment — Arabic
// diacritics, hamza/alef and ta-marbuta variants forgiven) and lights
// up as it is said: green when right, red with the word actually
// heard when wrong, and marked when skipped or forgotten. The report
// shows the whole text with every spot marked, the score, and a
// short coach note from the server (checkRecitation) naming those
// exact spots. Qur'an ranges can also be heard in the platform's
// natural voice (getQuranAudio — the client names only the surah and
// the verse range, so a pasted text can never be synthesized). Where
// the browser has no speech input, the student types the recitation
// from memory instead and gets the same word-by-word report.
// Stateless like the pronunciation trainer: nothing is stored, no
// points are awarded.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
BookOpen, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, Eye, EyeOff,
Loader2, Mic, Moon, RotateCcw, Search, Send, Square, Sun, Volume2, XCircle,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import { isStaticEdition } from "./edition";
import { t, type Lang } from "./i18n";
import { SURAHS, type SurahMeta } from "./quranData";
import { SegmentSpeaker, speechRecognitionSupported, startListening, type ListenHandle } from "./voice";
import robotWave from "./assets/robot-wave.webp";
import robotThink from "./assets/robot-think.webp";
import robotHappy from "./assets/robot-happy.webp";

// GitHub Pages edition: the chosen range is spoken by the browser's
// own voice from the locally served Qur'an text (annotation marks
// stripped, like the server's spoken form).
const STATIC_VOICE = isStaticEdition();

const FIELDS = actionFields<typeof Actions>();

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

/** Verses per memorisation session (mirrors the server's cap): the
 *  word-by-word alignment is quadratic in the word count, so one
 *  session stays within one range — a long surah is memorised range
 *  by range until it is complete. */
const RANGE_MAX = 40;

// ---------- word tracking (the platform follows the recitation) ----------

/** Forgiving word normalisation: Arabic diacritics/tatweel dropped,
 *  hamza and alef forms unified, ta-marbuta/ha and alef-maqsura/ya
 *  unified (recognizers rarely honour them), punctuation stripped,
 *  Latin lower-cased. Two words match when their normal forms do. */
function normalizeWord(w: string): string {
  return w
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

function tokenize(text: string): string[] {
  return text.split(/\s+/).map((s) => s.trim()).filter(Boolean);
}

/** Target words for the alignment: the mushaf's annotation signs
 *  (pause marks like ۛ that stand alone between words in the Uthmani
 *  script) are never pronounced, so a token that normalises to
 *  nothing is not a word the student can be scored on. */
function targetTokenize(text: string): string[] {
  return tokenize(text).filter((w) => normalizeWord(w) !== "");
}

/** Search folding for the surah picker: same forgiving Arabic
 *  normalisation, over the whole name. */
function normalizeForSearch(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

type WordStatus = "correct" | "wrong" | "missed" | "pending";
interface AlignedWord { word: string; status: WordStatus; said?: string }

/**
 * Edit-aligns the heard words against the target words (dynamic
 * programming; texts here are short). While the recitation is still
 * running (`final: false`), target words past the last word the
 * student has actually reached stay "pending" — a word only counts
 * as missed once the student has moved past it, or when the
 * recitation is finished.
 */
function alignWords(targetWords: string[], heardWords: string[], final: boolean): { words: AlignedWord[]; extra: number } {
  const T = targetWords.map(normalizeWord);
  const H = heardWords.map(normalizeWord);
  const n = T.length;
  const m = H.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 1; i <= n; i++) dp[i]![0] = i;
  for (let j = 1; j <= m; j++) dp[0]![j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = T[i - 1] === H[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(dp[i - 1]![j - 1]! + cost, dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1);
    }
  }
  const words: AlignedWord[] = targetWords.map((w) => ({ word: w, status: "missed" as WordStatus }));
  let extra = 0;
  // The furthest target word the student has actually reached (said
  // right or wrong) — live, everything beyond it is still pending.
  let frontier = -1;
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && T[i - 1] === H[j - 1] && dp[i]![j] === dp[i - 1]![j - 1]) {
      words[i - 1] = { word: targetWords[i - 1]!, status: "correct" };
      if (i - 1 > frontier) frontier = i - 1;
      i--; j--;
    } else if (i > 0 && j > 0 && dp[i]![j] === dp[i - 1]![j - 1]! + 1) {
      words[i - 1] = { word: targetWords[i - 1]!, status: "wrong", said: heardWords[j - 1] };
      if (i - 1 > frontier) frontier = i - 1;
      i--; j--;
    } else if (i > 0 && dp[i]![j] === dp[i - 1]![j]! + 1) {
      words[i - 1] = { word: targetWords[i - 1]!, status: "missed" };
      i--;
    } else if (j > 0) {
      extra++;
      j--;
    } else if (i > 0) {
      words[i - 1] = { word: targetWords[i - 1]!, status: "missed" };
      i--;
    }
  }
  if (!final) {
    for (let k = frontier + 1; k < n; k++) words[k] = { word: targetWords[k]!, status: "pending" };
  }
  return { words, extra };
}

/** The recognizer language follows the text's own script. */
function textLangOf(text: string): "ar-EG" | "en-US" {
  const arabic = (text.match(/[؀-ۿ]/g) ?? []).length;
  const latin = (text.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;
  return latin > arabic ? "en-US" : "ar-EG";
}

type Phase = "choose" | "study" | "recite" | "report";

interface ChosenText {
  title: string;
  text: string;
  /** The verses of a Qur'an choice, in order (for the numbered study
   *  view); null for the student's own pasted text. */
  verses: { n: number; text: string }[] | null;
  /** The Qur'an range this choice came from (the voice can read
   *  those); null for the student's own pasted text. */
  quran: { surah: number; fromAyah: number; toAyah: number } | null;
}

export function RecitationScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");

  const [phase, setPhase] = useState<Phase>("choose");
  const [source, setSource] = useState<"builtin" | "custom">("builtin");
  const [customTitle, setCustomTitle] = useState("");
  const [customText, setCustomText] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<ChosenText | null>(null);

  // ---- the Qur'an picker: search + surah + verse range ----
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<SurahMeta | null>(null);
  const [rangeFrom, setRangeFrom] = useState("1");
  const [rangeTo, setRangeTo] = useState("1");
  const [rangeError, setRangeError] = useState<string | null>(null);

  const filteredSurahs = useMemo(() => {
    const raw = query.trim();
    if (!raw) return SURAHS;
    const q = normalizeForSearch(raw.replace(/^(سورة|surah)\s+/i, ""));
    const qLatin = raw.toLowerCase();
    return SURAHS.filter((s) =>
      normalizeForSearch(s.ar).includes(q)
      || s.en.toLowerCase().includes(qLatin)
      || s.meaning.toLowerCase().includes(qLatin)
      || String(s.n) === raw,
    );
  }, [query]);

  const rangeFromNum = Number.parseInt(rangeFrom, 10);
  const rangeToNum = Number.parseInt(rangeTo, 10);
  const rangeCount = selected
    && Number.isFinite(rangeFromNum) && Number.isFinite(rangeToNum)
    && rangeFromNum >= 1 && rangeToNum >= rangeFromNum
    ? rangeToNum - rangeFromNum + 1
    : null;

  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [typed, setTyped] = useState("");
  const [inputMode, setInputMode] = useState<"voice" | "type">("voice");
  const [showText, setShowText] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [audioFailed, setAudioFailed] = useState(false);
  const [finalHeard, setFinalHeard] = useState("");

  const supported = speechRecognitionSupported();
  const listenRef = useRef<ListenHandle | null>(null);
  const heardRef = useRef("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speakerRef = useRef<SegmentSpeaker | null>(null);
  const playSessionRef = useRef(0);

  const targetWords = useMemo(() => (chosen ? targetTokenize(chosen.text) : []), [chosen]);
  const liveHeard = phase === "recite" ? (inputMode === "voice" ? heard : typed) : finalHeard;
  const alignment = useMemo(
    () => alignWords(targetWords, tokenize(liveHeard), phase === "report"),
    [targetWords, liveHeard, phase],
  );
  const correctCount = alignment.words.filter((w) => w.status === "correct").length;
  const wrongCount = alignment.words.filter((w) => w.status === "wrong").length;
  const missedCount = alignment.words.filter((w) => w.status === "missed").length;
  const score = targetWords.length > 0 ? Math.round((correctCount / targetWords.length) * 100) : 0;

  // ---------- the platform voice (Qur'an ranges only) ----------
  const stopAudio = () => {
    playSessionRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    speakerRef.current?.stop();
    setSpeaking(false);
  };

  const playChosen = async () => {
    if (!chosen?.quran) return;
    const range = chosen.quran;
    stopAudio();
    const session = ++playSessionRef.current;
    if (STATIC_VOICE) {
      setAudioFailed(false);
      setSpeaking(true);
      // The spoken form drops the mushaf's annotation marks, exactly
      // like the server's synthesis input.
      const clean = chosen.text.replace(/[ۖ-ۭ﴿﴾]/g, " ").replace(/\s+/g, " ").trim();
      if (!speakerRef.current) {
        speakerRef.current = new SegmentSpeaker((speaking) => {
          if (!speaking) setSpeaking(false);
        });
      }
      const ok = speakerRef.current.speakSegments([clean], "ar", 0, () => undefined);
      if (!ok) {
        setSpeaking(false);
        setAudioFailed(true);
      }
      return;
    }
    setAudioFailed(false);
    setSpeaking(true);
    const el = new Audio();
    el.preload = "auto";
    audioRef.current = el;
    let part = 0;
    let total = Number.POSITIVE_INFINITY;
    let playedAny = false;
    while (session === playSessionRef.current && part < total) {
      let res: { ok: boolean; url: string | null; total: number };
      try {
        res = await api.getQuranAudio({
          token,
          surah: range.surah,
          fromAyah: range.fromAyah,
          toAyah: range.toAyah,
          part,
        });
      } catch {
        res = { ok: false, url: null, total: 0 };
      }
      if (session !== playSessionRef.current) return;
      total = res.total;
      if (!res.ok || !res.url) break;
      el.src = res.url;
      const done = new Promise<void>((resolve) => {
        el.onended = () => resolve();
        el.onerror = () => resolve();
      });
      try {
        await el.play();
        playedAny = true;
      } catch {
        break;
      }
      await done;
      if (session !== playSessionRef.current) return;
      part += 1;
    }
    if (session === playSessionRef.current) {
      audioRef.current = null;
      setSpeaking(false);
      if (!playedAny) setAudioFailed(true);
    }
  };

  // ---------- the coach note ----------
  const coachM = useMutation({
    mutationFn: async (args: { c: ChosenText; heardText: string; words: AlignedWord[]; sc: number }) =>
      await api.checkRecitation({
        token,
        lang,
        title: args.c.title,
        target: args.c.text,
        heard: args.heardText,
        score: args.sc,
        missed: args.words.filter((w) => w.status === "missed").map((w) => w.word).slice(0, 30),
        wrong: args.words
          .filter((w) => w.status === "wrong")
          .map((w) => ({ expected: w.word, said: w.said ?? "" }))
          .slice(0, 30),
      }),
  });

  // ---------- fetching the picked Qur'an range ----------
  const surahM = useMutation({
    mutationFn: async (args: { meta: SurahMeta; from: number; to: number }) =>
      await api.getQuranSurah({ token, surah: args.meta.n, fromAyah: args.from, toAyah: args.to }),
    onError: () => {
      setRangeError(L(lang, "نص السورة ما وصلش — اتأكد من الاتصال وجرّب تاني.", "The surah text didn't arrive — check the connection and try again."));
    },
  });

  // ---------- flow ----------
  const pickSurah = (meta: SurahMeta) => {
    setSelected(meta);
    setRangeFrom("1");
    setRangeTo(String(Math.min(meta.ayahs, RANGE_MAX)));
    setRangeError(null);
  };

  const startQuran = async () => {
    if (!selected) return;
    const from = Number.parseInt(rangeFrom, 10);
    const to = Number.parseInt(rangeTo, 10);
    if (!Number.isFinite(from) || !Number.isFinite(to) || from < 1 || to < 1 || from > selected.ayahs || to > selected.ayahs) {
      setRangeError(L(lang,
        `اكتب أرقام آيات صحيحة بين ١ و${selected.ayahs} (عدد آيات السورة).`,
        `Enter valid verse numbers between 1 and ${selected.ayahs} (the surah's verse count).`));
      return;
    }
    if (to < from) {
      setRangeError(L(lang, "آية النهاية لازم تكون بعد آية البداية أو زيها.", "The last verse must come after the first verse (or be the same one)."));
      return;
    }
    if (to - from + 1 > RANGE_MAX) {
      setRangeError(L(lang,
        `أكبر نطاق للحفظ والتسميع في المرة الواحدة ${RANGE_MAX} آية — قسّم السورة على مرات وكمّلها نطاق ورا نطاق.`,
        `The largest range for one memorisation session is ${RANGE_MAX} verses — split the surah into ranges and complete it range by range.`));
      return;
    }
    setRangeError(null);
    let res: Awaited<ReturnType<typeof api.getQuranSurah>>;
    try {
      res = await surahM.mutateAsync({ meta: selected, from, to });
    } catch {
      return; // onError above already worded it
    }
    if (!res.ok || res.verses.length === 0) {
      setRangeError(L(lang, "نص السورة ما وصلش — جرّب تاني.", "The surah text didn't arrive — try again."));
      return;
    }
    stopAudio();
    const whole = from === 1 && to === selected.ayahs;
    setChosen({
      title: whole
        ? L(lang, `سورة ${selected.ar}`, `Surah ${selected.en}`)
        : L(lang, `سورة ${selected.ar} — الآيات ${nf.format(from)} إلى ${nf.format(to)}`,
            `Surah ${selected.en} — verses ${from} to ${to}`),
      text: res.verses.map((v) => v.text).join(" "),
      verses: res.verses,
      quran: { surah: selected.n, fromAyah: from, toAyah: to },
    });
    setPhase("study");
  };

  const startCustom = () => {
    const text = customText.trim().replace(/\s+/g, " ");
    if (tokenize(text).length < 3) {
      setCustomError(L(lang, "النص قصير قوي — اكتب نصًا من ٣ كلمات على الأقل عشان التسميع يبقى له معنى.", "That text is too short — write at least 3 words so the recitation means something."));
      return;
    }
    setCustomError(null);
    stopAudio();
    setChosen({
      title: customTitle.trim() || L(lang, "نصّي الخاص", "My own text"),
      text,
      verses: null,
      quran: null,
    });
    setPhase("study");
  };

  const beginRecite = () => {
    stopAudio();
    setHeard("");
    heardRef.current = "";
    setTyped("");
    setFinalHeard("");
    setShowText(false);
    setInputMode(supported ? "voice" : "type");
    coachM.reset();
    setPhase("recite");
  };

  const toggleMic = () => {
    if (!chosen) return;
    if (listening) {
      listenRef.current?.stop();
      return;
    }
    heardRef.current = heard;
    const handle = startListening({
      lang: textLangOf(chosen.text),
      continuous: true,
      onText: (text) => {
        heardRef.current = text;
        setHeard(text);
      },
      onEnd: () => {
        setListening(false);
        listenRef.current = null;
      },
    });
    if (handle) {
      listenRef.current = handle;
      setListening(true);
    }
  };

  const finish = () => {
    if (!chosen) return;
    listenRef.current?.stop();
    setListening(false);
    stopAudio();
    const heardText = (inputMode === "voice" ? heardRef.current || heard : typed).trim();
    setFinalHeard(heardText);
    setPhase("report");
    if (heardText.length >= 1) {
      const words = alignWords(targetWords, tokenize(heardText), true).words;
      const sc = targetWords.length > 0
        ? Math.round((words.filter((w) => w.status === "correct").length / targetWords.length) * 100)
        : 0;
      coachM.mutate({ c: chosen, heardText, words, sc });
    }
  };

  const backToChoose = () => {
    listenRef.current?.stop();
    setListening(false);
    stopAudio();
    setChosen(null);
    setPhase("choose");
  };

  // Stop mic + voice if the screen goes away mid-recitation.
  useEffect(() => () => {
    listenRef.current?.stop();
    playSessionRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
    }
  }, []);

  const robotImg = phase === "report"
    ? (score >= 60 ? robotHappy : robotWave)
    : coachM.isPending || listening
      ? robotThink
      : robotWave;

  const wordChip = (w: AlignedWord, idx: number, revealPending: boolean) => {
    if (w.status === "pending" && !revealPending) {
      return (
        <span key={idx} aria-label={L(lang, "كلمة لسه ما اتقالتش", "A word not said yet")}
          className="inline-block rounded-lg bg-surface2 px-2 py-0.5 tracking-widest text-dim">
          •••
        </span>
      );
    }
    const style = w.status === "correct"
      ? { background: "var(--good-soft)", color: "var(--good)" }
      : w.status === "wrong"
        ? { background: "var(--bad-soft)", color: "var(--bad)" }
        : w.status === "missed"
          ? { background: "var(--gold-soft)", color: "var(--gold)" }
          : { background: "var(--surface-2)", color: "var(--dim)" };
    return (
      <span key={idx} className="inline-flex flex-col items-center rounded-lg px-2 py-0.5 align-top" style={style}>
        <span className="font-bold leading-relaxed">{w.word}</span>
        {w.status === "wrong" && w.said && (
          <span className="text-[11px] font-bold leading-tight line-through opacity-80">{w.said}</span>
        )}
      </span>
    );
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Mic className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "تسميع الحفظ بالصوت", "Recite from Memory")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {/* ---------- choose the text ---------- */}
      {phase === "choose" && (
        <div>
          <div className="mb-4 flex items-center gap-3 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <img src={robotWave} alt="" className="anim-bot-float h-20 w-auto shrink-0 select-none" draggable={false} />
            <p className="text-sm leading-relaxed text-ink">
              {L(lang,
                "اختر أي سورة من القرآن الكريم كله (١١٤ سورة بالنص المشكول)، أو حطّ نصّك اللي حافظه. ادرس النص واسمعه بصوت المنصة، وبعدين سمّعه بصوتك من غير ما تبص — المنصة هتتابعك كلمة كلمة وتورّيك مكان الغلط والنسيان بالضبط. والسور الكبيرة بتتحفظ نطاق آيات ورا نطاق لحد ما تكملها.",
                "Pick any surah from the whole Qur'an (all 114, in the fully vocalised script), or paste a text you've memorised. Study it, hear it in the platform voice, then recite it aloud without looking — the platform follows you word by word and shows you exactly where you slipped or forgot. Long surahs are memorised verse range by verse range until complete.")}
            </p>
          </div>

          <div className="mb-4 flex gap-2" role="tablist" aria-label={L(lang, "مصدر النص", "Text source")}>
            <button type="button" role="tab" aria-selected={source === "builtin"} onClick={() => setSource("builtin")}
              className="min-h-11 flex-1 rounded-xl font-bold"
              style={source === "builtin" ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)" }}>
              {L(lang, "سور القرآن الكريم", "The Holy Qur'an")}
            </button>
            <button type="button" role="tab" aria-selected={source === "custom"} onClick={() => setSource("custom")}
              className="min-h-11 flex-1 rounded-xl font-bold"
              style={source === "custom" ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)" }}>
              {L(lang, "نص خاص بي", "My own text")}
            </button>
          </div>

          {source === "builtin" ? (
            <div>
              {/* search over all 114 surahs */}
              <div className="relative mb-3">
                <Search className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-dim" />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
                  aria-label={L(lang, "دوّر على سورة باسمها أو رقمها", "Search for a surah by name or number")}
                  placeholder={L(lang, "دوّر على سورة… مثال: الكهف، يس، ١٨", "Search for a surah… e.g. Al-Kahf, Yaseen, 18")}
                  className="min-h-12 w-full rounded-2xl border border-line bg-surface ps-11 pe-3.5 py-3 text-sm text-ink shadow-sm outline-none focus:border-accent" />
              </div>

              {selected ? (
                /* ---- verse-range picker for the chosen surah ---- */
                <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-lg font-black text-ink">
                        {L(lang, `سورة ${selected.ar}`, `Surah ${selected.en}`)}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-dim">
                        {L(lang,
                          `${selected.type === "Meccan" ? "مكية" : "مدنية"} · ${nf.format(selected.ayahs)} آية · رقمها ${nf.format(selected.n)} في المصحف`,
                          `${selected.type} · ${selected.ayahs} verses · no. ${selected.n} in the mushaf`)}
                      </p>
                    </div>
                    <button type="button" onClick={() => { setSelected(null); setRangeError(null); }}
                      className="min-h-9 shrink-0 rounded-xl bg-surface2 px-3 text-xs font-bold text-dim">
                      {L(lang, "كل السور", "All surahs")}
                    </button>
                  </div>

                  {selected.ayahs > RANGE_MAX && (
                    <p className="mt-3 rounded-xl bg-accentsoft px-3 py-2.5 text-xs font-bold leading-relaxed text-accent">
                      {L(lang,
                        `دي سورة كبيرة (${nf.format(selected.ayahs)} آية) — اختر نطاق آيات للحفظ والتسميع (لحد ${nf.format(RANGE_MAX)} آية في المرة)، وكمّلها نطاق ورا نطاق.`,
                        `This is a long surah (${selected.ayahs} verses) — pick a verse range to memorise and recite (up to ${RANGE_MAX} verses at a time), then complete it range by range.`)}
                    </p>
                  )}

                  <div className="mt-3 flex items-end gap-2">
                    <div className="flex-1">
                      <label className="mb-1.5 block text-sm font-bold text-ink" htmlFor="quran-from">
                        {L(lang, "من آية", "From verse")}
                      </label>
                      <input id="quran-from" {...FIELDS.getQuranSurah.fromAyah} inputMode="numeric"
                        value={rangeFrom} onChange={(e) => setRangeFrom(e.target.value)}
                        className="min-h-12 w-full rounded-2xl border border-line bg-bg px-3.5 py-3 text-center text-base font-bold text-ink outline-none focus:border-accent" />
                    </div>
                    <div className="flex-1">
                      <label className="mb-1.5 block text-sm font-bold text-ink" htmlFor="quran-to">
                        {L(lang, "إلى آية", "To verse")}
                      </label>
                      <input id="quran-to" {...FIELDS.getQuranSurah.toAyah} inputMode="numeric"
                        value={rangeTo} onChange={(e) => setRangeTo(e.target.value)}
                        className="min-h-12 w-full rounded-2xl border border-line bg-bg px-3.5 py-3 text-center text-base font-bold text-ink outline-none focus:border-accent" />
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {selected.ayahs <= RANGE_MAX && (
                      <button type="button" onClick={() => { setRangeFrom("1"); setRangeTo(String(selected.ayahs)); }}
                        className="min-h-9 rounded-full bg-surface2 px-3 text-xs font-bold text-ink">
                        {L(lang, "السورة كاملة", "The whole surah")}
                      </button>
                    )}
                    <button type="button" onClick={() => { setRangeFrom("1"); setRangeTo(String(Math.min(10, selected.ayahs))); }}
                      className="min-h-9 rounded-full bg-surface2 px-3 text-xs font-bold text-ink">
                      {L(lang, "أول ١٠ آيات", "First 10 verses")}
                    </button>
                    {selected.ayahs > 10 && (
                      <button type="button" onClick={() => { setRangeFrom(String(selected.ayahs - 9)); setRangeTo(String(selected.ayahs)); }}
                        className="min-h-9 rounded-full bg-surface2 px-3 text-xs font-bold text-ink">
                        {L(lang, "آخر ١٠ آيات", "Last 10 verses")}
                      </button>
                    )}
                  </div>

                  {rangeCount !== null && (
                    <p className="mt-3 text-sm font-bold text-dim" role="status">
                      {rangeCount === selected.ayahs && rangeFromNum === 1
                        ? L(lang, `النطاق: السورة كاملة — ${nf.format(rangeCount)} آية`,
                            `Range: the whole surah — ${rangeCount} verses`)
                        : L(lang, `النطاق: ${nf.format(rangeCount)} آية (من ${nf.format(rangeFromNum)} إلى ${nf.format(rangeToNum)})`,
                            `Range: ${rangeCount} verses (${rangeFromNum} to ${rangeToNum})`)}
                    </p>
                  )}
                  {rangeError && (
                    <p className="mt-3 rounded-xl px-3 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
                      {rangeError}
                    </p>
                  )}
                  <button type="button" onClick={() => void startQuran()} disabled={surahM.isPending}
                    className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-black text-white transition active:scale-[0.99] disabled:opacity-60">
                    {surahM.isPending
                      ? <><Loader2 className="h-5 w-5 animate-spin" /> {L(lang, "بنجيب الآيات…", "Fetching the verses…")}</>
                      : <><BookOpen className="h-5 w-5" /> {L(lang, "ادرس الآيات وابدأ", "Study the verses & start")}</>}
                  </button>
                </section>
              ) : (
                /* ---- the 114-surah list ---- */
                <div>
                  {filteredSurahs.length === 0 ? (
                    <p className="rounded-3xl border border-line bg-surface p-5 text-center text-sm font-bold text-dim">
                      {L(lang, "مفيش سورة بالاسم أو الرقم ده — جرّب كلمة تانية.", "No surah matches that name or number — try another word.")}
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {filteredSurahs.map((s) => (
                        <li key={s.n}>
                          <button type="button" onClick={() => pickSurah(s)}
                            className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 text-start shadow-sm transition active:scale-[0.99]">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft font-display text-sm font-black text-accent">
                              {nf.format(s.n)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-display text-base font-bold leading-snug text-ink">
                                {L(lang, `سورة ${s.ar}`, `Surah ${s.en}`)}
                              </span>
                              <span className="block truncate text-xs text-dim">
                                {lang === "ar" ? s.en : s.meaning}
                              </span>
                            </span>
                            <span className="shrink-0 text-end text-xs font-bold leading-relaxed text-dim">
                              <span className="block">{L(lang, `${nf.format(s.ayahs)} آية`, `${s.ayahs} verses`)}</span>
                              <span className="block">{s.type === "Meccan" ? L(lang, "مكية", "Meccan") : L(lang, "مدنية", "Medinan")}</span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-3 text-center text-xs leading-relaxed text-dim">
                    {L(lang, "النص القرآني كاملًا بالرسم العثماني المشكول — ١١٤ سورة، ٦٢٣٦ آية.",
                      "The complete Qur'an in the vocalised Uthmani script — 114 surahs, 6,236 verses.")}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <label className="mb-1.5 block text-sm font-bold text-ink" htmlFor="recite-custom-title">
                {L(lang, "اسم النص (اختياري)", "Text name (optional)")}
              </label>
              <input id="recite-custom-title" {...FIELDS.checkRecitation.title} value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder={L(lang, "مثال: درس النحو، قصيدة المدرسة…", "e.g. the grammar lesson, the school poem…")}
                className="min-h-12 w-full rounded-2xl border border-line bg-bg px-3.5 py-3 text-sm text-ink outline-none focus:border-accent" />
              <label className="mb-1.5 mt-4 block text-sm font-bold text-ink" htmlFor="recite-custom-text">
                {L(lang, "النص اللي حافظه وعايز تسمّعه", "The text you've memorised and want to recite")}
              </label>
              <textarea id="recite-custom-text" {...FIELDS.checkRecitation.target} rows={6} value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder={L(lang, "الصق النص هنا — فقرة درس، أبيات شعر، حديث، أي نص بتحفظه…", "Paste the text here — a lesson paragraph, poem lines, a hadith, any text you're memorising…")}
                className="w-full resize-none rounded-2xl border border-line bg-bg px-3.5 py-3 text-sm leading-relaxed text-ink outline-none focus:border-accent" />
              {customError && (
                <p className="mt-3 rounded-xl px-3 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
                  {customError}
                </p>
              )}
              <button type="button" onClick={startCustom}
                className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-black text-white transition active:scale-[0.99]">
                {L(lang, "ادرس النص وابدأ", "Study the text & start")}
              </button>
              <p className="mt-2.5 text-xs leading-relaxed text-dim">
                {L(lang, "النص الخاص بيك بيتحفظ هنا في الشاشة دي بس أثناء التسميع — مش بيتبعت لأي مكان إلا ملخص نتيجتك لما تطلب ملاحظة المدرّب.",
                  "Your own text stays on this screen during the recitation — nothing is sent anywhere except your result summary when you ask for the coach's note.")}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ---------- study the text ---------- */}
      {phase === "study" && chosen && (
        <div>
          <p className="mb-2 font-display text-xl font-black text-ink">{chosen.title}</p>
          <section className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
            {chosen.verses ? (
              /* Each verse stands on its own line like in the printed
                 mushaf, closed by the round end-of-verse marker
                 carrying its number — verses never run into each
                 other. */
              <div className="flex flex-col" dir="rtl">
                {chosen.verses.map((v, i) => (
                  <p key={v.n}
                    className={`flex items-start gap-2 py-3 ${i > 0 ? "border-t border-line" : "pt-1"} ${i === chosen.verses!.length - 1 ? "pb-1" : ""}`}>
                    <span className="flex-1 text-lg font-bold leading-loose text-ink">{v.text}</span>
                    <span aria-label={L(lang, `نهاية الآية ${nf.format(v.n)}`, `End of verse ${v.n}`)}
                      className="mt-1.5 flex h-9 w-9 shrink-0 select-none items-center justify-center rounded-full border-2 border-accent bg-accentsoft font-display text-[13px] font-black text-accent"
                      style={{ boxShadow: "inset 0 0 0 2px var(--surface)" }}>
                      {nf.format(v.n)}
                    </span>
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-lg font-bold leading-loose text-ink" dir={textLangOf(chosen.text) === "en-US" ? "ltr" : "rtl"}>
                {chosen.text}
              </p>
            )}
          </section>
          <p className="mt-3 text-sm leading-relaxed text-dim">
            {L(lang, "اقرأ النص كويس واحفظه، ولما تبقى جاهز اضغط «ابدأ التسميع» — النص هيتخفي وسمّع من ذاكرتك.",
              "Read the text well and memorise it; when you're ready tap “Start reciting” — the text will hide and you recite from memory.")}
          </p>
          {chosen.quran !== null && (
            <>
              <button type="button" onClick={() => (speaking ? stopAudio() : void playChosen())}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
                {speaking ? <Square className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                {speaking ? L(lang, "إيقاف الصوت", "Stop the voice") : L(lang, "اسمع التلاوة الصحيحة بصوت المنصة", "Hear the correct recitation in the platform voice")}
              </button>
              {audioFailed && (
                <p className="mt-2 text-xs font-bold" style={{ color: "var(--bad)" }} role="alert">
                  {L(lang, "الصوت ما اشتغلش — اقرأ النص بعينك وسمّع عادي.", "The voice didn't play — read the text with your eyes and recite as usual.")}
                </p>
              )}
            </>
          )}
          <button type="button" onClick={beginRecite}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-black text-white transition active:scale-[0.99]">
            <Mic className="h-5 w-5" /> {L(lang, "ابدأ التسميع من الذاكرة", "Start reciting from memory")}
          </button>
          <button type="button" onClick={backToChoose}
            className="mt-2.5 flex min-h-11 w-full items-center justify-center rounded-2xl px-4 text-sm font-bold text-dim">
            {L(lang, "اختر نصًا آخر", "Choose another text")}
          </button>
        </div>
      )}

      {/* ---------- recite (the platform follows the words) ---------- */}
      {phase === "recite" && chosen && (
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm font-black text-accent">{chosen.title}</p>
            <p className="text-xs font-bold text-dim" role="status">
              {L(lang, `سمّعت ${nf.format(correctCount + wrongCount)} من ${nf.format(targetWords.length)} كلمة`,
                `You've recited ${correctCount + wrongCount} of ${targetWords.length} words`)}
            </p>
          </div>
          <div className="mb-4 h-2 overflow-hidden rounded-full bg-surface2" role="progressbar"
            aria-valuenow={correctCount + wrongCount} aria-valuemin={0} aria-valuemax={targetWords.length}
            aria-label={L(lang, "تقدم التسميع", "Recitation progress")}>
            <div className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${targetWords.length ? ((correctCount + wrongCount) / targetWords.length) * 100 : 0}%` }} />
          </div>

          {/* live word tracker: slots fill in as the words are said */}
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
            <div className="flex flex-wrap items-start gap-1.5 leading-loose"
              dir={textLangOf(chosen.text) === "en-US" ? "ltr" : "rtl"}>
              {alignment.words.map((w, i) => wordChip(w, i, showText))}
            </div>
            <button type="button" onClick={() => setShowText((v) => !v)}
              className="mt-3 flex min-h-9 items-center gap-1.5 rounded-xl bg-surface2 px-3 text-xs font-bold text-dim">
              {showText ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {showText
                ? L(lang, "اخفي الكلمات اللي لسه جاية", "Hide the words still to come")
                : L(lang, "ورّيني الكلمات اللي لسه جاية", "Show me the words still to come")}
            </button>
          </section>

          <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
            <span className="flex items-center gap-1 rounded-full px-2.5 py-1" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
              <CheckCircle2 className="h-3.5 w-3.5" /> {L(lang, "صح", "Right")}
            </span>
            <span className="flex items-center gap-1 rounded-full px-2.5 py-1" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
              <XCircle className="h-3.5 w-3.5" /> {L(lang, "غلط — واللي اتقال تحتها", "Wrong — what was said is under it")}
            </span>
            <span className="flex items-center gap-1 rounded-full px-2.5 py-1" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
              <CircleAlert className="h-3.5 w-3.5" /> {L(lang, "عدّيتها / نسيتها", "Skipped / forgotten")}
            </span>
          </div>

          {inputMode === "voice" ? (
            <div className="mt-4">
              {!supported && (
                <p className="mb-3 rounded-xl px-3 py-2.5 text-sm font-bold leading-relaxed" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                  {L(lang, "المتصفح ده مش بيدعم الإدخال الصوتي — اكتب تسميعك من ذاكرتك بدل الكلام.",
                    "This browser doesn't support voice input — type your recitation from memory instead.")}
                </p>
              )}
              {supported && (
                <button type="button" onClick={toggleMic}
                  className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display text-base font-black text-white transition active:scale-[0.99]"
                  style={{ background: listening ? "var(--bad)" : "var(--accent)" }}>
                  {listening ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                  {listening
                    ? L(lang, "بسمعك… سمّع واضغط للإيقاف", "Listening… recite, then tap to stop")
                    : L(lang, "ابدأ التسميع بصوتك", "Start reciting aloud")}
                </button>
              )}
              {heard && (
                <div className="mt-3 rounded-2xl border border-line bg-bg px-3.5 py-3" aria-live="polite">
                  <p className="text-[11px] font-black text-dim">{L(lang, "اللي اتسمع منك", "What was heard from you")}</p>
                  <p className="mt-0.5 text-sm font-bold leading-relaxed text-ink">{heard}</p>
                </div>
              )}
              {supported && (
                <button type="button" onClick={() => { listenRef.current?.stop(); setListening(false); setInputMode("type"); }}
                  className="mt-2.5 flex min-h-10 w-full items-center justify-center rounded-xl px-3 text-sm font-bold text-dim">
                  {L(lang, "أو اكتب التسميع بدل الصوت", "Or type the recitation instead of speaking")}
                </button>
              )}
            </div>
          ) : (
            <div className="mt-4">
              <label className="sr-only" htmlFor="recite-typed">
                {L(lang, "اكتب تسميعك من ذاكرتك", "Type your recitation from memory")}
              </label>
              <textarea id="recite-typed" {...FIELDS.checkRecitation.heard} rows={5} value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={L(lang, "اكتب النص من ذاكرتك زي ما حفظته بالضبط…", "Write the text from memory exactly as you memorised it…")}
                className="w-full resize-none rounded-2xl border border-line bg-surface px-3.5 py-3 text-sm leading-relaxed text-ink outline-none focus:border-accent" />
              {supported && (
                <button type="button" onClick={() => setInputMode("voice")}
                  className="mt-1 flex min-h-10 w-full items-center justify-center rounded-xl px-3 text-sm font-bold text-dim">
                  {L(lang, "أو سمّع بصوتك", "Or recite with your voice")}
                </button>
              )}
            </div>
          )}

          <button type="button" onClick={finish}
            disabled={(inputMode === "voice" ? heard.trim().length < 1 : typed.trim().length < 1)}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-black text-white transition active:scale-[0.99] disabled:opacity-50">
            <Send className="h-5 w-5" /> {L(lang, "أنهيت — ورّيني النتيجة", "Done — show me the result")}
          </button>
        </div>
      )}

      {/* ---------- report ---------- */}
      {phase === "report" && chosen && (
        <div>
          <section className="pop-in rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
            <img src={robotImg} alt="" className="anim-bot-bounce mx-auto h-24 w-auto select-none" draggable={false} />
            <p className="mt-2 font-display text-xl font-black text-ink">
              {L(lang, `تسميع «${chosen.title}»`, `Recitation of “${chosen.title}”`)}
            </p>
            <p className="mt-1 font-display text-3xl font-black text-accent">{nf.format(score)}٪</p>
            <p className="text-sm text-dim">
              {L(lang, `من الكلمات صحيحة من أصل ${nf.format(targetWords.length)} كلمة`,
                `of the words were right, out of ${targetWords.length} words`)}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-xs font-bold">
              <span className="flex items-center gap-1 rounded-full px-2.5 py-1" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                <CheckCircle2 className="h-3.5 w-3.5" /> {L(lang, `صح: ${nf.format(correctCount)}`, `Right: ${correctCount}`)}
              </span>
              <span className="flex items-center gap-1 rounded-full px-2.5 py-1" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                <XCircle className="h-3.5 w-3.5" /> {L(lang, `غلط: ${nf.format(wrongCount)}`, `Wrong: ${wrongCount}`)}
              </span>
              <span className="flex items-center gap-1 rounded-full px-2.5 py-1" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                <CircleAlert className="h-3.5 w-3.5" /> {L(lang, `ناقص: ${nf.format(missedCount)}`, `Missed: ${missedCount}`)}
              </span>
              {alignment.extra > 0 && (
                <span className="rounded-full bg-surface2 px-2.5 py-1 text-dim">
                  {L(lang, `كلمات زيادة: ${nf.format(alignment.extra)}`, `Extra words: ${alignment.extra}`)}
                </span>
              )}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink">
              {score >= 95
                ? L(lang, "حفظ متقن — ما شاء الله! جرّب نصًا أطول المرة الجاية.", "Flawless memorisation — well done! Try a longer text next time.")
                : score >= 75
                  ? L(lang, "حفظ قوي! راجع المواضع الملوّنة تحت وسمّع تاني وهتتقنها.", "Strong memorisation! Review the marked spots below and recite again to perfect it.")
                  : score >= 45
                    ? L(lang, "بداية كويسة — ركّز على المقاطع اللي وقفت عندك وكررها، وبعدين سمّع تاني.", "A good start — focus on the passages that stopped you, repeat them, then recite again.")
                    : L(lang, "لا بأس — ارجع ادرس النص واسمعه، وسمّع مقطعًا مقطعًا لحد ما يثبت.", "That's okay — go back, study the text and listen to it, and recite it passage by passage until it sticks.")}
            </p>
          </section>

          {/* the coach note */}
          {finalHeard.length >= 1 && (
            <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
              <p className="mb-1.5 text-[11px] font-black text-accent">{L(lang, "ملاحظة مدرّب الحفظ", "Your memorisation coach says")}</p>
              {coachM.isPending && (
                <p className="flex items-center gap-1.5 text-sm font-bold text-dim" role="status">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {L(lang, "المدرّب بيراجع تسميعك…", "The coach is reviewing your recitation…")}
                </p>
              )}
              {coachM.isError && (
                <p className="text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">
                  {L(lang, "ملاحظة المدرّب ما وصلتش — نتيجتك وكلماتك الملوّنة تحت هي الأساس.", "The coach's note didn't arrive — your score and the marked words below are what matter.")}
                </p>
              )}
              {coachM.data && <p className="text-sm leading-loose text-ink">{coachM.data.feedback}</p>}
            </section>
          )}

          {/* the full text with every spot marked */}
          <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="mb-2.5 text-sm font-black text-ink">
              {L(lang, "النص ومواضع الغلط والنسيان", "The text, with the wrong and forgotten spots marked")}
            </p>
            <div className="flex flex-wrap items-start gap-1.5 leading-loose"
              dir={textLangOf(chosen.text) === "en-US" ? "ltr" : "rtl"}>
              {alignment.words.map((w, i) => wordChip(w, i, true))}
            </div>
            {finalHeard && (
              <div className="mt-3 rounded-2xl border border-line bg-bg px-3.5 py-3">
                <p className="text-[11px] font-black text-dim">{L(lang, "اللي اتسمع منك", "What was heard from you")}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-ink">{finalHeard}</p>
              </div>
            )}
          </section>

          <div className="mt-5 flex flex-col gap-2.5">
            {chosen.quran !== null && (
              <button type="button" onClick={() => (speaking ? stopAudio() : void playChosen())}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
                {speaking ? <Square className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                {speaking ? L(lang, "إيقاف الصوت", "Stop the voice") : L(lang, "اسمع التلاوة الصحيحة وقارن", "Hear the correct recitation & compare")}
              </button>
            )}
            <button type="button" onClick={beginRecite}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-black text-white transition active:scale-[0.99]">
              <RotateCcw className="h-5 w-5" /> {L(lang, "سمّع تاني", "Recite again")}
            </button>
            <button type="button" onClick={() => { stopAudio(); setPhase("study"); }}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
              <BookOpen className="h-5 w-5" /> {L(lang, "ارجع ادرس النص", "Back to studying the text")}
            </button>
            <button type="button" onClick={backToChoose}
              className="flex min-h-11 w-full items-center justify-center rounded-2xl px-4 text-sm font-bold text-dim">
              {L(lang, "اختر نصًا آخر", "Choose another text")}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
