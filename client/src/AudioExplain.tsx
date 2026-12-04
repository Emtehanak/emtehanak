// الشروحات الصوتية — short audio explanations per lesson topic.
//
// The script is composed on the server (getTopicScript) ONLY from the
// explanations of that topic's own questions in the platform bank — no
// invented lesson content.
//
// The voice is NOT the device speech synthesizer: on the students'
// phones the device Arabic voice is the robotic Google voice, which is
// exactly what the owner rejected ("الصوت لسه زي مساعد جوجل"). Instead
// each segment (one explained question) is voiced on the server by the
// platform's natural production voice (getSegmentAudio), cached as an
// MP3, and played here through an <audio> element — fact by fact, with
// the next segments prefetched while the current one plays, so
// listening flows without gaps.
//
// Reading along: the questions behind the facts are shown as organized
// cards (question → correct answer → full explanation) in script
// order; the card whose fact is being spoken is highlighted and
// scrolled into view, and any card can be tapped to start listening
// from that question.

import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
Check, ChevronDown, ChevronUp, Loader2, Pause, Play, Square, Volume2,
} from "lucide-react";
import { api } from "./api";
import { isStaticEdition } from "./edition";
import { SegmentSpeaker, speechLangOf } from "./voice";
import { t, type Lang } from "./i18n";

// GitHub Pages edition: there is no platform voice server, so the
// same segment facts are spoken by the browser's own speech
// synthesis (SegmentSpeaker), with the same card highlighting and
// follow-along scrolling. The hosted edition keeps the natural
// platform voice path below, unchanged.
const STATIC_VOICE = isStaticEdition();

// Only one explanation plays at a time across the whole page: starting
// one stops whichever other panel was speaking.
let activeStop: (() => void) | null = null;

export function AudioExplainButton({ bankId, topic, lang }: {
  bankId: string;
  topic: string;
  lang: Lang;
}) {
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [currentSeg, setCurrentSeg] = useState(-1);
  // Segment whose audio is being prepared before playback can start.
  const [loadingSeg, setLoadingSeg] = useState(-1);
  const [failed, setFailed] = useState(false);

  const sessionRef = useRef(0);
  const speakerRef = useRef<SegmentSpeaker | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playPosRef = useRef({ session: 0, index: -1 });
  const cardRefs = useRef(new Map<number, HTMLDivElement>());
  // Segment audio URLs, keyed by bank|topic|index so a topic switch
  // can never serve the previous topic's audio.
  const urlsRef = useRef(new Map<string, string>());
  const fetchingRef = useRef(new Map<string, Promise<string | null>>());

  const scriptQ = useQuery({
    queryKey: ["topicScript", bankId, topic],
    queryFn: () => api.getTopicScript({ bankId, topic }),
    enabled: open,
  });
  const segments = scriptQ.data?.segments ?? [];
  const script = scriptQ.data?.script ?? "";
  const segmentsRef = useRef(segments);
  segmentsRef.current = segments;
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");

  const stop = useCallback(() => {
    sessionRef.current += 1;
    audioRef.current?.pause();
    speakerRef.current?.stop();
    setPlaying(false);
    setPaused(false);
    setCurrentSeg(-1);
    setLoadingSeg(-1);
    if (activeStop === stop) activeStop = null;
  }, []);

  const ensureUrl = useCallback((index: number): Promise<string | null> => {
    const key = `${bankId}|${topic}|${index}`;
    const have = urlsRef.current.get(key);
    if (have) return Promise.resolve(have);
    const pending = fetchingRef.current.get(key);
    if (pending) return pending;
    const p = api.getSegmentAudio({ bankId, topic, index })
      .then((r) => {
        if (r.ok && r.url) {
          urlsRef.current.set(key, r.url);
          return r.url;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        fetchingRef.current.delete(key);
      });
    fetchingRef.current.set(key, p);
    return p;
  }, [bankId, topic]);

  const playFrom = useCallback(async (startIdx: number) => {
    if (segmentsRef.current.length === 0) return;
    if (activeStop && activeStop !== stop) activeStop();
    if (STATIC_VOICE) {
      // Browser-speech path (Pages edition): speak the segments' own
      // facts in order; the speaker reports each segment as it starts
      // so the cards highlight and scroll exactly like the MP3 path.
      const session = ++sessionRef.current;
      setFailed(false);
      setLoadingSeg(-1);
      if (!speakerRef.current) {
        speakerRef.current = new SegmentSpeaker((speaking) => {
          if (!speaking) {
            setPlaying(false);
            setPaused(false);
            setCurrentSeg(-1);
          }
        });
      }
      const texts = segmentsRef.current.map((s) => s.fact);
      const ok = speakerRef.current.speakSegments(
        texts,
        speechLangOf(texts[startIdx] ?? texts[0] ?? ""),
        startIdx,
        (idx) => {
          if (session === sessionRef.current) setCurrentSeg(idx);
        },
      );
      if (!ok) {
        setFailed(true);
        setPlaying(false);
        setPaused(false);
        setCurrentSeg(-1);
        return;
      }
      activeStop = stop;
      setPlaying(true);
      setPaused(false);
      setCurrentSeg(startIdx);
      return;
    }
    const session = ++sessionRef.current;
    setFailed(false);
    setLoadingSeg(startIdx);
    const url = await ensureUrl(startIdx);
    if (session !== sessionRef.current) return; // stopped meanwhile
    setLoadingSeg(-1);
    const el = audioRef.current;
    if (!el || !url) {
      setFailed(true);
      setPlaying(false);
      setPaused(false);
      setCurrentSeg(-1);
      return;
    }
    playPosRef.current = { session, index: startIdx };
    el.src = url;
    try {
      await el.play();
    } catch {
      if (session === sessionRef.current) {
        setFailed(true);
        setPlaying(false);
        setPaused(false);
        setCurrentSeg(-1);
      }
      return;
    }
    if (session !== sessionRef.current) return;
    activeStop = stop;
    setPlaying(true);
    setPaused(false);
    setCurrentSeg(startIdx);
    // Prefetch the next two segments so playback flows without gaps.
    void ensureUrl(startIdx + 1);
    void ensureUrl(startIdx + 2);
  }, [ensureUrl, stop]);

  const playFromRef = useRef(playFrom);
  playFromRef.current = playFrom;

  // The audio element lives for the component's whole life; its "ended"
  // event is what advances the narration to the next question's card.
  useEffect(() => {
    const el = new Audio();
    el.preload = "auto";
    audioRef.current = el;
    el.onended = () => {
      const { session, index } = playPosRef.current;
      if (session !== sessionRef.current) return;
      const next = index + 1;
      if (next >= segmentsRef.current.length) {
        sessionRef.current += 1;
        setPlaying(false);
        setPaused(false);
        setCurrentSeg(-1);
        if (activeStop === stop) activeStop = null;
      } else {
        void playFromRef.current(next);
      }
    };
    el.onerror = () => {
      if (playPosRef.current.session !== sessionRef.current) return;
      if (!el.src) return;
      sessionRef.current += 1;
      setFailed(true);
      setPlaying(false);
      setPaused(false);
      setCurrentSeg(-1);
      if (activeStop === stop) activeStop = null;
    };
    return () => {
      sessionRef.current += 1;
      el.pause();
      el.src = "";
      speakerRef.current?.stop();
      if (activeStop === stop) activeStop = null;
    };
  }, [stop]);

  // A new topic (or bank) means a new explanation: stop the old one.
  useEffect(() => {
    stop();
    setFailed(false);
  }, [bankId, topic, stop]);

  // Keep the currently-spoken question in view.
  useEffect(() => {
    if (currentSeg < 0) return;
    const el = cardRefs.current.get(currentSeg);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [currentSeg]);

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

  const preparing = loadingSeg >= 0 && !playing;

  return (
    <div className="w-full">
      <button type="button" onClick={() => { if (open) stop(); setOpen(!open); }}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-line bg-surface px-3.5 font-bold text-accent transition active:scale-[0.99]">
        <Volume2 className="h-4.5 w-4.5" />
        {t(lang, "audioListen")}
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>
      {open && (
        <div className="pop-in mt-2 rounded-2xl border border-line bg-surface p-3.5 shadow-sm">
          <p className="font-display text-sm font-bold text-ink">{t(lang, "audioTitle")}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-dim">{t(lang, "audioDesc")}</p>
          {scriptQ.isPending && <p className="py-3 text-center text-sm text-dim">{t(lang, "loadingQuestions")}</p>}
          {scriptQ.data && scriptQ.data.facts === 0 && (
            <p className="py-2 text-sm leading-relaxed text-dim">{t(lang, "audioEmpty")}</p>
          )}
          {scriptQ.data && scriptQ.data.facts > 0 && (
            <>
              <p className="mt-2 text-xs font-bold text-dim">
                {t(lang, "audioFacts", { n: scriptQ.data.facts })} · {t(lang, "audioMinutes", { n: scriptQ.data.minutes })}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-dim">{STATIC_VOICE ? t(lang, "aiBrowserVoiceNote") : t(lang, "audioNaturalNote")}</p>
              {failed && (
                <p className="mt-2 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }} role="alert">
                  {t(lang, "audioError")}
                </p>
              )}
              <div className="mt-2.5 flex gap-2">
                {!playing ? (
                  <button type="button" onClick={() => void playFrom(0)} disabled={preparing}
                    className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-3 font-bold text-white disabled:opacity-70">
                    {preparing
                      ? <><Loader2 className="h-4.5 w-4.5 animate-spin" /> {t(lang, "audioPreparing")}</>
                      : <><Play className="h-4.5 w-4.5" /> {t(lang, "audioPlay")}</>}
                  </button>
                ) : (
                  <>
                    <button type="button" onClick={togglePause}
                      className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-3 font-bold text-white">
                      <Pause className="h-4.5 w-4.5" /> {paused ? t(lang, "focusResume") : t(lang, "audioPause")}
                    </button>
                    <button type="button" onClick={stop} aria-label={t(lang, "audioStop")}
                      className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 font-bold text-ink">
                      <Square className="h-4.5 w-4.5" /> {t(lang, "audioStop")}
                    </button>
                  </>
                )}
              </div>
              {playing && currentSeg >= 0 && (
                <p className="mt-2 flex items-center gap-2 text-xs font-black text-accent" role="status">
                  <Volume2 className="h-4 w-4 animate-pulse" />
                  {t(lang, "audioNowExplaining", { a: nf.format(currentSeg + 1), b: nf.format(segments.length) })}
                </p>
              )}
              {preparing && (
                <p className="mt-2 flex items-center gap-2 text-xs font-black text-accent" role="status">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t(lang, "audioPreparing")}
                </p>
              )}

              {/* The explained questions, organized in listening order. */}
              <h3 className="mb-2 mt-4 font-display text-sm font-bold text-ink">{t(lang, "audioQuestionsTitle")}</h3>
              <div className="flex flex-col gap-2.5">
                {segments.map((seg, i) => {
                  const isCurrent = playing && i === currentSeg;
                  const isDone = playing && i < currentSeg;
                  const isLoading = loadingSeg === i;
                  return (
                    <div key={i}
                      ref={(el) => { if (el) cardRefs.current.set(i, el); else cardRefs.current.delete(i); }}
                      className="rounded-2xl border-2 p-3.5 transition"
                      style={isCurrent
                        ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                        : { borderColor: "var(--border)", background: "var(--surface)", opacity: isDone ? 0.65 : 1 }}>
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-sm font-black"
                          style={isCurrent
                            ? { background: "var(--accent)", color: "#fff" }
                            : { background: "var(--surface-2)", color: "var(--dim)" }}>
                          {isDone ? <Check className="h-4 w-4" /> : nf.format(i + 1)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-black uppercase tracking-wide text-accent">{t(lang, "audioQLabel")}</p>
                          <p className="font-display text-sm font-bold leading-relaxed text-ink">{seg.q}</p>
                          <p className="mt-2 flex items-start gap-1.5 text-sm leading-relaxed">
                            <span className="mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-black" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                              {t(lang, "audioALabel")}
                            </span>
                            <span className="font-bold text-ink">{seg.answer}</span>
                          </p>
                          <p className="mt-1.5 text-sm leading-loose text-ink">
                            <span className="me-1.5 rounded-md bg-surface2 px-1.5 py-0.5 text-[11px] font-black text-dim">{t(lang, "audioWhyLabel")}</span>
                            {seg.why}
                          </p>
                        </div>
                        {!playing && (
                          <button type="button" onClick={() => void playFrom(i)} disabled={isLoading}
                            aria-label={`${t(lang, "audioPlay")} — ${t(lang, "audioQLabel")} ${nf.format(i + 1)}`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-white transition active:scale-95 disabled:opacity-70">
                            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {segments.length === 0 && script && (
                <p className="mt-1 rounded-xl bg-surface2 px-3.5 py-3 text-sm leading-loose text-ink">{script}</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
