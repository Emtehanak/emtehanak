// قراءة الأسئلة بصوت عالٍ — read the question aloud.
//
// A big, friendly button on the exam question card: tap it and the
// platform reads the current question and its choices aloud in its
// natural production voice (getQuestionAudio — the same server voice
// as the audio explanations and the assistant, NEVER the device
// synthesizer the owner rejected). Especially helpful for the little
// ones in the primary grades who read slowly: they can listen first,
// then pick their answer.
//
// The reading is identified by the sitting's own sampling coordinates
// (bank, seed, count, topic, question index) — the server re-derives
// the exact question and composes the spoken text itself, and it
// speaks the question and the choices only: never the correct answer,
// never the explanation.
//
// Playback mirrors the platform's other voices: the spoken text comes
// in chunks (first one short, so listening starts within seconds), the
// next chunks are prefetched while the current one plays, and only
// one reading plays at a time across the page. Moving to another
// question stops the reading at once.

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Pause, Play, Square, Volume2 } from "lucide-react";
import { api } from "./api";
import { isStaticEdition } from "./edition";
import { SegmentSpeaker, speechLangOf } from "./voice";
import { t, type Lang } from "./i18n";

// GitHub Pages edition: no platform voice server — the question is
// re-derived locally from the sitting's own sampling coordinates
// (the static startExam samples the shipped bank with the same
// logic), composed into the same spoken form the server composes
// (question + choices only — never the answer), and spoken by the
// browser's own voice.
const STATIC_VOICE = isStaticEdition();
const LETTERS_AR = ["ألف", "باء", "جيم", "دال", "هاء", "واو"];
const LETTERS_EN = ["A", "B", "C", "D", "E", "F"];

// Only one question reading plays at a time across the whole page:
// starting one stops whichever other was speaking.
let activeStop: (() => void) | null = null;

export function ReadQuestionButton({ token, bankId, seed, count, topic, index, lang }: {
  token: string;
  bankId: string;
  seed: number;
  count: number;
  topic: string | null;
  index: number;
  lang: Lang;
}) {
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [failed, setFailed] = useState(false);

  const sessionRef = useRef(0);
  const speakerRef = useRef<SegmentSpeaker | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Chunk audio results, keyed by part, for THIS question only (the
  // cache is dropped whenever the question coordinates change).
  const partsRef = useRef(new Map<number, Promise<{ ok: boolean; url: string | null; total: number }>>());
  const coordsRef = useRef("");
  const coords = `${bankId}|${seed}|${count}|${topic ?? ""}|${index}`;
  if (coordsRef.current !== coords) {
    coordsRef.current = coords;
    partsRef.current = new Map();
  }

  const stop = useCallback(() => {
    sessionRef.current += 1;
    audioRef.current?.pause();
    speakerRef.current?.stop();
    setPlaying(false);
    setPaused(false);
    setPreparing(false);
    if (activeStop === stop) activeStop = null;
  }, []);

  const fetchPart = useCallback((part: number) => {
    const have = partsRef.current.get(part);
    if (have) return have;
    const p = api.getQuestionAudio({
      token, bankId, seed, count, index, part,
      topic: topic ?? undefined,
    }).catch(() => ({ ok: false, url: null, total: 0 }));
    partsRef.current.set(part, p);
    return p;
  }, [token, bankId, seed, count, topic, index]);

  const playFrom = useCallback(async (startPart: number) => {
    if (activeStop && activeStop !== stop) activeStop();
    if (STATIC_VOICE) {
      const session = ++sessionRef.current;
      setFailed(false);
      setPreparing(true);
      try {
        const exam = await api.startExam({ token, bankId, count, seed, topic: topic ?? undefined });
        if (session !== sessionRef.current) return;
        const q = exam.questions[index];
        if (!q) throw new Error("question_not_found");
        const speechLang = speechLangOf([q.q, ...q.options].join(" "));
        const letters = speechLang === "ar" ? LETTERS_AR : LETTERS_EN;
        const clean = (s: string) => s.replace(/\s+/g, " ").trim();
        const choices = q.options.map(
          (o, i) => `${speechLang === "ar" ? "الاختيار" : "Choice"} ${letters[i] ?? i + 1}: ${clean(o)}`,
        );
        const text = speechLang === "ar"
          ? `السؤال: ${clean(q.q)}. الاختيارات: ${choices.join(". ")}.`
          : `The question: ${clean(q.q)}. The choices: ${choices.join(". ")}.`;
        if (!speakerRef.current) {
          speakerRef.current = new SegmentSpeaker((speaking) => {
            if (!speaking) {
              setPlaying(false);
              setPaused(false);
              setPreparing(false);
            }
          });
        }
        const ok = speakerRef.current.speakSegments([text], speechLang, 0, () => undefined);
        if (session !== sessionRef.current) return;
        if (!ok) {
          setFailed(true);
          setPreparing(false);
          return;
        }
        activeStop = stop;
        setPreparing(false);
        setPlaying(true);
        setPaused(false);
      } catch {
        if (session === sessionRef.current) {
          setFailed(true);
          setPreparing(false);
          setPlaying(false);
        }
      }
      return;
    }
    const session = ++sessionRef.current;
    setFailed(false);
    setPreparing(true);
    let part = startPart;
    let total = Number.POSITIVE_INFINITY;
    while (session === sessionRef.current && part < total) {
      const res = await fetchPart(part);
      if (session !== sessionRef.current) return;
      total = res.total;
      const el = audioRef.current;
      if (!res.ok || !res.url || !el) {
        setFailed(true);
        setPlaying(false);
        setPaused(false);
        setPreparing(false);
        return;
      }
      // Prefetch the next two chunks while this one plays.
      if (part + 1 < total) void fetchPart(part + 1);
      if (part + 2 < total) void fetchPart(part + 2);
      el.src = res.url;
      const done = new Promise<void>((resolve) => {
        el.onended = () => resolve();
        el.onerror = () => resolve();
      });
      try {
        await el.play();
      } catch {
        if (session === sessionRef.current) {
          setFailed(true);
          setPlaying(false);
          setPaused(false);
          setPreparing(false);
        }
        return;
      }
      if (session !== sessionRef.current) return;
      activeStop = stop;
      setPreparing(false);
      setPlaying(true);
      setPaused(false);
      await done;
      if (session !== sessionRef.current) return;
      part += 1;
    }
    if (session === sessionRef.current) {
      sessionRef.current += 1;
      setPlaying(false);
      setPaused(false);
      setPreparing(false);
      if (activeStop === stop) activeStop = null;
    }
  }, [fetchPart, stop]);

  // The audio element lives for the component's whole life.
  useEffect(() => {
    const el = new Audio();
    el.preload = "auto";
    audioRef.current = el;
    return () => {
      sessionRef.current += 1;
      el.pause();
      el.src = "";
      if (activeStop === stop) activeStop = null;
    };
  }, [stop]);

  // A new question means a new reading: stop the old one at once.
  useEffect(() => {
    stop();
    setFailed(false);
  }, [coords, stop]);

  const togglePause = () => {
    if (!playing) return;
    if (STATIC_VOICE) {
      if (paused) {
        speakerRef.current?.resume();
        setPaused(false);
      } else {
        speakerRef.current?.pause();
        setPaused(true);
      }
      return;
    }
    const el = audioRef.current;
    if (!el) return;
    if (paused) {
      void el.play().catch(() => undefined);
      setPaused(false);
    } else {
      el.pause();
      setPaused(true);
    }
  };

  return (
    <div className="w-full">
      {!playing && !preparing ? (
        <button type="button" onClick={() => void playFrom(0)}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 px-4 font-display text-base font-bold transition active:scale-[0.99]"
          style={{ borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }}>
          <Volume2 className="h-5 w-5" />
          {t(lang, "readQuestion")}
        </button>
      ) : (
        <div className="flex gap-2">
          <button type="button" onClick={togglePause} disabled={preparing}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white disabled:opacity-70">
            {preparing
              ? <><Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "audioPreparing")}</>
              : paused
                ? <><Play className="h-5 w-5" /> {t(lang, "focusResume")}</>
                : <><Pause className="h-5 w-5" /> {t(lang, "audioPause")}</>}
          </button>
          <button type="button" onClick={stop} aria-label={t(lang, "audioStop")}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
            <Square className="h-5 w-5" /> {t(lang, "audioStop")}
          </button>
        </div>
      )}
      {playing && !paused && (
        <p className="mt-2 flex items-center gap-2 text-xs font-black text-accent" role="status">
          <Volume2 className="h-4 w-4 animate-pulse" />
          {t(lang, "readNowPlaying")}
        </p>
      )}
      {failed && (
        <p className="mt-2 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }} role="alert">
          {t(lang, "readError")}
        </p>
      )}
    </div>
  );
}
