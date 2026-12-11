// ورشة إنتاج بودكاست — the podcast production workshop.
// (Life-skills queue #4 of 7, 2026-12-11; built and tested
// individually, held for the batch publish with the rest.)
//
// A full mini studio on the phone: plan an episode (show name,
// title, category, target length and a segment rundown whose
// minutes are checked against the target), write the script with
// live word count, speaking-time estimate (130 words/minute),
// hook checks and a scrolling teleprompter, then record with the
// real microphone through MediaRecorder — with a live level meter,
// pause/resume, and synthesized intro jingles + sound effects
// (WebAudio, no audio files) mixed INTO the recording through a
// MediaStreamDestination so the intro lands in the episode itself.
// If the microphone is unavailable or permission is refused, the
// station degrades gracefully: a clear explanation, a practice
// timer, and an upload-your-own-audio path so an episode can
// still be saved. Saved episodes (metadata in localStorage, the
// audio blobs themselves in IndexedDB) form a library on this
// device: play, download, mark published, delete. Six learn
// cards, six challenges and an 8-question final quiz paying real
// account points through recordChallengeResult (kind "podcast",
// 2 points per correct answer); finishing all six challenges
// earns the «صانع البودكاست» (Podcast Creator) badge. Nothing is
// uploaded anywhere: recordings never leave the device unless the
// student downloads them.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Award, BookOpen, Check, ChevronLeft, ChevronRight, Clock, Dices,
Download, FileText, GraduationCap, Headphones, Library, Mic,
MicOff, Moon, Music, Pause, Play, Podcast, Radio, RotateCcw,
ShieldCheck, Sparkles, Square, Sun, Target, Trash2, Trophy,
Upload, Volume2, WandSparkles, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = Math.round(n).toLocaleString("en-US");
  return lang === "ar" ? arDigits(s) : s;
};
const fmtClock = (lang: Lang, sec: number) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const str = `${m}:${String(s).padStart(2, "0")}`;
  return lang === "ar" ? arDigits(str) : str;
};
/** Speaking pace used everywhere: ~130 words per minute. */
const WPM = 130;
const wordCount = (text: string) =>
  text.trim() ? text.trim().split(/\s+/).length : 0;

// ------------------------------------------------------------------
// Episode library storage: metadata in localStorage, audio in
// IndexedDB (recordings are far too big for localStorage).
// ------------------------------------------------------------------
interface Episode {
  id: string;
  title: string;
  show: string;
  category: string;
  durationSec: number;
  createdAt: string; // ISO date
  scriptWords: number;
  published: boolean;
  hasAudio: boolean;
  mime: string;
}
interface Segment {
  id: string; on: boolean; mins: number;
}
interface Draft {
  show: string;
  title: string;
  category: string;
  targetMins: number;
  segments: Segment[];
  script: string;
}
interface PodcastStore {
  planned: boolean;
  scriptWordsBest: number;
  recorded: boolean;
  introPlayed: boolean;
  sfxUsed: string[];
  cardsRead: number[];
  quizBest: number;
  episodes: Episode[];
  draft: Draft;
}
const SEGMENT_DEFS: { id: string; ar: string; en: string; defMins: number }[] = [
  { id: "hook", ar: "الافتتاحية والتشويق", en: "Hook & intro", defMins: 1 },
  { id: "main", ar: "الموضوع الرئيسي", en: "Main topic", defMins: 4 },
  { id: "interview", ar: "سؤال أو ضيف", en: "Question or guest", defMins: 2 },
  { id: "funfact", ar: "معلومة سريعة مدهشة", en: "Surprising quick fact", defMins: 1 },
  { id: "outro", ar: "الخاتمة والدعوة للحلقة الجاية", en: "Outro & next-episode teaser", defMins: 1 },
];
const freshDraft = (): Draft => ({
  show: "", title: "", category: "science", targetMins: 8,
  segments: SEGMENT_DEFS.map((s) => ({ id: s.id, on: s.id !== "interview", mins: s.defMins })),
  script: "",
});
const STORE_KEY = "emtehanak-podcast-v1";
const EMPTY_STORE: PodcastStore = {
  planned: false, scriptWordsBest: 0, recorded: false,
  introPlayed: false, sfxUsed: [], cardsRead: [], quizBest: 0,
  episodes: [], draft: freshDraft(),
};
function loadStore(): PodcastStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE, draft: freshDraft() };
    const p = JSON.parse(raw) as Partial<PodcastStore>;
    const base = freshDraft();
    const d = p.draft;
    return {
      planned: p.planned === true,
      scriptWordsBest: typeof p.scriptWordsBest === "number" ? p.scriptWordsBest : 0,
      recorded: p.recorded === true,
      introPlayed: p.introPlayed === true,
      sfxUsed: Array.isArray(p.sfxUsed)
        ? p.sfxUsed.filter((x): x is string => typeof x === "string") : [],
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof p.quizBest === "number" && Number.isFinite(p.quizBest)
        ? p.quizBest : 0,
      episodes: Array.isArray(p.episodes) ? p.episodes : [],
      draft: d ? {
        show: typeof d.show === "string" ? d.show : base.show,
        title: typeof d.title === "string" ? d.title : base.title,
        category: typeof d.category === "string" ? d.category : base.category,
        targetMins: typeof d.targetMins === "number" ? d.targetMins : base.targetMins,
        segments: Array.isArray(d.segments) && d.segments.length === SEGMENT_DEFS.length
          ? d.segments : base.segments,
        script: typeof d.script === "string" ? d.script : "",
      } : base,
    };
  } catch {
    return { ...EMPTY_STORE, draft: freshDraft() };
  }
}
function saveStore(s: PodcastStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode / quota: the session still works in memory */
  }
}

// Tiny IndexedDB wrapper for the audio blobs.
const IDB_NAME = "emtehanak-podcast";
function idbOpen(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("audio")) {
        req.result.createObjectStore("audio");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("idb"));
  });
}
async function idbPut(key: string, blob: Blob): Promise<boolean> {
  try {
    const db = await idbOpen();
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction("audio", "readwrite");
      tx.objectStore("audio").put(blob, key);
      tx.oncomplete = () => { db.close(); resolve(true); };
      tx.onerror = () => { db.close(); resolve(false); };
    });
  } catch {
    return false;
  }
}
async function idbGet(key: string): Promise<Blob | null> {
  try {
    const db = await idbOpen();
    return await new Promise<Blob | null>((resolve) => {
      const req = db.transaction("audio", "readonly").objectStore("audio").get(key);
      req.onsuccess = () => {
        db.close();
        resolve(req.result instanceof Blob ? req.result : null);
      };
      req.onerror = () => { db.close(); resolve(null); };
    });
  } catch {
    return null;
  }
}
async function idbDelete(key: string): Promise<void> {
  try {
    const db = await idbOpen();
    await new Promise<void>((resolve) => {
      const tx = db.transaction("audio", "readwrite");
      tx.objectStore("audio").delete(key);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); resolve(); };
    });
  } catch {
    /* nothing to clean */
  }
}

// ------------------------------------------------------------------
// Categories, episode ideas, challenges.
// ------------------------------------------------------------------
const CATEGORIES: { id: string; ar: string; en: string }[] = [
  { id: "science", ar: "علوم وفضاء", en: "Science & space" },
  { id: "history", ar: "تاريخ وحضارة", en: "History & civilisation" },
  { id: "sports", ar: "رياضة", en: "Sports" },
  { id: "stories", ar: "قصص وحكايات", en: "Stories" },
  { id: "school", ar: "حياة المدرسة", en: "School life" },
  { id: "tech", ar: "تقنية وألعاب", en: "Tech & games" },
];
const catName = (lang: Lang, id: string) => {
  const c = CATEGORIES.find((x) => x.id === id);
  return c ? L(lang, c.ar, c.en) : id;
};
const IDEAS: { ar: string; en: string; cat: string }[] = [
  { ar: "ليه السماء زرقا؟ رحلة قصيرة في الضوء", en: "Why is the sky blue? A short trip through light", cat: "science" },
  { ar: "سر بناء الهرم الأكبر في ٥ دقايق", en: "The secret of building the Great Pyramid in 5 minutes", cat: "history" },
  { ar: "إزاي الأبطال بيستعدوا قبل الماتش؟", en: "How do champions prepare before a match?", cat: "sports" },
  { ar: "حكاية جحا والحمار: مين كان صح؟", en: "The tale of Joha and the donkey: who was right?", cat: "stories" },
  { ar: "أذكى طريقة تذاكر بيها قبل الامتحان", en: "The smartest way to revise before an exam", cat: "school" },
  { ar: "الذكاء الاصطناعي هيغيّر شغلنا إزاي؟", en: "How will AI change our jobs?", cat: "tech" },
  { ar: "إيه اللي بيحصل جوه البركان؟", en: "What happens inside a volcano?", cat: "science" },
  { ar: "حتشبسوت: الملكة اللي لبست لحية مستعارة", en: "Hatshepsut: the queen who wore a false beard", cat: "history" },
  { ar: "ليه بنحتاج ننام ٨ ساعات؟", en: "Why do we need 8 hours of sleep?", cat: "science" },
  { ar: "مقابلة مع بطل المدرسة في الشطرنج", en: "An interview with the school chess champion", cat: "school" },
  { ar: "إزاي بتتعمل لعبة فيديو من الصفر؟", en: "How is a video game made from scratch?", cat: "tech" },
  { ar: "أسطورة العنقاء: طائر بيولد من الرماد", en: "The phoenix legend: a bird reborn from ashes", cat: "stories" },
];

interface ChallengeDef {
  id: string; ar: string; en: string;
  done: (s: PodcastStore) => boolean;
  progress: (s: PodcastStore) => string;
}
const CHALLENGES: ChallengeDef[] = [
  {
    id: "plan",
    ar: "خطّط حلقة: اسم برنامج وعنوان حلقة و٣ فقرات على الأقل",
    en: "Plan an episode: a show name, an episode title and at least 3 segments",
    done: (s) => s.planned,
    progress: (s) => (s.planned ? "1/1" : "0/1"),
  },
  {
    id: "script",
    ar: "اكتب سكربت ٨٠ كلمة على الأقل (حوالي ٤٠ ثانية كلام)",
    en: "Write a script of at least 80 words (about 40 seconds of speech)",
    done: (s) => s.scriptWordsBest >= 80,
    progress: (s) => `${Math.min(s.scriptWordsBest, 80)}/80`,
  },
  {
    id: "record",
    ar: "سجّل أو ارفع حلقة ٣٠ ثانية على الأقل واحفظها في مكتبتك",
    en: "Record or upload an episode of at least 30 seconds and save it to your library",
    done: (s) => s.recorded,
    progress: (s) => (s.recorded ? "1/1" : "0/1"),
  },
  {
    id: "effects",
    ar: "شغّل مقدمة موسيقية ومؤثرين صوتيين مختلفين على الأقل",
    en: "Play an intro jingle and at least two different sound effects",
    done: (s) => s.introPlayed && s.sfxUsed.length >= 2,
    progress: (s) => `${(s.introPlayed ? 1 : 0) + Math.min(s.sfxUsed.length, 2)}/3`,
  },
  {
    id: "learn",
    ar: "اقرأ بطاقات التعلّم الست كلها",
    en: "Read all six learn cards",
    done: (s) => s.cardsRead.length >= 6,
    progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
  },
  {
    id: "quiz",
    ar: "هات ٦ من ٨ أو أكثر في الاختبار الختامي",
    en: "Score 6 of 8 or more in the final quiz",
    done: (s) => s.quizBest >= 6,
    progress: (s) => `${Math.min(s.quizBest, 8)}/8`,
  },
];

// ------------------------------------------------------------------
// Synthesized sound: intro jingles + effects, no audio files.
// Everything routes through one master gain so it can also feed
// the recording mix while the microphone is live.
// ------------------------------------------------------------------
interface AudioRig {
  ctx: AudioContext;
  master: GainNode;
}
function makeRig(): AudioRig | null {
  try {
    const AC = window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    return { ctx, master };
  } catch {
    return null;
  }
}
function tone(rig: AudioRig, freq: number, at: number, dur: number,
  type: OscillatorType, vol: number, slideTo?: number) {
  const { ctx, master } = rig;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), at + dur);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  osc.connect(g).connect(master);
  osc.start(at);
  osc.stop(at + dur + 0.05);
}
function noiseBurst(rig: AudioRig, at: number, dur: number, vol: number,
  filterType: BiquadFilterType, fFrom: number, fTo: number) {
  const { ctx, master } = rig;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(fFrom, at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, fTo), at + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + Math.min(0.05, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(at);
}
const JINGLES: { id: string; ar: string; en: string; notes: [number, number][]; type: OscillatorType }[] = [
  { id: "news", ar: "أخبار", en: "News", type: "triangle",
    notes: [[523, 0], [659, 0.16], [784, 0.32], [1047, 0.48]] },
  { id: "chill", ar: "هادية", en: "Chill", type: "sine",
    notes: [[392, 0], [494, 0.3], [587, 0.6], [494, 0.95]] },
  { id: "energy", ar: "حماسية", en: "Energetic", type: "square",
    notes: [[440, 0], [440, 0.14], [554, 0.28], [659, 0.42], [880, 0.56]] },
  { id: "mystery", ar: "غموض", en: "Mystery", type: "sine",
    notes: [[330, 0], [311, 0.35], [294, 0.7], [440, 1.1]] },
];
function playJingle(rig: AudioRig, id: string) {
  const j = JINGLES.find((x) => x.id === id) ?? JINGLES[0]!;
  const t0 = rig.ctx.currentTime + 0.03;
  for (const [freq, off] of j.notes) {
    tone(rig, freq, t0 + off, 0.55, j.type, 0.16);
    tone(rig, freq / 2, t0 + off, 0.55, "sine", 0.07);
  }
}
const SFX: { id: string; ar: string; en: string }[] = [
  { id: "applause", ar: "تصفيق", en: "Applause" },
  { id: "bell", ar: "جرس", en: "Bell" },
  { id: "whoosh", ar: "هبة هواء", en: "Whoosh" },
  { id: "pop", ar: "فرقعة", en: "Pop" },
  { id: "drumroll", ar: "طبلة تشويق", en: "Drumroll" },
  { id: "cheer", ar: "هتاف فرحة", en: "Cheer" },
];
function playSfx(rig: AudioRig, id: string) {
  const t0 = rig.ctx.currentTime + 0.03;
  if (id === "applause") {
    for (let i = 0; i < 26; i++) {
      noiseBurst(rig, t0 + Math.random() * 1.1, 0.07, 0.1, "bandpass", 1400, 900);
    }
  } else if (id === "bell") {
    tone(rig, 1568, t0, 1.1, "sine", 0.18);
    tone(rig, 2093, t0, 0.8, "sine", 0.08);
    tone(rig, 1568, t0 + 0.35, 1.1, "sine", 0.14);
  } else if (id === "whoosh") {
    noiseBurst(rig, t0, 0.7, 0.22, "lowpass", 300, 3200);
    noiseBurst(rig, t0 + 0.25, 0.6, 0.16, "lowpass", 3200, 300);
  } else if (id === "pop") {
    tone(rig, 700, t0, 0.16, "sine", 0.25, 140);
  } else if (id === "drumroll") {
    for (let i = 0; i < 18; i++) {
      noiseBurst(rig, t0 + i * 0.055, 0.05, 0.08 + i * 0.006, "lowpass", 500, 300);
    }
    noiseBurst(rig, t0 + 1.05, 0.35, 0.3, "lowpass", 900, 200);
    tone(rig, 98, t0 + 1.05, 0.4, "sine", 0.3, 55);
  } else {
    // cheer: rising happy arpeggio + noise sparkle
    [523, 659, 784, 1047].forEach((f, i) => tone(rig, f, t0 + i * 0.11, 0.5, "triangle", 0.15));
    noiseBurst(rig, t0, 0.8, 0.05, "highpass", 3000, 6000);
  }
}

// ------------------------------------------------------------------
// Shared small pieces.
// ------------------------------------------------------------------
function StationShell({ icon, title, children }: {
  icon: React.ReactNode; title: string; children: React.ReactNode;
}) {
  return (
    <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <span className="text-accent">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}
function StatCard({ label, value, color }: {
  label: string; value: string; color?: string;
}) {
  return (
    <div className="rounded-2xl bg-accentsoft px-2 py-2.5 text-center">
      <span className="block text-[11px] font-bold text-dim">{label}</span>
      <span className="block font-display text-sm font-bold" style={{ color: color ?? "var(--text)" }}>{value}</span>
    </div>
  );
}
const inputCls =
  "min-h-12 w-full rounded-2xl border border-line bg-bg px-3.5 py-2.5 font-display text-base font-bold text-ink outline-none focus:border-accent";

// ------------------------------------------------------------------
// Station 1: plan the episode.
// ------------------------------------------------------------------
function PlanStation({ lang, draft, setDraft }: {
  lang: Lang; draft: Draft; setDraft: (fn: (d: Draft) => Draft) => void;
}) {
  const segTotal = draft.segments.filter((s) => s.on)
    .reduce((sum, s) => sum + s.mins, 0);
  const onCount = draft.segments.filter((s) => s.on).length;
  const fits = segTotal >= draft.targetMins * 0.7 && segTotal <= draft.targetMins * 1.3;
  const checks = [
    draft.show.trim().length >= 2,
    draft.title.trim().length >= 4,
    onCount >= 3,
    fits,
  ];
  const readiness = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  const rollIdea = () => {
    const idea = IDEAS[Math.floor(Math.random() * IDEAS.length)] ?? IDEAS[0]!;
    setDraft((d) => ({ ...d, title: L(lang, idea.ar, idea.en), category: idea.cat }));
  };
  return (
    <StationShell icon={<Radio className="h-5 w-5" />}
      title={L(lang, "١ — خطّط الحلقة", "1 — Plan the episode")}>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang,
          "كل بودكاست ناجح بيبدأ بخطة: اسم برنامج يتلقط بسرعة، عنوان حلقة يشدّ، وفقرات مرتّبة بدقايقها قبل ما تدوس تسجيل.",
          "Every good podcast starts with a plan: a catchy show name, a title that hooks, and segments arranged with their minutes before you ever press record.")}
      </p>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-dim">
            {L(lang, "اسم البرنامج", "Show name")}
          </span>
          <input className={inputCls} value={draft.show} maxLength={60}
            placeholder={L(lang, "مثال: صوت المدرسة", "e.g. School Voice")}
            onChange={(e) => setDraft((d) => ({ ...d, show: e.target.value }))} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-dim">
            {L(lang, "عنوان الحلقة", "Episode title")}
          </span>
          <input className={inputCls} value={draft.title} maxLength={90}
            placeholder={L(lang, "عنوان يخلي المستمع يدوس تشغيل", "A title that makes listeners press play")}
            onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} />
        </label>
      </div>
      <button type="button" onClick={rollIdea}
        className="mt-2.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-bg px-4 font-display text-sm font-bold text-accent">
        <Dices className="h-4 w-4" />
        {L(lang, "مش لاقي فكرة؟ ارمي نرد الأفكار", "No idea? Roll the idea dice")}
      </button>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group"
        aria-label={L(lang, "تصنيف الحلقة", "Episode category")}>
        {CATEGORIES.map((c) => {
          const on = draft.category === c.id;
          return (
            <button key={c.id} type="button" aria-pressed={on}
              onClick={() => setDraft((d) => ({ ...d, category: c.id }))}
              className="min-h-10 rounded-full border px-3.5 font-display text-sm font-bold"
              style={{
                borderColor: on ? "var(--accent)" : "var(--border)",
                background: on ? "var(--accent-soft)" : "var(--bg)",
                color: on ? "var(--accent)" : "var(--dim)",
              }}>
              {L(lang, c.ar, c.en)}
            </button>
          );
        })}
      </div>
      <label className="mt-4 block">
        <span className="flex items-center justify-between text-xs font-bold text-dim">
          <span>{L(lang, "طول الحلقة المستهدف", "Target episode length")}</span>
          <span className="font-display text-sm text-ink">
            {fmtNum(lang, draft.targetMins)} {L(lang, "دقيقة", "min")}
          </span>
        </span>
        <input type="range" min={2} max={20} step={1} value={draft.targetMins}
          aria-label={L(lang, "طول الحلقة المستهدف بالدقائق", "Target episode length in minutes")}
          onChange={(e) => setDraft((d) => ({ ...d, targetMins: Number(e.target.value) }))}
          className="mt-1 w-full accent-[var(--accent)]" />
      </label>
      <div className="mt-2 grid gap-2">
        {SEGMENT_DEFS.map((def) => {
          const seg = draft.segments.find((s) => s.id === def.id) ??
            { id: def.id, on: false, mins: def.defMins };
          const patch = (p: Partial<Segment>) => setDraft((d) => ({
            ...d,
            segments: d.segments.map((s) => (s.id === def.id ? { ...s, ...p } : s)),
          }));
          return (
            <div key={def.id}
              className="flex items-center gap-2.5 rounded-2xl border border-line bg-bg px-3 py-2">
              <button type="button" aria-pressed={seg.on}
                aria-label={`${L(lang, def.ar, def.en)} — ${seg.on ? L(lang, "مفعّلة", "on") : L(lang, "مقفولة", "off")}`}
                onClick={() => patch({ on: !seg.on })}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                style={{
                  background: seg.on ? "var(--good-soft)" : "var(--surface-2)",
                  color: seg.on ? "var(--good)" : "var(--dim)",
                }}>
                {seg.on ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
              </button>
              <span className="flex-1 font-display text-sm font-bold text-ink"
                style={{ opacity: seg.on ? 1 : 0.45 }}>
                {L(lang, def.ar, def.en)}
              </span>
              <span className="flex shrink-0 items-center gap-1" dir="ltr">
                <button type="button" disabled={!seg.on}
                  aria-label={L(lang, `قلّل دقائق ${def.ar}`, `Fewer minutes for ${def.en}`)}
                  onClick={() => patch({ mins: Math.max(1, seg.mins - 1) })}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface font-display font-black text-ink disabled:opacity-40">−</button>
                <span className="w-12 text-center font-display text-sm font-black text-ink">
                  {fmtNum(lang, seg.mins)} {L(lang, "د", "m")}
                </span>
                <button type="button" disabled={!seg.on}
                  aria-label={L(lang, `زوّد دقائق ${def.ar}`, `More minutes for ${def.en}`)}
                  onClick={() => patch({ mins: Math.min(15, seg.mins + 1) })}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface font-display font-black text-ink disabled:opacity-40">+</button>
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <StatCard label={L(lang, "مجموع الفقرات", "Segments total")}
          value={`${fmtNum(lang, segTotal)} ${L(lang, "دقيقة", "min")}`}
          color={fits ? "var(--good)" : "var(--bad)"} />
        <StatCard label={L(lang, "كلمات السكربت المطلوبة", "Script words needed")}
          value={fmtNum(lang, segTotal * WPM)} />
        <StatCard label={L(lang, "جاهزية الخطة", "Plan readiness")}
          value={lang === "ar" ? `${arDigits(String(readiness))}٪` : `${readiness}%`}
          color={readiness === 100 ? "var(--good)" : undefined} />
      </div>
      <p className="mt-2.5 text-sm font-bold" role="status"
        style={{ color: fits ? "var(--good)" : "var(--dim)" }}>
        {fits
          ? L(lang,
              "الفقرات ماشية مع الطول المستهدف — خطة مظبوطة، كمّل للسكربت.",
              "Your segments match the target length — a solid plan, on to the script.")
          : segTotal < draft.targetMins
            ? L(lang,
                "الفقرات أقصر من الهدف: زوّد دقائق أو فعّل فقرة كمان.",
                "Segments are shorter than the target: add minutes or switch another segment on.")
            : L(lang,
                "الفقرات أطول من الهدف: قصّر شوية عشان الحلقة ما تطوّلش على المستمع.",
                "Segments run longer than the target: trim a little so the episode doesn't drag.")}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2: write the script (+ teleprompter).
// ------------------------------------------------------------------
function ScriptStation({ lang, draft, setDraft, onWords }: {
  lang: Lang; draft: Draft;
  setDraft: (fn: (d: Draft) => Draft) => void;
  onWords: (words: number) => void;
}) {
  const words = wordCount(draft.script);
  const estSec = Math.round((words / WPM) * 60);
  const sentences = draft.script.split(/[.!؟?。\n]+/).map((s) => s.trim()).filter(Boolean);
  const longSentences = sentences.filter((s) => wordCount(s) > 25).length;
  const hookZone = draft.script.slice(0, 220);
  const hookChecks = [
    {
      ok: /[؟?]/.test(hookZone),
      ar: "أول سطور فيها سؤال يشدّ المستمع",
      en: "The opening lines ask a hook question",
    },
    {
      ok: draft.show.trim().length >= 2 &&
        draft.script.toLowerCase().includes(draft.show.trim().toLowerCase()),
      ar: "اسم البرنامج مذكور في السكربت",
      en: "The show name appears in the script",
    },
    {
      ok: words >= 80,
      ar: "السكربت ٨٠ كلمة على الأقل",
      en: "The script is at least 80 words",
    },
    {
      ok: longSentences === 0 && words > 0,
      ar: "مفيش جُمل طويلة تخنق النَّفَس (أكتر من ٢٥ كلمة)",
      en: "No breath-stealing long sentences (over 25 words)",
    },
  ];
  const insert = (text: string) => {
    setDraft((d) => ({
      ...d,
      script: d.script.trim() ? `${d.script.replace(/\s+$/, "")}\n\n${text}` : text,
    }));
  };
  const show = draft.show.trim() || L(lang, "برنامجنا", "our show");
  const title = draft.title.trim() || L(lang, "حلقة النهاردة", "today's episode");
  const templates: { ar: string; en: string; textAr: string; textEn: string }[] = [
    {
      ar: "قالب مقدمة", en: "Intro template",
      textAr: `أهلًا بيكم في «${show}»! أنا صاحبكم، وحلقة النهاردة عنوانها: ${title}. تفتكروا إيه أكتر حاجة مفاجئة في الموضوع ده؟ خليكم معايا للآخر، لأن الإجابة هتدهشكم.`,
      textEn: `Welcome to "${show}"! I'm your host, and today's episode is: ${title}. What do you think is the most surprising thing about this topic? Stay with me to the end, because the answer will amaze you.`,
    },
    {
      ar: "قالب أسئلة ضيف", en: "Guest questions template",
      textAr: "ومعانا ضيف عزيز النهاردة. أول سؤال: إيه أكتر لحظة فاكرها في مشوارك؟ وتاني سؤال: لو رجع بيك الزمن، هتغيّر إيه؟ وآخر سؤال: إيه نصيحتك للي لسه بيبدأ؟",
      textEn: "And we have a special guest today. First question: what moment do you remember most from your journey? Second: if you could go back in time, what would you change? And finally: what is your advice for someone just starting?",
    },
    {
      ar: "قالب خاتمة", en: "Outro template",
      textAr: `وبكده نكون وصلنا لنهاية حلقتنا من «${show}». لو عجبتكم الحلقة، شاركوها مع صحابكم، واستنونا في الحلقة الجاية بموضوع جديد. سلام!`,
      textEn: `And that brings us to the end of this episode of "${show}". If you enjoyed it, share it with your friends, and join us next time for a brand-new topic. Bye!`,
    },
  ];

  // Teleprompter: auto-scrolling big text.
  const [prompter, setPrompter] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(3);
  const prompterRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const el = prompterRef.current;
      if (!el) return;
      el.scrollTop += speed * 0.55;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4) setPlaying(false);
    }, 50);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  return (
    <StationShell icon={<FileText className="h-5 w-5" />}
      title={L(lang, "٢ — اكتب السكربت", "2 — Write the script")}>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang,
          "اكتب زي ما بتتكلم، بجُمل قصيرة. كل ١٣٠ كلمة ≈ دقيقة كلام، والمحطة بتحسب لك الوقت وتراجع الافتتاحية لحظة بلحظة — وتقدّمك بيتحفظ تلقائيًا على جهازك.",
          "Write the way you speak, in short sentences. Every 130 words ≈ one minute of speech; this station times you and checks your hook live — and your draft saves automatically on your device.")}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {templates.map((tpl) => (
          <button key={tpl.en} type="button"
            onClick={() => insert(L(lang, tpl.textAr, tpl.textEn))}
            className="flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-bg px-3.5 font-display text-sm font-bold text-accent">
            <WandSparkles className="h-4 w-4" /> {L(lang, tpl.ar, tpl.en)}
          </button>
        ))}
      </div>
      <label className="mt-3 block">
        <span className="sr-only">{L(lang, "نص السكربت", "Script text")}</span>
        <textarea value={draft.script} rows={7} maxLength={20000}
          placeholder={L(lang,
            "ابدأ بسؤال يشدّ المستمع… مثال: تفتكر إيه أسرع حاجة في الكون؟",
            "Start with a question that hooks the listener… e.g. What do you think is the fastest thing in the universe?")}
          onChange={(e) => {
            const v = e.target.value;
            setDraft((d) => ({ ...d, script: v }));
            onWords(wordCount(v));
          }}
          className="w-full rounded-2xl border border-line bg-bg px-3.5 py-3 text-base leading-relaxed text-ink outline-none focus:border-accent" />
      </label>
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        <StatCard label={L(lang, "كلمات", "Words")} value={fmtNum(lang, words)} />
        <StatCard label={L(lang, "وقت الكلام التقريبي", "Est. speaking time")}
          value={fmtClock(lang, estSec)} />
        <StatCard label={L(lang, "جُمل طويلة", "Long sentences")}
          value={fmtNum(lang, longSentences)}
          color={longSentences > 0 ? "var(--bad)" : "var(--good)"} />
      </div>
      <ul className="mt-3 grid gap-1.5">
        {hookChecks.map((c) => (
          <li key={c.en} className="flex items-center gap-2 text-sm font-bold"
            style={{ color: c.ok ? "var(--good)" : "var(--dim)" }}>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
              style={{ background: c.ok ? "var(--good-soft)" : "var(--surface-2)" }}>
              {c.ok ? <Check className="h-3.5 w-3.5" /> : <Target className="h-3.5 w-3.5" />}
            </span>
            {L(lang, c.ar, c.en)}
          </li>
        ))}
      </ul>
      <button type="button" disabled={words === 0}
        onClick={() => { setPrompter((p) => !p); setPlaying(false); }}
        className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-bg px-4 font-display text-sm font-bold text-accent disabled:opacity-40">
        <Headphones className="h-4 w-4" />
        {prompter
          ? L(lang, "اقفل الملقّن", "Close the teleprompter")
          : L(lang, "افتح الملقّن واقرأ بصوت عالٍ", "Open the teleprompter and read aloud")}
      </button>
      {prompter && (
        <div className="pop-in mt-2.5">
          <div ref={prompterRef} tabIndex={0}
            aria-label={L(lang, "نص الملقّن", "Teleprompter text")}
            className="h-44 overflow-y-auto rounded-2xl border border-line bg-bg px-4 py-3">
            <p className="whitespace-pre-wrap font-display text-xl font-bold leading-loose text-ink">
              {draft.script}
            </p>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <button type="button" onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? L(lang, "إيقاف التمرير", "Pause scrolling") : L(lang, "تشغيل التمرير", "Start scrolling")}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-white">
              {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            </button>
            <button type="button"
              aria-label={L(lang, "ارجع لأول النص", "Back to the start")}
              onClick={() => { if (prompterRef.current) prompterRef.current.scrollTop = 0; }}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
              <RotateCcw className="h-5 w-5" />
            </button>
            <label className="flex flex-1 items-center gap-2 text-xs font-bold text-dim">
              {L(lang, "سرعة التمرير", "Scroll speed")}
              <input type="range" min={1} max={8} step={1} value={speed}
                aria-label={L(lang, "سرعة تمرير الملقّن", "Teleprompter scroll speed")}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="flex-1 accent-[var(--accent)]" />
            </label>
          </div>
        </div>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3: the studio — intro jingles, sound effects, real
// microphone recording (mixed with the effects), graceful
// fallback + upload when the mic is unavailable.
// ------------------------------------------------------------------
interface PendingTake { blob: Blob; url: string; durationSec: number; mime: string }
function StudioStation({ lang, draft, onIntro, onSfx, onSaveEpisode }: {
  lang: Lang; draft: Draft;
  onIntro: () => void;
  onSfx: (id: string) => void;
  onSaveEpisode: (ep: Episode, blob: Blob) => Promise<boolean>;
}) {
  const rigRef = useRef<AudioRig | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mixDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const baseSecRef = useRef(0);
  const startedAtRef = useRef(0);
  const elapsedRef = useRef(0);
  const rafRef = useRef(0);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [recState, setRecState] = useState<"idle" | "recording" | "paused">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [micError, setMicError] = useState<"denied" | "unsupported" | "error" | null>(null);
  const [audioError, setAudioError] = useState(false);
  const [pending, setPending] = useState<PendingTake | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [practiceSec, setPracticeSec] = useState(0);
  const [practiceOn, setPracticeOn] = useState(false);

  const ensureRig = (): AudioRig | null => {
    if (!rigRef.current) rigRef.current = makeRig();
    const rig = rigRef.current;
    if (rig && rig.ctx.state === "suspended") void rig.ctx.resume();
    return rig;
  };
  const playIntro = (id: string) => {
    const rig = ensureRig();
    if (!rig) { setAudioError(true); return; }
    playJingle(rig, id);
    onIntro();
  };
  const playEffect = (id: string) => {
    const rig = ensureRig();
    if (!rig) { setAudioError(true); return; }
    playSfx(rig, id);
    onSfx(id);
  };

  useEffect(() => {
    if (recState !== "recording") return;
    const id = window.setInterval(() => {
      const sec = baseSecRef.current + (Date.now() - startedAtRef.current) / 1000;
      elapsedRef.current = sec;
      setElapsed(sec);
    }, 200);
    return () => window.clearInterval(id);
  }, [recState]);
  useEffect(() => {
    if (!practiceOn) return;
    const id = window.setInterval(() => setPracticeSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [practiceOn]);
  useEffect(() => () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
  }, []);

  const cleanupStream = () => {
    cancelAnimationFrame(rafRef.current);
    setLevel(0);
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    const rig = rigRef.current;
    if (rig && mixDestRef.current) {
      try { rig.master.disconnect(mixDestRef.current); } catch { /* already off */ }
    }
    mixDestRef.current = null;
    recorderRef.current = null;
  };

  const startRecording = async () => {
    setMicError(null);
    setSavedMsg(null);
    if (!navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === "undefined") {
      setMicError("unsupported");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      setMicError(name === "NotAllowedError" || name === "SecurityError"
        ? "denied" : "error");
      return;
    }
    streamRef.current = stream;
    chunksRef.current = [];
    baseSecRef.current = 0;
    elapsedRef.current = 0;
    setElapsed(0);
    if (pending) { URL.revokeObjectURL(pending.url); setPending(null); }

    // Mix microphone + jingles/effects into one recording stream.
    let recordStream: MediaStream = stream;
    const rig = ensureRig();
    if (rig) {
      try {
        const mixDest = rig.ctx.createMediaStreamDestination();
        mixDestRef.current = mixDest;
        rig.master.connect(mixDest);
        const micSrc = rig.ctx.createMediaStreamSource(stream);
        const analyser = rig.ctx.createAnalyser();
        analyser.fftSize = 512;
        micSrc.connect(analyser);
        micSrc.connect(mixDest);
        recordStream = mixDest.stream;
        const data = new Uint8Array(analyser.fftSize);
        const tick = () => {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) {
            const v = ((data[i] ?? 128) - 128) / 128;
            sum += v * v;
          }
          setLevel(Math.min(1, Math.sqrt(sum / data.length) * 3.2));
          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        recordStream = stream;
      }
    }
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"]
      .find((m) => {
        try { return MediaRecorder.isTypeSupported(m); } catch { return false; }
      });
    let recorder: MediaRecorder;
    try {
      recorder = mime
        ? new MediaRecorder(recordStream, { mimeType: mime })
        : new MediaRecorder(recordStream);
    } catch {
      cleanupStream();
      setMicError("unsupported");
      return;
    }
    recorderRef.current = recorder;
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const type = recorder.mimeType || mime || "audio/webm";
      const blob = new Blob(chunksRef.current, { type });
      cleanupStream();
      setRecState("idle");
      if (blob.size > 0) {
        setPending({
          blob, url: URL.createObjectURL(blob),
          durationSec: Math.round(elapsedRef.current), mime: type,
        });
      }
    };
    startedAtRef.current = Date.now();
    recorder.start(250);
    setRecState("recording");
  };
  const pauseRecording = () => {
    const r = recorderRef.current;
    if (!r) return;
    if (recState === "recording" && typeof r.pause === "function") {
      r.pause();
      baseSecRef.current = elapsedRef.current;
      setRecState("paused");
    } else if (recState === "paused" && typeof r.resume === "function") {
      r.resume();
      startedAtRef.current = Date.now();
      setRecState("recording");
    }
  };
  const stopRecording = () => {
    const r = recorderRef.current;
    if (r && r.state !== "inactive") r.stop();
  };

  const onUpload = (file: File | undefined) => {
    if (!file) return;
    setSavedMsg(null);
    const url = URL.createObjectURL(file);
    const probe = new Audio();
    probe.preload = "metadata";
    probe.onloadedmetadata = () => {
      const dur = Number.isFinite(probe.duration) ? Math.round(probe.duration) : 0;
      if (pending) URL.revokeObjectURL(pending.url);
      setPending({ blob: file, url, durationSec: dur, mime: file.type || "audio/mpeg" });
    };
    probe.onerror = () => {
      if (pending) URL.revokeObjectURL(pending.url);
      setPending({ blob: file, url, durationSec: 0, mime: file.type || "audio/mpeg" });
    };
    probe.src = url;
  };

  const savePending = async () => {
    if (!pending || saving) return;
    setSaving(true);
    const ep: Episode = {
      id: `ep-${Date.now()}`,
      title: draft.title.trim() || L(lang, "حلقة بدون عنوان", "Untitled episode"),
      show: draft.show.trim() || L(lang, "برنامجي", "My show"),
      category: draft.category,
      durationSec: pending.durationSec,
      createdAt: new Date().toISOString(),
      scriptWords: wordCount(draft.script),
      published: false,
      hasAudio: true,
      mime: pending.mime,
    };
    const stored = await onSaveEpisode(ep, pending.blob);
    setSaving(false);
    URL.revokeObjectURL(pending.url);
    setPending(null);
    setSavedMsg(stored
      ? L(lang,
          "اتحفظت الحلقة في مكتبتك تحت — اسمعها أو نزّلها أو علّمها منشورة.",
          "Episode saved to your library below — play it, download it, or mark it published.")
      : L(lang,
          "اتحفظت بيانات الحلقة، بس الصوت نفسه ما اتخزّنش على الجهاز ده (مساحة أو متصفح) — نزّل التسجيل قبل ما تقفل عشان ما يضيعش.",
          "Episode details saved, but the audio itself could not be stored on this device (space or browser) — download the recording before closing so it isn't lost."));
  };

  const bars = 14;
  const litBars = Math.round(level * bars);
  return (
    <StationShell icon={<Mic className="h-5 w-5" />}
      title={L(lang, "٣ — الاستوديو: مقدمة ومؤثرات وتسجيل", "3 — The studio: intro, effects & recording")}>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang,
          "شغّل مقدمة برنامجك والمؤثرات وانت بتسجّل — هتتسجل مع صوتك في نفس الحلقة. قرّب الموبايل من بُقّك حوالي ٢٠ سم واتكلم بصوتك الطبيعي.",
          "Play your intro and effects while recording — they are captured with your voice in the same episode. Keep the phone about 20 cm from your mouth and speak naturally.")}
      </p>

      <h3 className="mt-4 flex items-center gap-1.5 font-display text-sm font-bold text-ink">
        <Music className="h-4 w-4 text-accent" />
        {L(lang, "المقدمة الموسيقية", "Intro jingle")}
      </h3>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {JINGLES.map((j) => (
          <button key={j.id} type="button" onClick={() => playIntro(j.id)}
            aria-label={`${L(lang, "شغّل مقدمة", "Play the")} ${L(lang, j.ar, j.en)}`}
            className="flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-bg px-3.5 font-display text-sm font-bold text-ink">
            <Play className="h-4 w-4 text-accent" /> {L(lang, j.ar, j.en)}
          </button>
        ))}
      </div>
      <h3 className="mt-4 flex items-center gap-1.5 font-display text-sm font-bold text-ink">
        <Volume2 className="h-4 w-4 text-accent" />
        {L(lang, "المؤثرات الصوتية", "Sound effects")}
      </h3>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {SFX.map((s) => (
          <button key={s.id} type="button" onClick={() => playEffect(s.id)}
            aria-label={`${L(lang, "شغّل مؤثر", "Play effect")} ${L(lang, s.ar, s.en)}`}
            className="flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-bg px-3.5 font-display text-sm font-bold text-ink">
            <Sparkles className="h-4 w-4 text-accent" /> {L(lang, s.ar, s.en)}
          </button>
        ))}
      </div>
      {audioError && (
        <p className="mt-2.5 rounded-2xl px-3 py-2.5 text-sm font-bold text-ink"
          style={{ background: "var(--bad-soft)" }} role="status">
          {L(lang,
            "المتصفح ده مش قادر يشغّل المؤثرات المولّدة — التسجيل والرفع لسه شغالين عادي.",
            "This browser can't play the synthesized effects — recording and uploading still work fine.")}
        </p>
      )}

      <div className="mt-4 rounded-2xl border border-line bg-bg p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-display text-base font-black text-ink">
            <span className="h-3 w-3 rounded-full"
              style={{
                background: recState === "recording" ? "var(--bad)"
                  : recState === "paused" ? "var(--gold)" : "var(--border)",
              }} />
            {recState === "recording"
              ? L(lang, "بيتسجّل دلوقتي…", "Recording now…")
              : recState === "paused"
                ? L(lang, "التسجيل واقف مؤقتًا", "Recording paused")
                : L(lang, "جاهز للتسجيل", "Ready to record")}
          </span>
          <span className="font-display text-lg font-black text-ink" dir="ltr">
            {fmtClock(lang, elapsed)}
          </span>
        </div>
        <div className="mt-2.5 flex h-9 items-end gap-1" dir="ltr" aria-hidden="true">
          {Array.from({ length: bars }, (_, i) => (
            <span key={i} className="flex-1 rounded-t-md transition-all duration-100"
              style={{
                height: `${22 + (i / bars) * 78}%`,
                background: i < litBars
                  ? i > bars - 4 ? "var(--bad)" : i > bars - 7 ? "var(--gold)" : "var(--good)"
                  : "var(--surface-2)",
              }} />
          ))}
        </div>
        <p className="mt-1 text-xs font-bold text-dim">
          {L(lang,
            "مقياس مستوى الصوت: خليه في الأخضر والأصفر، والأحمر يعني صوتك عالي قوي وبيشوّش.",
            "Level meter: keep it in green and yellow — red means too loud and distorted.")}
        </p>
        {recState === "idle" ? (
          <button type="button" onClick={() => void startRecording()}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Mic className="h-5 w-5" />
            {L(lang, "ابدأ التسجيل بالميكروفون", "Start recording with the microphone")}
          </button>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={pauseRecording}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-display font-bold text-ink">
              {recState === "paused"
                ? <><Play className="h-5 w-5" /> {L(lang, "كمّل", "Resume")}</>
                : <><Pause className="h-5 w-5" /> {L(lang, "إيقاف مؤقت", "Pause")}</>}
            </button>
            <button type="button" onClick={stopRecording}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold text-white"
              style={{ background: "var(--bad)" }}>
              <Square className="h-5 w-5" /> {L(lang, "خلّص التسجيل", "Finish take")}
            </button>
          </div>
        )}
        <input ref={fileRef} type="file" accept="audio/*" className="hidden"
          aria-label={L(lang, "ارفع ملف صوت", "Upload an audio file")}
          onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" onClick={() => fileRef.current?.click()}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-display text-sm font-bold text-accent">
          <Upload className="h-4 w-4" />
          {L(lang, "أو ارفع تسجيل جاهز من جهازك", "Or upload a ready recording from your device")}
        </button>
      </div>

      {micError && (
        <div className="pop-in mt-3 rounded-2xl px-3.5 py-3"
          style={{ background: "var(--gold-soft)" }} role="status">
          <p className="flex items-start gap-2 text-sm font-bold leading-relaxed text-ink">
            <MicOff className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
            <span>
              {micError === "denied"
                ? L(lang,
                    "الميكروفون مقفول: المتصفح طلب إذن واترفض. فعّل إذن الميكروفون من إعدادات المتصفح للموقع ده وجرّب تاني — أو كمّل من غير ميكروفون: اتدرب بالملقّن والمؤقّت تحت، أو ارفع تسجيل جاهز.",
                    "The microphone is blocked: permission was refused. Allow microphone access for this site in your browser settings and try again — or carry on without it: practise with the teleprompter and the timer below, or upload a ready recording.")
                : micError === "unsupported"
                  ? L(lang,
                      "المتصفح أو الجهاز ده مش بيدعم التسجيل من الميكروفون هنا. ما فيش مشكلة: اتدرب بالملقّن والمؤقّت، وسجّل بصوتك في تطبيق تسجيل الموبايل وبعدين ارفع الملف هنا عشان يتحفظ في مكتبتك.",
                      "This browser or device doesn't support microphone recording here. No problem: practise with the teleprompter and timer, record in your phone's voice-recorder app, then upload the file here to save it in your library.")
                  : L(lang,
                      "حصلت مشكلة في فتح الميكروفون. جرّب تاني، ولو فضلت، اتدرب بالمؤقّت أو ارفع تسجيل جاهز.",
                      "Something went wrong opening the microphone. Try again, and if it persists, practise with the timer or upload a ready recording.")}
            </span>
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <button type="button" onClick={() => setPracticeOn((p) => !p)}
              className="flex min-h-11 items-center gap-2 rounded-2xl bg-accent px-4 font-display text-sm font-bold text-white">
              {practiceOn ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {practiceOn
                ? L(lang, "وقف مؤقّت التدريب", "Pause practice timer")
                : L(lang, "ابدأ مؤقّت التدريب", "Start practice timer")}
            </button>
            <span className="font-display text-base font-black text-ink" dir="ltr">
              {fmtClock(lang, practiceSec)}
            </span>
            <button type="button" onClick={() => { setPracticeSec(0); setPracticeOn(false); }}
              aria-label={L(lang, "صفّر مؤقّت التدريب", "Reset practice timer")}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-ink">
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {pending && (
        <div className="pop-in mt-3 rounded-2xl border border-line bg-bg p-3.5">
          <p className="font-display text-sm font-bold text-ink">
            {L(lang, "التسجيل جاهز — اسمعه قبل الحفظ", "Your take is ready — listen before saving")}
            {" · "}{fmtClock(lang, pending.durationSec)}
          </p>
          <audio controls src={pending.url} className="mt-2 w-full"
            aria-label={L(lang, "تشغيل التسجيل قبل الحفظ", "Play the take before saving")} />
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button type="button" disabled={saving} onClick={() => void savePending()}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-50">
              <Library className="h-5 w-5" />
              {saving
                ? L(lang, "بيتحفظ…", "Saving…")
                : L(lang, "احفظ في مكتبتي", "Save to my library")}
            </button>
            <button type="button"
              onClick={() => { URL.revokeObjectURL(pending.url); setPending(null); }}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-display font-bold text-ink">
              <Trash2 className="h-5 w-5" /> {L(lang, "امسح وجرّب تاني", "Discard & retry")}
            </button>
          </div>
          {pending.durationSec > 0 && pending.durationSec < 30 && (
            <p className="mt-2 text-xs font-bold text-dim">
              {L(lang,
                "التسجيل أقصر من ٣٠ ثانية — هيتحفظ عادي، بس تحدي التسجيل محتاج ٣٠ ثانية على الأقل.",
                "This take is under 30 seconds — it will still save, but the recording challenge needs at least 30 seconds.")}
            </p>
          )}
        </div>
      )}
      {savedMsg && (
        <p className="pop-in mt-3 flex items-start gap-2 rounded-2xl px-3 py-2.5 text-sm font-bold text-ink"
          style={{ background: "var(--good-soft)" }} role="status">
          <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />
          {savedMsg}
        </p>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 4: the episode library (this device).
// ------------------------------------------------------------------
function extOf(mime: string): string {
  if (mime.includes("mp4") || mime.includes("m4a")) return "m4a";
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("wav")) return "wav";
  return "webm";
}
function LibraryStation({ lang, episodes, onTogglePublished, onDelete }: {
  lang: Lang; episodes: Episode[];
  onTogglePublished: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [playing, setPlaying] = useState<{ id: string; url: string } | null>(null);
  const [missingId, setMissingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");
  const shown = episodes.filter((e) => filter === "all" || e.category === filter);
  const totalSec = episodes.reduce((s, e) => s + e.durationSec, 0);
  useEffect(() => () => {
    if (playing) URL.revokeObjectURL(playing.url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const togglePlay = async (ep: Episode) => {
    if (playing?.id === ep.id) {
      URL.revokeObjectURL(playing.url);
      setPlaying(null);
      return;
    }
    const blob = await idbGet(ep.id);
    if (!blob) { setMissingId(ep.id); return; }
    setMissingId(null);
    if (playing) URL.revokeObjectURL(playing.url);
    setPlaying({ id: ep.id, url: URL.createObjectURL(blob) });
  };
  const download = async (ep: Episode) => {
    const blob = await idbGet(ep.id);
    if (!blob) { setMissingId(ep.id); return; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${ep.title.replace(/[\\/:*?"<>|]/g, "-").slice(0, 60) || "episode"}.${extOf(ep.mime)}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  return (
    <StationShell icon={<Library className="h-5 w-5" />}
      title={L(lang, "٤ — مكتبة حلقاتي", "4 — My episode library")}>
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        <StatCard label={L(lang, "حلقات محفوظة", "Saved episodes")}
          value={fmtNum(lang, episodes.length)} />
        <StatCard label={L(lang, "إجمالي وقت الحلقات", "Total episode time")}
          value={fmtClock(lang, totalSec)} />
        <StatCard label={L(lang, "منشورة", "Published")}
          value={fmtNum(lang, episodes.filter((e) => e.published).length)} />
      </div>
      {episodes.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5" role="group"
          aria-label={L(lang, "تصفية المكتبة", "Filter the library")}>
          {[{ id: "all", ar: "الكل", en: "All" }, ...CATEGORIES].map((c) => {
            const on = filter === c.id;
            return (
              <button key={c.id} type="button" aria-pressed={on}
                onClick={() => setFilter(c.id)}
                className="min-h-10 rounded-full border px-3 font-display text-sm font-bold"
                style={{
                  borderColor: on ? "var(--accent)" : "var(--border)",
                  background: on ? "var(--accent-soft)" : "var(--bg)",
                  color: on ? "var(--accent)" : "var(--dim)",
                }}>
                {L(lang, c.ar, c.en)}
              </button>
            );
          })}
        </div>
      )}
      {episodes.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-accentsoft px-3.5 py-3 text-sm leading-relaxed text-dim">
          {L(lang,
            "مكتبتك فاضية لسه. سجّل أول حلقة من الاستوديو فوق واحفظها، وهتظهر هنا بصوتها عشان تسمعها وتنزّلها أي وقت — الحلقات محفوظة على الجهاز ده.",
            "Your library is empty for now. Record your first episode in the studio above and save it, and it will appear here with its audio to play and download any time — episodes are stored on this device.")}
        </p>
      ) : shown.length === 0 ? (
        <p className="mt-3 text-sm font-bold text-dim">
          {L(lang, "مفيش حلقات في التصنيف ده لسه.", "No episodes in this category yet.")}
        </p>
      ) : (
        <ul className="mt-3 grid gap-2.5">
          {shown.map((ep) => (
            <li key={ep.id} className="rounded-2xl border border-line bg-bg p-3.5">
              <div className="flex items-start gap-2.5">
                <button type="button" onClick={() => void togglePlay(ep)}
                  aria-label={playing?.id === ep.id
                    ? L(lang, `اقفل تشغيل ${ep.title}`, `Stop ${ep.title}`)
                    : L(lang, `شغّل ${ep.title}`, `Play ${ep.title}`)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-white">
                  {playing?.id === ep.id
                    ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-bold text-ink">{ep.title}</p>
                  <p className="mt-0.5 text-xs font-bold text-dim">
                    {ep.show} · {catName(lang, ep.category)} · {fmtClock(lang, ep.durationSec)}
                    {" · "}
                    {new Date(ep.createdAt).toLocaleDateString(
                      lang === "ar" ? "ar-EG" : "en-GB",
                      { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                  {ep.published && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black"
                      style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                      <Check className="h-3 w-3" /> {L(lang, "منشورة", "Published")}
                    </span>
                  )}
                </div>
              </div>
              {playing?.id === ep.id && (
                <audio controls autoPlay src={playing.url} className="mt-2.5 w-full"
                  aria-label={L(lang, `تشغيل ${ep.title}`, `Playing ${ep.title}`)} />
              )}
              {missingId === ep.id && (
                <p className="mt-2 text-xs font-bold" style={{ color: "var(--bad)" }} role="status">
                  {L(lang,
                    "الصوت مش موجود على الجهاز ده (يمكن اتمسح أو الحلقة اتعملت على جهاز تاني) — البيانات بس اللي هنا.",
                    "The audio isn't on this device (it may have been cleared, or the episode was made on another device) — only its details are here.")}
                </p>
              )}
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <button type="button" onClick={() => onTogglePublished(ep.id)}
                  className="flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3 font-display text-sm font-bold text-accent">
                  <Radio className="h-4 w-4" />
                  {ep.published
                    ? L(lang, "رجّعها مسودة", "Back to draft")
                    : L(lang, "علّمها منشورة", "Mark published")}
                </button>
                <button type="button" onClick={() => void download(ep)}
                  className="flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3 font-display text-sm font-bold text-ink">
                  <Download className="h-4 w-4" /> {L(lang, "تنزيل الصوت", "Download audio")}
                </button>
                {confirmId === ep.id ? (
                  <button type="button"
                    onClick={() => { setConfirmId(null); onDelete(ep.id); }}
                    className="flex min-h-10 items-center gap-1.5 rounded-full px-3 font-display text-sm font-bold text-white"
                    style={{ background: "var(--bad)" }}>
                    <Trash2 className="h-4 w-4" />
                    {L(lang, "متأكد؟ امسح نهائيًا", "Sure? Delete for good")}
                  </button>
                ) : (
                  <button type="button" onClick={() => setConfirmId(ep.id)}
                    className="flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3 font-display text-sm font-bold"
                    style={{ color: "var(--bad)" }}>
                    <Trash2 className="h-4 w-4" /> {L(lang, "حذف", "Delete")}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <span>
          {L(lang,
            "تسجيلاتك ما بتطلعش من جهازك: «منشورة» هنا علامة تنظيمية في مكتبتك بس، ومفيش حاجة بتترفع على الإنترنت. لو عايز تشارك حلقة، نزّل ملفها وابعته بنفسك — وخلي بالك ما تستخدمش موسيقى أو أصوات ناس تانية من غير إذنهم.",
            "Your recordings never leave your device: “published” here is just an organising mark in your library, and nothing is uploaded to the internet. To share an episode, download its file and send it yourself — and don't use other people's music or voices without their permission.")}
        </span>
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards + final quiz.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bAr: string; bEn: string }[] = [
  {
    ar: "أول ٣٠ ثانية هي كل حاجة",
    en: "The first 30 seconds are everything",
    bAr: "المستمع بيقرر يكمل أو يمشي في أول نص دقيقة. ابدأ بسؤال أو حقيقة مدهشة أو وعد واضح («في آخر الحلقة هتعرف…»)، وسيب التعريف الطويل بنفسك لما بعد ما تشدّه. دي اسمها الافتتاحية المشوّقة أو الـHook.",
    bEn: "A listener decides to stay or leave in the first half minute. Open with a question, a surprising fact or a clear promise (“by the end you'll know…”), and save the long self-introduction for after you've hooked them. That opener is called the hook.",
  },
  {
    ar: "اكتب للأذن مش للعين",
    en: "Write for the ear, not the eye",
    bAr: "السكربت اللي يتقرأ في كتاب مش زي اللي يتسمع: جُمل قصيرة، كلمات بسيطة، وتكرار خفيف للنقط المهمة لأن المستمع مش هيعيد القراءة. اقرأ سكربتك بصوت عالٍ قبل التسجيل — أي جملة تخنق نَفَسك قصّرها.",
    bEn: "A script meant to be heard differs from text meant to be read: short sentences, simple words, and gentle repetition of key points because the listener can't re-read. Read your script aloud before recording — any sentence that steals your breath needs shortening.",
  },
  {
    ar: "سر الميكروفون: القرب والزاوية",
    en: "The microphone secret: distance and angle",
    bAr: "قرّب الميكروفون من بُقّك حوالي ١٥–٢٠ سم (شبر تقريبًا): أقرب من كده صوتك هيبقى مكتوم وحروف الباء هتفرقع، وأبعد من كده صوت الأوضة هيغطي عليك. واتكلم بزاوية خفيفة جنب الميكروفون مش في وشه على طول عشان تقلل فرقعة الهواء.",
    bEn: "Keep the microphone about 15–20 cm from your mouth (roughly a hand-span): closer and your voice turns boomy with popping P sounds; farther and the room drowns you out. Speak slightly across the mic rather than straight into it to soften air blasts.",
  },
  {
    ar: "الأوضة الهادية نص جودة الصوت",
    en: "A quiet room is half your sound quality",
    bAr: "اقفل الشبابيك والمروحة، وابعد عن التلاجة والشارع. الأوض اللي فيها هدوم وستاير وسجاد بتمتص الصدى، عشان كده ناس كتير بتسجل قدام دولاب هدوم مفتوح! وجرب تسجل ١٠ ثواني وتسمعها قبل الحلقة الكاملة.",
    bEn: "Close windows, switch off fans, and move away from fridges and streets. Rooms with clothes, curtains and carpets absorb echo — that's why many podcasters record facing an open wardrobe! Always record 10 test seconds and listen before the full episode.",
  },
  {
    ar: "المقدمة والمؤثرات هي بصمتك",
    en: "Intro and effects are your fingerprint",
    bAr: "مقدمة موسيقية ثابتة في كل حلقة بتخلي المستمع يعرف برنامجك من أول ثانيتين، زي شعار صوتي. والمؤثرات (تصفيق، جرس، طبلة تشويق) بتعلّم لحظات مهمة — بس بالراحة: مؤثر في مكانه الصح أقوى من عشرة ورا بعض.",
    bEn: "The same intro jingle every episode lets listeners recognise your show in two seconds, like an audio logo. Sound effects (applause, a bell, a drumroll) mark important moments — but go gently: one effect in the right place beats ten in a row.",
  },
  {
    ar: "النشر والاستمرارية وحقوق غيرك",
    en: "Publishing, consistency and others' rights",
    bAr: "حلقة قصيرة كل أسبوع أحسن من حلقة طويلة كل شهرين: المستمع بيحب الموعد الثابت. وخلي بالك: ما تستخدمش أغاني مشهورة أو مقاطع من برامج تانية في حلقتك من غير إذن أصحابها، لأن ده حقهم — اعمل موسيقاك بنفسك زي مقدمات الورشة دي.",
    bEn: "A short episode every week beats a long one every two months: listeners love a reliable schedule. And mind this: don't use famous songs or clips from other shows without their owners' permission, because that is their right — make your own music, like this workshop's jingles.",
  },
];

interface QuizQ {
  qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[];
  answer: number; whyAr: string; whyEn: string;
}
const QUIZ: QuizQ[] = [
  {
    qAr: "سكربتك ٦٥٠ كلمة وسرعة الكلام ١٣٠ كلمة في الدقيقة. الحلقة هتطلع كام دقيقة تقريبًا؟",
    qEn: "Your script is 650 words and speaking pace is 130 words per minute. About how long is the episode?",
    optsAr: ["٣ دقائق", "٥ دقائق", "٦٫٥ دقيقة", "١٣ دقيقة"],
    optsEn: ["3 minutes", "5 minutes", "6.5 minutes", "13 minutes"],
    answer: 1,
    whyAr: "٦٥٠ ÷ ١٣٠ = ٥ دقائق. عشان كده بنحسب كلمات السكربت من طول الحلقة المستهدف.",
    whyEn: "650 ÷ 130 = 5 minutes. That is why we plan script words from the target episode length.",
  },
  {
    qAr: "عايز حلقة ١٠ دقائق. محتاج سكربت حوالي كام كلمة؟",
    qEn: "You want a 10-minute episode. About how many script words do you need?",
    optsAr: ["٣٠٠ كلمة", "٦٥٠ كلمة", "١٬٣٠٠ كلمة", "٥٬٠٠٠ كلمة"],
    optsEn: ["300 words", "650 words", "1,300 words", "5,000 words"],
    answer: 2,
    whyAr: "١٠ دقائق × ١٣٠ كلمة في الدقيقة = ١٬٣٠٠ كلمة تقريبًا.",
    whyEn: "10 minutes × 130 words per minute = about 1,300 words.",
  },
  {
    qAr: "إيه أفضل بداية لحلقة بودكاست؟",
    qEn: "What is the best way to open a podcast episode?",
    optsAr: ["تعريف طويل بنفسك وبمدرستك", "سؤال أو حقيقة مدهشة تشدّ المستمع", "اعتذار عن التأخير", "قراءة عناوين كل الحلقات اللي فاتت"],
    optsEn: ["A long introduction of yourself and your school", "A question or surprising fact that hooks the listener", "An apology for being late", "Reading the titles of all past episodes"],
    answer: 1,
    whyAr: "المستمع بيقرر يكمل في أول ٣٠ ثانية، فالافتتاحية المشوّقة أهم من التعريف الطويل.",
    whyEn: "Listeners decide within the first 30 seconds, so a hook opener beats a long introduction.",
  },
  {
    qAr: "أحسن مسافة بين بُقّك والميكروفون تقريبًا كام؟",
    qEn: "What is roughly the best distance between your mouth and the microphone?",
    optsAr: ["٢ سم", "١٥–٢٠ سم", "متر كامل", "المسافة مش بتفرق"],
    optsEn: ["2 cm", "15–20 cm", "A full metre", "Distance doesn't matter"],
    answer: 1,
    whyAr: "١٥–٢٠ سم: أقرب من كده الصوت مكتوم وحروف الباء تفرقع، وأبعد صوت الأوضة يغطي عليك.",
    whyEn: "15–20 cm: closer turns boomy with popping sounds, farther lets the room drown you out.",
  },
  {
    qAr: "ليه التسجيل قدام دولاب هدوم مفتوح بيطلع صوته أحلى؟",
    qEn: "Why does recording facing an open wardrobe sound better?",
    optsAr: ["الهدوم بتكبّر الصوت", "الهدوم بتمتص الصدى", "الدولاب بيمنع الميكروفون يشتغل", "الهدوم بتزوّد سرعة الكلام"],
    optsEn: ["Clothes amplify the voice", "Clothes absorb echo", "The wardrobe stops the mic working", "Clothes speed up speech"],
    answer: 1,
    whyAr: "القماش والستاير والسجاد مواد طرية بتمتص انعكاس الصوت، فالصدى يقل والصوت يبقى أنقى.",
    whyEn: "Fabric, curtains and carpets are soft materials that absorb sound reflections, so echo drops and the voice sounds cleaner.",
  },
  {
    qAr: "مقياس مستوى الصوت واصل للأحمر على طول. ده معناه إيه وتعمل إيه؟",
    qEn: "The level meter keeps hitting red. What does that mean and what should you do?",
    optsAr: ["الصوت ممتاز، كمّل", "الصوت عالي قوي وبيتشوّش: ابعد شوية أو وطّي صوتك", "الميكروفون بايظ", "لازم تزعّق أكتر"],
    optsEn: ["The sound is perfect, carry on", "Too loud and distorting: move back a little or lower your voice", "The microphone is broken", "You must shout louder"],
    answer: 1,
    whyAr: "الأحمر يعني مستوى الصوت عدّى الحد اللي التسجيل يستحمله، فالصوت بيتشوّش. ابعد أو وطّي صوتك لحد الأخضر والأصفر.",
    whyEn: "Red means the level exceeded what the recording can handle, so it distorts. Move back or speak softer until you're in green and yellow.",
  },
  {
    qAr: "ملف صوت بجودة ١٢٨ كيلوبت في الثانية: الدقيقة الواحدة حجمها حوالي كام؟",
    qEn: "An audio file at 128 kilobits per second: about how big is one minute?",
    optsAr: ["حوالي ١ ميجابايت", "حوالي ١٠ ميجابايت", "حوالي ١٠٠ ميجابايت", "أقل من كيلوبايت"],
    optsEn: ["About 1 megabyte", "About 10 megabytes", "About 100 megabytes", "Under a kilobyte"],
    answer: 0,
    whyAr: "١٢٨ كيلوبت × ٦٠ ثانية = ٧٬٦٨٠ كيلوبت ≈ ٩٦٠ كيلوبايت، يعني حوالي ١ ميجابايت للدقيقة.",
    whyEn: "128 kilobits × 60 seconds = 7,680 kilobits ≈ 960 kilobytes, about 1 megabyte per minute.",
  },
  {
    qAr: "عايز تحط أغنية مشهورة في مقدمة حلقتك. التصرف الصح إيه؟",
    qEn: "You want a famous song in your episode intro. What is the right move?",
    optsAr: ["حطها، محدش هيلاحظ", "حطها لو الحلقة قصيرة", "ما تستخدمهاش من غير إذن صاحبها، واعمل موسيقاك بنفسك", "غيّر سرعتها وبكده تبقى بتاعتك"],
    optsEn: ["Use it, nobody will notice", "Use it if the episode is short", "Don't use it without the owner's permission; make your own music", "Change its speed and it becomes yours"],
    answer: 2,
    whyAr: "الأغنية حق صاحبها، واستخدامها من غير إذن غلط حتى لو غيّرت سرعتها. المقدمات المولّدة في الورشة دي بتاعتك تستخدمها براحتك.",
    whyEn: "A song belongs to its owner, and using it without permission is wrong even if you change its speed. This workshop's generated jingles are yours to use freely.",
  },
];

function FinalQuiz({ lang, token, onScore }: {
  lang: Lang; token: string | null; onScore: (score: number) => void;
}) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef(Date.now());
  const done = started && idx >= QUIZ.length;
  const q = QUIZ[idx];

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({
        token: token ?? "",
        kind: "podcast",
        correct: args.correct,
        total: QUIZ.length,
        durationSec: args.durationSec,
        localDate: localToday(),
      }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const start = () => {
    setIdx(0); setPicked(null); setScore(0); setAwarded(null);
    startedRef.current = Date.now();
    setStarted(true);
  };
  const pick = (i: number) => {
    if (picked !== null || !q) return;
    setPicked(i);
    if (i === q.answer) setScore((s) => s + 1);
  };
  const next = () => {
    const nextIdx = idx + 1;
    setPicked(null);
    setIdx(nextIdx);
    if (nextIdx >= QUIZ.length) {
      onScore(score);
      if (token) {
        const dur = Math.max(10, Math.round((Date.now() - startedRef.current) / 1000));
        recordM.mutate({ correct: score, durationSec: dur });
      }
    }
  };

  return (
    <StationShell icon={<GraduationCap className="h-5 w-5" />}
      title={L(lang, "الاختبار الختامي", "Final Quiz")}>
      {started && !done && (
        <p className="mt-1 text-sm font-bold text-dim">
          {fmtNum(lang, idx + 1)}/{fmtNum(lang, QUIZ.length)}
        </p>
      )}
      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang,
              "٨ أسئلة عن التخطيط والسكربت والميكروفون وحجم الملفات وحقوق الموسيقى — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on planning, scripts, microphones, file sizes and music rights — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Podcast className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}
      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">
            {L(lang, q.qAr, q.qEn)}
          </p>
          <div className="mt-3 grid gap-2">
            {(lang === "ar" ? q.optsAr : q.optsEn).map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button key={`${opt}-${i}`} type="button"
                  onClick={() => pick(i)} disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor: picked !== null && isAnswer ? "var(--good)"
                      : isPicked ? "var(--bad)" : "var(--border)",
                    background: picked !== null && isAnswer ? "var(--good-soft)"
                      : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  <span dir="auto" className="inline-block">{opt}</span>
                  {picked !== null && isAnswer && (
                    <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />
                  )}
                  {isPicked && !isAnswer && (
                    <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />
                  )}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div className="pop-in mt-3">
              <p className="rounded-2xl bg-accentsoft px-3 py-2.5 text-sm leading-relaxed text-accent">
                {L(lang, q.whyAr, q.whyEn)}
              </p>
              <button type="button" onClick={next}
                className="mt-2.5 flex min-h-12 w-full items-center justify-center rounded-2xl bg-accent px-4 font-display font-bold text-white">
                {idx + 1 >= QUIZ.length
                  ? L(lang, "شوف النتيجة", "See the result")
                  : L(lang, "السؤال اللي بعده", "Next question")}
              </button>
            </div>
          )}
        </div>
      )}
      {done && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang,
              `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, QUIZ.length)}`,
              `You scored ${score} of ${QUIZ.length}`)}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(lang,
                      `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`,
                      `You earned ${awarded} points, added to your total.`)
                  : L(lang, "مفيش نقاط المرة دي — جرّب تاني.", "No points this time — try again.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(lang,
                  "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.",
                  "Sign in so correct answers turn into points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {L(lang, "اختبار جديد", "New quiz")}
          </button>
        </div>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Screen shell — stations + challenges + badge.
// ------------------------------------------------------------------
export function PodcastWorkshopScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<PodcastStore>(() => loadStore());
  const [openCard, setOpenCard] = useState<number | null>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);

  const update = (fn: (s: PodcastStore) => PodcastStore) => {
    setStore((prev) => {
      const next = fn(prev);
      if (next !== prev) saveStore(next);
      return next;
    });
  };
  const setDraft = (fn: (d: Draft) => Draft) => {
    update((s) => {
      const draft = fn(s.draft);
      const plannedNow = draft.show.trim().length >= 2 &&
        draft.title.trim().length >= 4 &&
        draft.segments.filter((x) => x.on).length >= 3;
      return {
        ...s, draft,
        planned: s.planned || plannedNow,
        scriptWordsBest: Math.max(s.scriptWordsBest, wordCount(draft.script)),
      };
    });
  };

  const doneCount = useMemo(
    () => CHALLENGES.filter((c) => c.done(store)).length, [store]);
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Podcast className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "ورشة إنتاج بودكاست", "Podcast Production Workshop")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang,
              "استوديو بودكاست كامل في جيبك: خطّط حلقتك بفقراتها ودقايقها، اكتب السكربت واقرأه من الملقّن، وبعدين سجّل بصوتك الحقيقي مع مقدمة موسيقية ومؤثرات بتتسجل جوه الحلقة نفسها. حلقاتك بتتحفظ في مكتبة على جهازك تسمعها وتنزّلها أي وقت. خلّص التحديات الستة واكسب شارة «صانع البودكاست».",
              "A full podcast studio in your pocket: plan your episode with segments and minutes, write the script and read it from the teleprompter, then record with your real voice plus an intro jingle and effects captured inside the episode itself. Your episodes save to a library on your device to play and download any time. Finish all six challenges and earn the “Podcast Creator” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Target className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">
              {fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}
            </span>
          </div>
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink"
              style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang,
                "شارة «صانع البودكاست» — خلّصت التحديات الستة كلها!",
                "The “Podcast Creator” badge — you finished all six challenges!")}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><Radio className="h-3.5 w-3.5" /> {L(lang, "تخطيط فقرات", "Segment planning")}</span>
            <span className="flex items-center gap-1"><FileText className="h-3.5 w-3.5" /> {L(lang, "سكربت وملقّن", "Script & teleprompter")}</span>
            <span className="flex items-center gap-1"><Mic className="h-3.5 w-3.5" /> {L(lang, "تسجيل حقيقي", "Real recording")}</span>
            <span className="flex items-center gap-1"><Music className="h-3.5 w-3.5" /> {L(lang, "مقدمات ومؤثرات", "Jingles & effects")}</span>
            <span className="flex items-center gap-1"><Library className="h-3.5 w-3.5" /> {L(lang, "مكتبة حلقات", "Episode library")}</span>
            <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {L(lang, "١٣٠ كلمة ≈ دقيقة", "130 words ≈ 1 minute")}</span>
          </p>
        </section>

        <PlanStation lang={lang} draft={store.draft} setDraft={setDraft} />
        <ScriptStation lang={lang} draft={store.draft} setDraft={setDraft}
          onWords={(w) => update((s) =>
            w > s.scriptWordsBest ? { ...s, scriptWordsBest: w } : s)} />
        <StudioStation lang={lang} draft={store.draft}
          onIntro={() => update((s) => (s.introPlayed ? s : { ...s, introPlayed: true }))}
          onSfx={(id) => update((s) =>
            s.sfxUsed.includes(id) ? s : { ...s, sfxUsed: [...s.sfxUsed, id] })}
          onSaveEpisode={async (ep, blob) => {
            const stored = await idbPut(ep.id, blob);
            update((s) => ({
              ...s,
              episodes: [{ ...ep, hasAudio: stored }, ...s.episodes],
              recorded: s.recorded || ep.durationSec >= 30,
            }));
            return stored;
          }} />
        <LibraryStation lang={lang} episodes={store.episodes}
          onTogglePublished={(id) => update((s) => ({
            ...s,
            episodes: s.episodes.map((e) =>
              e.id === id ? { ...e, published: !e.published } : e),
          }))}
          onDelete={(id) => {
            void idbDelete(id);
            update((s) => ({ ...s, episodes: s.episodes.filter((e) => e.id !== id) }));
          }} />

        <StationShell icon={<BookOpen className="h-5 w-5" />}
          title={L(lang, "بطاقات التعلّم", "Learn Cards")}>
          <div className="mt-3 grid gap-2.5">
            {LEARN_CARDS.map((c, i) => {
              const read = store.cardsRead.includes(i);
              const open = openCard === i;
              return (
                <div key={c.en} className="rounded-2xl border border-line bg-bg">
                  <button type="button" aria-expanded={open}
                    onClick={() => {
                      setOpenCard(open ? null : i);
                      if (!read) update((s) =>
                        s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] });
                    }}
                    className="flex min-h-12 w-full items-center gap-2 px-3.5 py-2.5 text-start">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                      style={{
                        background: read ? "var(--good-soft)" : "var(--surface-2)",
                        color: read ? "var(--good)" : "var(--dim)",
                      }}>
                      {read ? <Check className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />}
                    </span>
                    <span className="flex-1 font-display text-sm font-bold text-ink">
                      {L(lang, c.ar, c.en)}
                    </span>
                  </button>
                  {open && (
                    <p className="pop-in px-3.5 pb-3.5 text-sm leading-relaxed text-dim">
                      {L(lang, c.bAr, c.bEn)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </StationShell>

        <FinalQuiz lang={lang} token={token}
          onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

        <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Trophy className="h-5 w-5 text-accent" />
            {L(lang, "التحديات", "Challenges")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {CHALLENGES.map((c) => {
              const done = c.done(store);
              return (
                <li key={c.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: done ? "var(--good-soft)" : "var(--surface-2)",
                      color: done ? "var(--good)" : "var(--dim)",
                    }}>
                    {done ? <Check className="h-4 w-4" /> : <Target className="h-4 w-4" />}
                  </span>
                  <span className="flex-1 text-sm font-bold text-ink">{L(lang, c.ar, c.en)}</span>
                  <span className="shrink-0 font-display text-sm font-black text-dim" dir="ltr">
                    {lang === "ar" ? arDigits(c.progress(store)) : c.progress(store)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(lang,
                "صوتك ملكك: التسجيلات بتفضل على جهازك ومش بتترفع في أي حتة، ومسودة السكربت وتقدّمك محفوظين على الجهاز برضه. لو غيّرت الموبايل، نزّل ملفات حلقاتك الأول عشان تفضل معاك.",
                "Your voice is yours: recordings stay on your device and are never uploaded anywhere, and your script draft and progress are stored on the device too. If you change phones, download your episode files first so they stay with you.")}
            </span>
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
            <Headphones className="h-3.5 w-3.5" />
            {L(lang,
              "نصيحة: سجّل ١٠ ثواني تجريبية واسمعها بسماعات قبل الحلقة الكاملة — هتلقط أي دوشة بدري.",
              "Tip: record 10 test seconds and listen on headphones before the full episode — you'll catch any noise early.")}
          </p>
        </section>
      </div>
    </main>
  );
}
