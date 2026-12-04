// تدريب نطق الإنجليزية — English pronunciation training with the robot.
//
// The student picks a practice sentence, hears the robot pronounce it
// correctly (the platform's natural voice — getSpeechAudio names only
// the sentence index), then reads it aloud: the browser's speech
// recognizer transcribes what it heard, the words are compared with
// the target one by one (right words light up, missed words are
// marked), a score is shown, and the assistant's coach note
// (checkPronunciation) says exactly what to fix. Sentences mirror
// PRONUNCIATION_SENTENCES in server/src/actions.ts — keep in sync.

import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Mic, RefreshCw, Square, Volume2 } from "lucide-react";
import { api } from "./api";
import { isStaticEdition } from "./edition";
import { playClip, speakTextOnce, speechRecognitionSupported, startListening, type ListenHandle } from "./voice";
import type { Lang } from "./i18n";

// GitHub Pages edition: the model voice is the browser's own speech
// synthesis speaking the (locally known) practice sentence.
const STATIC_VOICE = isStaticEdition();

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

export const PRACTICE_SENTENCES = [
  "The library is next to my school.",
  "I read a new book every week.",
  "The teacher asked a difficult question.",
  "We should drink water and eat healthy food.",
  "The Count of Monte Cristo is an exciting story.",
  "She speaks English very well.",
  "Tomorrow we will visit the museum.",
  "Knowledge is more valuable than gold.",
  "He practiced football after school.",
  "The weather is beautiful in spring.",
  "Please open your book to page thirty.",
  "Hard work always leads to success.",
];

function wordsOf(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9'\s]/g, " ").split(/\s+/).filter(Boolean);
}

interface WordMark { word: string; ok: boolean }

function markWords(target: string, heard: string): { marks: WordMark[]; matched: number; total: number } {
  const targetWords = wordsOf(target);
  const heardWords = wordsOf(heard);
  const pool = new Map<string, number>();
  for (const w of heardWords) pool.set(w, (pool.get(w) ?? 0) + 1);
  let matched = 0;
  const marks = targetWords.map((word) => {
    const left = pool.get(word) ?? 0;
    if (left > 0) {
      pool.set(word, left - 1);
      matched += 1;
      return { word, ok: true };
    }
    return { word, ok: false };
  });
  return { marks, matched, total: targetWords.length };
}

export function PronunciationPanel({ lang, token }: { lang: Lang; token: string }) {
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
  const [index, setIndex] = useState(0);
  const [heard, setHeard] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [modelBusy, setModelBusy] = useState(false);
  const [modelFailed, setModelFailed] = useState(false);
  const listenRef = useRef<ListenHandle | null>(null);
  const supported = speechRecognitionSupported();
  const target = PRACTICE_SENTENCES[index]!;

  const feedbackM = useMutation({
    mutationFn: async (args: { target: string; heard: string }) =>
      await api.checkPronunciation({ token, lang, target: args.target, heard: args.heard }),
  });

  const playModel = async () => {
    setModelFailed(false);
    if (STATIC_VOICE) {
      if (!speakTextOnce(target, "en")) setModelFailed(true);
      return;
    }
    setModelBusy(true);
    try {
      const res = await api.getSpeechAudio({ token, index });
      if (res.ok && res.url) playClip(res.url);
      else setModelFailed(true);
    } catch {
      setModelFailed(true);
    } finally {
      setModelBusy(false);
    }
  };

  const toggleMic = () => {
    if (listening) {
      listenRef.current?.stop();
      return;
    }
    setHeard(null);
    feedbackM.reset();
    const handle = startListening({
      lang: "en-US",
      onText: (text) => setHeard(text),
      onEnd: () => {
        setListening(false);
        listenRef.current = null;
        setHeard((current) => {
          if (current && current.trim().length >= 2) {
            feedbackM.mutate({ target, heard: current.trim() });
          }
          return current;
        });
      },
    });
    if (handle) {
      listenRef.current = handle;
      setListening(true);
    }
  };

  const nextSentence = () => {
    listenRef.current?.stop();
    setListening(false);
    setHeard(null);
    feedbackM.reset();
    setIndex((i) => (i + 1) % PRACTICE_SENTENCES.length);
  };

  const result = heard && !listening ? markWords(target, heard) : null;
  const scorePct = result && result.total > 0 ? Math.round((result.matched / result.total) * 100) : 0;

  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="font-display text-sm font-black text-ink">
          {L(lang, "تدريب نطق الإنجليزية", "English pronunciation training")}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-dim">
          {L(lang, "اسمع الروبوت بينطق الجملة صح، وبعدين اقرأها بصوتك — هقولك نطقت إيه صح وإيه محتاج يتصلح.",
            "Hear the robot say the sentence correctly, then read it aloud — I'll tell you what you nailed and what to fix.")}
        </p>
      </div>

      <div className="rounded-2xl border border-line bg-surface px-3.5 py-3">
        <p className="text-[11px] font-black text-accent">
          {L(lang, `الجملة ${nf.format(index + 1)} من ${nf.format(PRACTICE_SENTENCES.length)}`, `Sentence ${index + 1} of ${PRACTICE_SENTENCES.length}`)}
        </p>
        <p dir="ltr" className="mt-1 text-start font-display text-lg font-bold leading-relaxed text-ink">
          {result
            ? result.marks.map((m, i) => (
                <span key={i} style={{ color: m.ok ? "var(--good)" : "var(--bad)", textDecoration: m.ok ? undefined : "underline dotted" }}>
                  {m.word}{" "}
                </span>
              ))
            : target}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button type="button" onClick={() => void playModel()} disabled={modelBusy}
            className="flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-3 text-sm font-bold text-white disabled:opacity-60">
            {modelBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Volume2 className="h-4 w-4" />}
            {L(lang, "اسمع النطق الصحيح", "Hear it said right")}
          </button>
          <button type="button" onClick={nextSentence}
            className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-bg px-3 text-sm font-bold text-ink">
            <RefreshCw className="h-4 w-4" /> {L(lang, "جملة تانية", "Another sentence")}
          </button>
        </div>
        {modelFailed && (
          <p className="mt-2 text-xs font-bold" style={{ color: "var(--bad)" }} role="alert">
            {L(lang, "الصوت ما اشتغلش — حاول تاني.", "The voice didn't play — try again.")}
          </p>
        )}
      </div>

      {!supported ? (
        <p className="rounded-xl px-3 py-2.5 text-sm font-bold leading-relaxed" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
          {L(lang, "المتصفح ده مش بيدعم الإدخال الصوتي، فمش هقدر أسمع قراءتك هنا — جرّب متصفح كروم على موبايلك.",
            "This browser doesn't support voice input, so I can't hear your reading here — try Chrome on your phone.")}
        </p>
      ) : (
        <>
          <button type="button" onClick={toggleMic}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 font-display text-base font-black text-white transition active:scale-[0.99]"
            style={{ background: listening ? "var(--bad)" : "var(--accent)" }}>
            {listening ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            {listening
              ? L(lang, "بسمعك… اقرأ الجملة واضغط للإيقاف", "Listening… read the sentence, tap to stop")
              : L(lang, "اقرأ الجملة بصوتك", "Read the sentence aloud")}
          </button>
          {heard && (
            <div className="rounded-2xl border border-line bg-bg px-3.5 py-3" aria-live="polite">
              <p className="text-[11px] font-black text-dim">{L(lang, "سمعتك بتقول", "I heard you say")}</p>
              <p dir="ltr" className="mt-0.5 text-start text-sm font-bold leading-relaxed text-ink">{heard}</p>
              {result && (
                <p className="mt-2 flex items-center gap-2 text-sm font-black" role="status"
                  style={{ color: scorePct >= 80 ? "var(--good)" : scorePct >= 50 ? "var(--gold)" : "var(--bad)" }}>
                  {L(lang, `نتيجتك: ${nf.format(scorePct)}٪ — ${nf.format(result.matched)} كلمة صح من ${nf.format(result.total)}`,
                    `Your score: ${scorePct}% — ${result.matched} of ${result.total} words right`)}
                </p>
              )}
              {feedbackM.isPending && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-dim" role="status">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> {L(lang, "الروبوت بيراجع نطقك…", "The robot is reviewing your pronunciation…")}
                </p>
              )}
              {feedbackM.data && (
                <p className="mt-1.5 text-sm leading-loose text-ink">{feedbackM.data.feedback}</p>
              )}
              {feedbackM.isError && (
                <p className="mt-1.5 text-xs font-bold" style={{ color: "var(--bad)" }}>
                  {L(lang, "مراجعة النطق ما وصلتش — درجات الكلمات فوق هي الأساس.", "The coaching note didn't arrive — the word marks above are your guide.")}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
