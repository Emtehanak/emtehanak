// Settings-plus-2 + Admin-plus-2 (2026-12-29, second wave): 10 more
// settings powers and 10 more admin powers, stronger than wave one, in
// the same legendary world system (gradient world heroes, icon
// medallions, ≤8 choices per card), AR/EN, both editions. Settings
// prefs live on the device keyed by account and are applied app-wide by
// PlusRuntime2; admin data/actions go through the admin-guarded
// adminCommandCenter / adminOpsAction actions (and their static-edition
// mirrors), never around them.
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlarmClockCheck, Award, BellRing, BrainCircuit, CalendarRange, Crown,
  Download, Eye, FlaskConical, Flame, GraduationCap, HeartPulse, Languages,
  LayoutDashboard, Megaphone, Palette, PiggyBank, Radar, Share2, Shield,
  ShieldAlert, Sparkles, Swords, Trash2, Trophy, UserRoundX, Users, Volume2, X,
} from "lucide-react";
import { api } from "./api";
import { GRADE_SUBJECTS, gradeName, subjectName, t, type Lang } from "./i18n";
import { BADGE_DEFS, levelOf, localToday } from "./Games";
import { PlusCard, Toggle, GRADES, btnCls, inputCls } from "./SettingsAdminPlus";
import { isStaticEdition } from "./edition";

// ---------------- prefs ----------------

export interface PlanItem { date: string; subject: string; minutes: number; questions: number; done: boolean }
export interface ExamItem { id: number; subject: string; date: string; title: string }
export interface Plus2Prefs {
  planMinutes: number; plan: PlanItem[]; planMadeAt: number;
  exams: ExamItem[];
  shields: number; shieldAuto: boolean; frozenDates: string[]; claimedMilestones: number[];
  banner: string; frame: string; bannerTitle: string;
  notifCats: Record<string, boolean>; quietFrom: string; quietTo: string; digest: boolean;
  immersionOn: boolean; immersionLang: string; immersionDone: string[];
  breakOn: boolean; breakEvery: number; breaksTaken: number; lastBreakAt: number;
  showcase: string[];
  shareTheme: string; shareStats: string[];
  offlinePacks: Record<string, { at: number; size: number; questions: number }>;
}
export const NOTIF_CATS = ["challenge", "tournament", "reward", "quest", "friend", "team", "season", "certificate", "announcement"] as const;
export const PLUS2_DEFAULTS: Plus2Prefs = {
  planMinutes: 45, plan: [], planMadeAt: 0, exams: [],
  shields: 1, shieldAuto: true, frozenDates: [], claimedMilestones: [],
  banner: "royal", frame: "gold", bannerTitle: "",
  notifCats: Object.fromEntries(NOTIF_CATS.map((c) => [c, true])),
  quietFrom: "22:00", quietTo: "07:00", digest: false,
  immersionOn: false, immersionLang: "en", immersionDone: [],
  breakOn: false, breakEvery: 30, breaksTaken: 0, lastBreakAt: 0,
  showcase: [], shareTheme: "royal", shareStats: ["points", "streak", "accuracy", "exams"],
  offlinePacks: {},
};
const plus2Key = (userId: number) => `emtehanak.plus2.${userId || "guest"}`;
export function loadPlus2(userId: number): Plus2Prefs {
  try {
    const raw = localStorage.getItem(plus2Key(userId));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Plus2Prefs>;
      return { ...PLUS2_DEFAULTS, ...parsed, notifCats: { ...PLUS2_DEFAULTS.notifCats, ...(parsed.notifCats ?? {}) } };
    }
  } catch { /* defaults */ }
  return { ...PLUS2_DEFAULTS };
}
export function savePlus2(userId: number, prefs: Plus2Prefs): void {
  try { localStorage.setItem(plus2Key(userId), JSON.stringify(prefs)); } catch { /* full */ }
}
/** Notification-center preferences for one account (used by Notifications.tsx). */
export function notifCatsFor(userId: number): Record<string, boolean> {
  return loadPlus2(userId).notifCats;
}
export const BANNERS: Record<string, { ar: string; en: string; css: string }> = {
  royal: { ar: "ملكي", en: "Royal", css: "linear-gradient(135deg,#312e81,#7c3aed 55%,#db2777)" },
  nile: { ar: "النيل", en: "Nile", css: "linear-gradient(135deg,#0f766e,#0891b2 60%,#2563eb)" },
  gold: { ar: "ذهبي", en: "Golden", css: "linear-gradient(135deg,#92400e,#f59e0b 60%,#facc15)" },
  pharaoh: { ar: "فرعوني", en: "Pharaoh", css: "linear-gradient(135deg,#450a0a,#b45309 55%,#78350f)" },
  space: { ar: "فضائي", en: "Space", css: "linear-gradient(135deg,#020617,#1e3a8a 60%,#6d28d9)" },
  garden: { ar: "حديقة", en: "Garden", css: "linear-gradient(135deg,#14532d,#059669 60%,#84cc16)" },
};
export const FRAMES: Record<string, { ar: string; en: string; ring: string }> = {
  gold: { ar: "ذهبي", en: "Gold", ring: "0 0 0 4px #f59e0b, 0 0 18px rgba(245,158,11,.65)" },
  diamond: { ar: "ماسي", en: "Diamond", ring: "0 0 0 4px #22d3ee, 0 0 18px rgba(34,211,238,.65)" },
  royal: { ar: "ملكي", en: "Royal", ring: "0 0 0 4px #a78bfa, 0 0 18px rgba(167,139,250,.65)" },
  fire: { ar: "ناري", en: "Fire", ring: "0 0 0 4px #f97316, 0 0 18px rgba(249,115,22,.7)" },
};

// ---------------- language immersion phrases ----------------

interface Phrase { text: string; ar: string; en: string }
export const IMMERSION: Record<string, { ar: string; en: string; voice: string; phrases: Phrase[] }> = {
  en: { ar: "الإنجليزية", en: "English", voice: "en-US", phrases: [
    { text: "Knowledge is power", ar: "المعرفة قوة", en: "Knowledge is power" },
    { text: "Practice makes perfect", ar: "التدريب يصنع الإتقان", en: "Practice makes perfect" },
    { text: "Never give up", ar: "لا تستسلم أبدًا", en: "Never give up" },
    { text: "Time is precious", ar: "الوقت ثمين", en: "Time is precious" },
    { text: "Believe in yourself", ar: "آمن بنفسك", en: "Believe in yourself" },
    { text: "Step by step", ar: "خطوة بخطوة", en: "Step by step" },
    { text: "Well done, champion", ar: "أحسنت يا بطل", en: "Well done, champion" },
  ] },
  fr: { ar: "الفرنسية", en: "French", voice: "fr-FR", phrases: [
    { text: "Le savoir est un pouvoir", ar: "المعرفة قوة", en: "Knowledge is power" },
    { text: "Petit à petit", ar: "خطوة بخطوة", en: "Step by step" },
    { text: "Ne lâche rien", ar: "لا تستسلم", en: "Never give up" },
    { text: "Le temps est précieux", ar: "الوقت ثمين", en: "Time is precious" },
    { text: "Crois en toi", ar: "آمن بنفسك", en: "Believe in yourself" },
    { text: "Bravo, champion", ar: "أحسنت يا بطل", en: "Well done, champion" },
    { text: "La pratique rend parfait", ar: "التدريب يصنع الإتقان", en: "Practice makes perfect" },
  ] },
  de: { ar: "الألمانية", en: "German", voice: "de-DE", phrases: [
    { text: "Wissen ist Macht", ar: "المعرفة قوة", en: "Knowledge is power" },
    { text: "Schritt für Schritt", ar: "خطوة بخطوة", en: "Step by step" },
    { text: "Gib niemals auf", ar: "لا تستسلم أبدًا", en: "Never give up" },
    { text: "Zeit ist kostbar", ar: "الوقت ثمين", en: "Time is precious" },
    { text: "Glaube an dich", ar: "آمن بنفسك", en: "Believe in yourself" },
    { text: "Gut gemacht, Champion", ar: "أحسنت يا بطل", en: "Well done, champion" },
    { text: "Übung macht den Meister", ar: "التدريب يصنع الإتقان", en: "Practice makes perfect" },
  ] },
  es: { ar: "الإسبانية", en: "Spanish", voice: "es-ES", phrases: [
    { text: "El conocimiento es poder", ar: "المعرفة قوة", en: "Knowledge is power" },
    { text: "Paso a paso", ar: "خطوة بخطوة", en: "Step by step" },
    { text: "Nunca te rindas", ar: "لا تستسلم أبدًا", en: "Never give up" },
    { text: "El tiempo es oro", ar: "الوقت ذهب", en: "Time is gold" },
    { text: "Cree en ti", ar: "آمن بنفسك", en: "Believe in yourself" },
    { text: "Muy bien, campeón", ar: "أحسنت يا بطل", en: "Well done, champion" },
    { text: "La práctica hace al maestro", ar: "التدريب يصنع الإتقان", en: "Practice makes perfect" },
  ] },
  it: { ar: "الإيطالية", en: "Italian", voice: "it-IT", phrases: [
    { text: "La conoscenza è potere", ar: "المعرفة قوة", en: "Knowledge is power" },
    { text: "Passo dopo passo", ar: "خطوة بخطوة", en: "Step by step" },
    { text: "Non arrenderti mai", ar: "لا تستسلم أبدًا", en: "Never give up" },
    { text: "Il tempo è prezioso", ar: "الوقت ثمين", en: "Time is precious" },
    { text: "Credi in te stesso", ar: "آمن بنفسك", en: "Believe in yourself" },
    { text: "Bravo, campione", ar: "أحسنت يا بطل", en: "Well done, champion" },
    { text: "La pratica rende perfetti", ar: "التدريب يصنع الإتقان", en: "Practice makes perfect" },
  ] },
  pt: { ar: "البرتغالية", en: "Portuguese", voice: "pt-PT", phrases: [
    { text: "Conhecimento é poder", ar: "المعرفة قوة", en: "Knowledge is power" },
    { text: "Passo a passo", ar: "خطوة بخطوة", en: "Step by step" },
    { text: "Nunca desista", ar: "لا تستسلم أبدًا", en: "Never give up" },
    { text: "O tempo é precioso", ar: "الوقت ثمين", en: "Time is precious" },
    { text: "Acredite em você", ar: "آمن بنفسك", en: "Believe in yourself" },
    { text: "Muito bem, campeão", ar: "أحسنت يا بطل", en: "Well done, champion" },
    { text: "A prática leva à perfeição", ar: "التدريب يصنع الإتقان", en: "Practice makes perfect" },
  ] },
  ru: { ar: "الروسية", en: "Russian", voice: "ru-RU", phrases: [
    { text: "Знание — сила", ar: "المعرفة قوة", en: "Knowledge is power" },
    { text: "Шаг за шагом", ar: "خطوة بخطوة", en: "Step by step" },
    { text: "Никогда не сдавайся", ar: "لا تستسلم أبدًا", en: "Never give up" },
    { text: "Время дорого", ar: "الوقت ثمين", en: "Time is precious" },
    { text: "Верь в себя", ar: "آمن بنفسك", en: "Believe in yourself" },
    { text: "Молодец, чемпион", ar: "أحسنت يا بطل", en: "Well done, champion" },
    { text: "Практика делает совершенным", ar: "التدريب يصنع الإتقان", en: "Practice makes perfect" },
  ] },
  tr: { ar: "التركية", en: "Turkish", voice: "tr-TR", phrases: [
    { text: "Bilgi güçtür", ar: "المعرفة قوة", en: "Knowledge is power" },
    { text: "Adım adım", ar: "خطوة بخطوة", en: "Step by step" },
    { text: "Asla vazgeçme", ar: "لا تستسلم أبدًا", en: "Never give up" },
    { text: "Zaman değerlidir", ar: "الوقت ثمين", en: "Time is precious" },
    { text: "Kendine inan", ar: "آمن بنفسك", en: "Believe in yourself" },
    { text: "Aferin şampiyon", ar: "أحسنت يا بطل", en: "Well done, champion" },
    { text: "Pratik mükemmelleştirir", ar: "التدريب يصنع الإتقان", en: "Practice makes perfect" },
  ] },
  zh: { ar: "الصينية", en: "Chinese", voice: "zh-CN", phrases: [
    { text: "知识就是力量", ar: "المعرفة قوة", en: "Knowledge is power" },
    { text: "一步一步来", ar: "خطوة بخطوة", en: "Step by step" },
    { text: "永不放弃", ar: "لا تستسلم أبدًا", en: "Never give up" },
    { text: "时间宝贵", ar: "الوقت ثمين", en: "Time is precious" },
    { text: "相信自己", ar: "آمن بنفسك", en: "Believe in yourself" },
    { text: "做得好，冠军", ar: "أحسنت يا بطل", en: "Well done, champion" },
    { text: "熟能生巧", ar: "التدريب يصنع الإتقان", en: "Practice makes perfect" },
  ] },
  ko: { ar: "الكورية", en: "Korean", voice: "ko-KR", phrases: [
    { text: "지식은 힘이다", ar: "المعرفة قوة", en: "Knowledge is power" },
    { text: "한 걸음씩", ar: "خطوة بخطوة", en: "Step by step" },
    { text: "절대 포기하지 마세요", ar: "لا تستسلم أبدًا", en: "Never give up" },
    { text: "시간은 소중합니다", ar: "الوقت ثمين", en: "Time is precious" },
    { text: "자신을 믿으세요", ar: "آمن بنفسك", en: "Believe in yourself" },
    { text: "잘했어요, 챔피언", ar: "أحسنت يا بطل", en: "Well done, champion" },
    { text: "연습이 완벽을 만듭니다", ar: "التدريب يصنع الإتقان", en: "Practice makes perfect" },
  ] },
  hi: { ar: "الهندية", en: "Hindi", voice: "hi-IN", phrases: [
    { text: "ज्ञान ही शक्ति है", ar: "المعرفة قوة", en: "Knowledge is power" },
    { text: "कदम दर कदम", ar: "خطوة بخطوة", en: "Step by step" },
    { text: "कभी हार मत मानो", ar: "لا تستسلم أبدًا", en: "Never give up" },
    { text: "समय कीमती है", ar: "الوقت ثمين", en: "Time is precious" },
    { text: "खुद पर विश्वास करो", ar: "آمن بنفسك", en: "Believe in yourself" },
    { text: "शाबाश, चैंपियन", ar: "أحسنت يا بطل", en: "Well done, champion" },
    { text: "अभ्यास से निपुणता आती है", ar: "التدريب يصنع الإتقان", en: "Practice makes perfect" },
  ] },
};
function phraseOfDay(langId: string): Phrase {
  const pack = IMMERSION[langId] ?? IMMERSION.en!;
  const dayIndex = Math.floor(Date.now() / 86400000);
  return pack.phrases[dayIndex % pack.phrases.length] ?? pack.phrases[0]!;
}
function speak(text: string, voice: string): void {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch { /* device voice unavailable */ }
}
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// ---------------- runtime (break coach + immersion + A/B variant) ----------------

export function PlusRuntime2({ lang, userId }: { lang: Lang; userId: number }) {
  const ar = lang === "ar";
  const [prefs, setPrefs] = useState<Plus2Prefs>(() => loadPlus2(userId));
  const [breakDue, setBreakDue] = useState(false);
  const [breakLeft, setBreakLeft] = useState(20);
  const [immersionOpen, setImmersionOpen] = useState(false);
  const [ab, setAb] = useState<{ variant: string; title: string; body: string } | null>(null);
  const startedAt = useRef(Date.now());

  useEffect(() => { setPrefs(loadPlus2(userId)); startedAt.current = Date.now(); }, [userId]);
  // Keep runtime in sync with settings toggles (immersion/break coach)
  // without a reload.
  useEffect(() => {
    const id = window.setInterval(() => {
      const cur = loadPlus2(userId);
      setPrefs((prev) => (JSON.stringify(prev) === JSON.stringify(cur) ? prev : cur));
    }, 3000);
    return () => window.clearInterval(id);
  }, [userId]);

  // Break coach: after breakEvery minutes of continuous use, invite a
  // 20-second eye break (20-20-20 rule). Snooze pushes it 5 minutes.
  useEffect(() => {
    if (!prefs.breakOn) return;
    const tick = () => {
      const cur = loadPlus2(userId);
      setPrefs((prev) => (JSON.stringify(prev) === JSON.stringify(cur) ? prev : cur));
      const anchor = Math.max(cur.lastBreakAt, startedAt.current);
      if (Date.now() - anchor >= cur.breakEvery * 60000) setBreakDue(true);
    };
    tick();
    const id = window.setInterval(tick, 20000);
    return () => window.clearInterval(id);
  }, [prefs.breakOn, userId]);
  useEffect(() => {
    if (!breakDue) return;
    setBreakLeft(20);
    const id = window.setInterval(() => setBreakLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [breakDue]);

  // A/B announcement variant: one view counted per day per account.
  useEffect(() => {
    const seenKey = `emtehanak.ab.seen.${userId || "guest"}.${dayKey(new Date())}`;
    try {
      const cached = localStorage.getItem(seenKey);
      if (cached) {
        const parsed = JSON.parse(cached) as { variant: string; title: string; body: string } | null;
        if (parsed?.title) setAb(parsed);
        return;
      }
    } catch { /* fetch below */ }
    let cancelled = false;
    void api.getAbVariant({ userKey: String(userId || "guest") }).then((r) => {
      if (cancelled) return;
      const value = r.active ? { variant: r.variant, title: r.title, body: r.body } : null;
      try { localStorage.setItem(seenKey, JSON.stringify(value)); } catch { /* ignore */ }
      if (value) setAb(value);
    }).catch(() => { /* no test running */ });
    return () => { cancelled = true; };
  }, [userId]);

  const finishBreak = (taken: boolean) => {
    const cur = loadPlus2(userId);
    const next = {
      ...cur,
      lastBreakAt: Date.now() + (taken ? 0 : -Math.max(0, cur.breakEvery - 5) * 60000),
      breaksTaken: cur.breaksTaken + (taken ? 1 : 0),
    };
    savePlus2(userId, next);
    setPrefs(next);
    startedAt.current = Date.now();
    setBreakDue(false);
  };

  const phrase = phraseOfDay(prefs.immersionLang);
  const pack = IMMERSION[prefs.immersionLang] ?? IMMERSION.en!;
  const immersionDoneToday = prefs.immersionDone.includes(dayKey(new Date()));

  return (
    <>
      {ab && (
        <div role="status" className="mx-auto flex max-w-2xl items-center gap-2 px-3 py-2">
          <Megaphone className="h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
          <button type="button" className="min-w-0 flex-1 text-start"
            aria-label={ab.title}
            onClick={() => {
              void api.recordAbClick({ variant: ab.variant === "B" ? "B" : "A" }).catch(() => { /* counted best-effort */ });
              setAb(null);
            }}>
            <span className="block truncate text-sm font-black">{ab.title}</span>
            {ab.body && <span className="block truncate text-xs text-dim">{ab.body}</span>}
          </button>
          <button type="button" aria-label={ar ? "إغلاق الإعلان" : "Dismiss announcement"} onClick={() => setAb(null)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface2 text-dim"><X className="h-4 w-4" /></button>
        </div>
      )}
      {prefs.immersionOn && !immersionDoneToday && (
        <div className="fixed bottom-40 start-3 z-40 max-w-[78vw]">
          {immersionOpen ? (
            <div className="rounded-3xl p-4 text-white shadow-2xl" role="dialog"
              aria-label={ar ? "عبارة اليوم" : "Phrase of the day"}
              style={{ background: "linear-gradient(135deg,#312e81,#0f766e)" }}>
              <p className="text-xs font-black text-white/75">{ar ? `عبارة اليوم · ${pack.ar}` : `Phrase of the day · ${pack.en}`}</p>
              <p className="mt-1 font-display text-lg font-black" dir="auto">{phrase.text}</p>
              <p className="mt-1 text-sm text-white/85">{ar ? phrase.ar : phrase.en}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-2 text-sm font-black"
                  onClick={() => speak(phrase.text, pack.voice)}>
                  <Volume2 className="h-4 w-4" /> {ar ? "اسمعها" : "Hear it"}
                </button>
                <button type="button" className="rounded-full bg-white px-3 py-2 text-sm font-black text-indigo-900"
                  onClick={() => {
                    const cur = loadPlus2(userId);
                    const next = { ...cur, immersionDone: [...cur.immersionDone, dayKey(new Date())].slice(-60) };
                    savePlus2(userId, next); setPrefs(next); setImmersionOpen(false);
                  }}>
                  {ar ? "حفظتها ✅" : "Got it ✅"}
                </button>
                <button type="button" aria-label={ar ? "إغلاق" : "Close"} onClick={() => setImmersionOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20"><X className="h-4 w-4" /></button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setImmersionOpen(true)}
              aria-label={ar ? "افتح عبارة اليوم" : "Open phrase of the day"}
              className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-black text-white shadow-lg transition active:scale-95"
              style={{ background: "linear-gradient(135deg,#312e81,#0f766e)" }}>
              <Languages className="h-4 w-4" /> {ar ? "عبارة اليوم" : "Phrase of the day"}
            </button>
          )}
        </div>
      )}
      {breakDue && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center p-4" role="dialog" aria-modal="true"
          aria-label={ar ? "استراحة عين" : "Eye break"}
          style={{ background: "linear-gradient(160deg,rgba(7,19,49,.92),rgba(15,118,110,.92))" }}>
          <div className="w-full max-w-xs rounded-[2rem] bg-surface p-6 text-center shadow-2xl">
            <span className="icon-medallion mx-auto h-14 w-14 text-white" style={{ background: "linear-gradient(135deg,#0f766e,#0891b2)" }}>
              <Eye className="h-7 w-7" />
            </span>
            <h2 className="mt-3 font-display text-lg font-black">{ar ? "استراحة عين 👀" : "Eye break 👀"}</h2>
            <p className="mt-1 text-sm leading-relaxed text-dim">
              {ar ? "بص على حاجة بعيدة ٢٠ ثانية، وارمش كتير. عينك هتشكرك." : "Look at something far away for 20 seconds and blink often."}
            </p>
            <p className="mt-3 font-display text-4xl font-black" aria-live="polite">{breakLeft}</p>
            <button type="button" className={`${btnCls} mt-4 w-full`} disabled={breakLeft > 0}
              onClick={() => finishBreak(true)}>
              {breakLeft > 0 ? (ar ? "استنى شوية…" : "Wait a moment…") : (ar ? "خلصت الاستراحة ✅" : "Break done ✅")}
            </button>
            <button type="button" className="mt-2 w-full rounded-full border border-line px-4 py-2.5 text-sm font-black text-dim"
              onClick={() => finishBreak(false)}>
              {ar ? "أجّل ٥ دقائق" : "Snooze 5 minutes"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

// ---------------- settings-plus-2 (10 more features) ----------------

const NOTIF_LABELS: Record<string, { ar: string; en: string }> = {
  challenge: { ar: "التحديات", en: "Challenges" }, tournament: { ar: "البطولات", en: "Tournaments" },
  reward: { ar: "المكافآت", en: "Rewards" }, quest: { ar: "المهام", en: "Quests" },
  friend: { ar: "الأصدقاء", en: "Friends" }, team: { ar: "الفرق", en: "Teams" },
  season: { ar: "المواسم", en: "Seasons" }, certificate: { ar: "الشهادات", en: "Certificates" },
  announcement: { ar: "الإعلانات", en: "Announcements" },
};

export function SettingsPlus2({ lang, token, userId, userName, grade, embedded }: {
  lang: Lang; token: string | null; userId: number; userName: string; grade: string | null; embedded?: boolean;
}) {
  const ar = lang === "ar";
  const [prefs, setPrefs] = useState<Plus2Prefs>(() => loadPlus2(userId));
  const [msg, setMsg] = useState<string | null>(null);
  const [examSubject, setExamSubject] = useState("");
  const [examDate, setExamDate] = useState("");
  const [examTitle, setExamTitle] = useState("");
  const [quizPick, setQuizPick] = useState<string | null>(null);
  const [packBusy, setPackBusy] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => { setPrefs(loadPlus2(userId)); }, [userId]);
  const update = (patch: Partial<Plus2Prefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    savePlus2(userId, next);
  };
  const flash = (m: string) => { setMsg(m); window.setTimeout(() => setMsg(null), 4000); };

  const attemptsQ = useQuery({
    queryKey: ["plus2Attempts", token],
    queryFn: () => api.listAttempts({ token: token ?? undefined, limit: 100 }),
    retry: false,
  });
  const statsQ = useQuery({
    queryKey: ["plus2Stats", token],
    queryFn: () => api.getGameStats({ token: token ?? undefined, today: localToday() }),
    retry: false,
  });
  const certsQ = useQuery({
    queryKey: ["plus2Certs", token],
    queryFn: () => api.getCertificates({ token: token ?? "" }),
    enabled: !!token, retry: false,
  });
  const attempts = attemptsQ.data?.attempts ?? [];
  const subjects = useMemo(() => {
    const fromGrade = grade ? GRADE_SUBJECTS[grade] ?? [] : [];
    if (fromGrade.length) return fromGrade;
    const seen = [...new Set(attempts.map((a) => a.subject))];
    return seen.length ? seen : ["arabic", "english", "math", "science", "social"];
  }, [grade, attempts]);
  const accuracyOf = useMemo(() => {
    const map = new Map<string, { correct: number; total: number; exams: number }>();
    for (const a of attempts) {
      const cur = map.get(a.subject) ?? { correct: 0, total: 0, exams: 0 };
      cur.correct += a.correct; cur.total += a.total; cur.exams += 1;
      map.set(a.subject, cur);
    }
    return map;
  }, [attempts]);
  const overallAccuracy = attempts.length
    ? Math.round((attempts.reduce((s, a) => s + a.correct, 0) / Math.max(1, attempts.reduce((s, a) => s + a.total, 0))) * 100)
    : 0;
  const stats = statsQ.data;
  const streak = stats?.streakDays ?? 0;

  // 1 · smart study plan: weakest subjects get the most minutes.
  const generatePlan = () => {
    const weighted = subjects.map((subject) => {
      const acc = accuracyOf.get(subject);
      const accuracy = acc && acc.total > 0 ? (acc.correct / acc.total) * 100 : 35;
      return { subject, weight: Math.max(10, 115 - accuracy) };
    }).sort((a, b) => b.weight - a.weight);
    const plan: PlanItem[] = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(Date.now() + d * 86400000);
      const first = weighted[d % weighted.length]!;
      const second = weighted[(d + Math.ceil(weighted.length / 2)) % weighted.length]!;
      const firstMinutes = Math.round(prefs.planMinutes * 0.6);
      const secondMinutes = Math.max(5, prefs.planMinutes - firstMinutes);
      plan.push({ date: dayKey(date), subject: first.subject, minutes: firstMinutes, questions: Math.round(firstMinutes * 1.5), done: false });
      if (second.subject !== first.subject) {
        plan.push({ date: dayKey(date), subject: second.subject, minutes: secondMinutes, questions: Math.round(secondMinutes * 1.5), done: false });
      }
    }
    update({ plan, planMadeAt: Date.now() });
    flash(ar ? "خطتك الذكية جاهزة 🗓️ أضعف موادك واخدة وقت أكتر" : "Your smart plan is ready 🗓️ weakest subjects get more time");
  };
  const planDone = prefs.plan.filter((p) => p.done).length;

  // 3 · streak shield claim/use.
  const nextMilestone = (prefs.claimedMilestones.length + 1) * 7;
  const yesterdayKey = dayKey(new Date(Date.now() - 86400000));

  // 7 · offline pack download (full bank file on Pages; a real 200-question
  // pack sampled by the server on the hosted edition), kept in Cache Storage.
  const downloadPack = async (subject: string) => {
    if (!grade) { flash(ar ? "حدد صفك الدراسي الأول من الإعدادات" : "Set your grade first in Settings"); return; }
    const bankId = `${grade}-${subject}`;
    setPackBusy(subject);
    try {
      let questions: unknown[] = [];
      if (isStaticEdition()) {
        const res = await fetch(`banks/${bankId}.json`);
        if (!res.ok) throw new Error("bank_fetch_failed");
        questions = (await res.json()) as unknown[];
      } else {
        if (!token) throw new Error("auth_required");
        const r = await api.startExam({ token, bankId, count: 200, seed: 20261229 });
        questions = r.questions;
      }
      const body = JSON.stringify(questions);
      if ("caches" in window) {
        const cache = await caches.open("emtehanak-offline-packs");
        await cache.put(`/offline/${bankId}.json`, new Response(body, { headers: { "Content-Type": "application/json" } }));
      } else {
        localStorage.setItem(`emtehanak.offline.${bankId}`, body.slice(0, 400000));
      }
      update({ offlinePacks: { ...prefs.offlinePacks, [bankId]: { at: Date.now(), size: body.length, questions: questions.length } } });
      flash(ar ? `حزمة ${subjectName(subject, lang)} اتنزلت: ${questions.length} سؤال جاهز من غير نت 📦`
        : `${subjectName(subject, lang)} pack downloaded: ${questions.length} questions ready offline 📦`);
    } catch {
      flash(ar ? "معرفناش ننزل الحزمة — اتأكد من النت وجرّب تاني" : "Could not download the pack — check connection and retry");
    } finally { setPackBusy(null); }
  };
  const deletePack = async (bankId: string) => {
    try {
      if ("caches" in window) {
        const cache = await caches.open("emtehanak-offline-packs");
        await cache.delete(`/offline/${bankId}.json`);
      }
      localStorage.removeItem(`emtehanak.offline.${bankId}`);
    } catch { /* already gone */ }
    const next = { ...prefs.offlinePacks };
    delete next[bankId];
    update({ offlinePacks: next });
  };

  // 10 · share progress card (canvas PNG, themed by the banner studio).
  const drawShareCard = (): HTMLCanvasElement | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const W = 1000; const H = 1250;
    canvas.width = W; canvas.height = H;
    const cx = canvas.getContext("2d");
    if (!cx) return null;
    const themes: Record<string, [string, string]> = {
      royal: ["#312e81", "#db2777"], nile: ["#0f766e", "#2563eb"],
      gold: ["#92400e", "#f59e0b"], space: ["#020617", "#6d28d9"],
    };
    const [c1, c2] = themes[prefs.shareTheme] ?? themes.royal!;
    const grad = cx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, c1); grad.addColorStop(1, c2);
    cx.fillStyle = grad; cx.fillRect(0, 0, W, H);
    cx.beginPath(); cx.arc(W * 0.92, -40, 320, 0, Math.PI * 2);
    cx.fillStyle = "rgba(255,255,255,.14)"; cx.fill();
    cx.textAlign = "center";
    cx.fillStyle = "#ffffff";
    cx.font = "800 46px Cairo, Tajawal, sans-serif";
    cx.fillText(ar ? "منصة امتحانك" : "Emtehanak", W / 2, 110);
    cx.font = "800 64px Cairo, Tajawal, sans-serif";
    cx.fillText(userName || (ar ? "بطل امتحانك" : "Emtehanak champion"), W / 2, 240);
    if (prefs.bannerTitle) {
      cx.font = "700 36px Cairo, Tajawal, sans-serif";
      cx.fillStyle = "rgba(255,255,255,.88)";
      cx.fillText(prefs.bannerTitle, W / 2, 300);
    }
    const certCount = (certsQ.data?.certificates ?? []).filter((c) => c.issuedAt !== null).length;
    const allStats: Record<string, { label: string; value: string }> = {
      points: { label: ar ? "نقطة" : "Points", value: String(stats?.totalPoints ?? 0) },
      streak: { label: ar ? "يوم سلسلة" : "Day streak", value: String(streak + prefs.frozenDates.length) },
      accuracy: { label: ar ? "دقة الإجابات" : "Accuracy", value: `${overallAccuracy}%` },
      exams: { label: ar ? "امتحان" : "Exams", value: String(attemptsQ.data?.stats.exams ?? attempts.length) },
      level: { label: ar ? "المستوى" : "Level", value: String(stats ? levelOf(stats.totalPoints).level : 1) },
      certs: { label: ar ? "شهادة" : "Certificates", value: String(certCount) },
    };
    const chosen = prefs.shareStats.filter((k) => allStats[k]).slice(0, 4);
    chosen.forEach((key, i) => {
      const x = W / 2 + (i % 2 === 0 ? -210 : 210);
      const y = 430 + Math.floor(i / 2) * 240;
      cx.fillStyle = "rgba(255,255,255,.16)";
      cx.beginPath(); cx.roundRect(x - 180, y - 90, 360, 190, 36); cx.fill();
      cx.fillStyle = "#ffffff";
      cx.font = "800 72px Cairo, Tajawal, sans-serif";
      cx.fillText(allStats[key]!.value, x, y + 10);
      cx.font = "700 32px Cairo, Tajawal, sans-serif";
      cx.fillStyle = "rgba(255,255,255,.85)";
      cx.fillText(allStats[key]!.label, x, y + 62);
    });
    if (prefs.showcase.length) {
      cx.fillStyle = "#ffffff";
      cx.font = "800 34px Cairo, Tajawal, sans-serif";
      const names = prefs.showcase.map((id) => {
        const def = BADGE_DEFS.find((b) => b.id === id);
        return def ? t(lang, def.nameKey) : id;
      });
      cx.fillText(`🏆 ${names.join(" · ")}`, W / 2, 1010);
    }
    cx.font = "600 30px Cairo, Tajawal, sans-serif";
    cx.fillStyle = "rgba(255,255,255,.8)";
    cx.fillText(new Date().toLocaleDateString(ar ? "ar-EG" : "en-GB", { day: "numeric", month: "long", year: "numeric" }), W / 2, 1140);
    return canvas;
  };
  const shareCard = async () => {
    const canvas = drawShareCard();
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return;
    const file = new File([blob], "emtehanak-progress.png", { type: "image/png" });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: ar ? "تقدمي في امتحانك" : "My Emtehanak progress" });
        return;
      }
    } catch { /* fall through to download */ }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "emtehanak-progress.png"; a.click();
    URL.revokeObjectURL(url);
    flash(ar ? "بطاقة تقدمك اتنزلت 🖼️" : "Your progress card downloaded 🖼️");
  };

  const phrase = phraseOfDay(prefs.immersionLang);
  const pack = IMMERSION[prefs.immersionLang] ?? IMMERSION.en!;
  const quizOptions = useMemo(() => {
    const others = pack.phrases.filter((p) => p.text !== phrase.text).slice(0, 2);
    return [phrase, ...others].sort((a, b) => a.text.localeCompare(b.text));
  }, [pack, phrase]);
  const earnedBadges = BADGE_DEFS.filter((b) => stats?.badges.includes(b.id));
  const bannerCss = (BANNERS[prefs.banner] ?? BANNERS.royal!).css;
  const frameRing = (FRAMES[prefs.frame] ?? FRAMES.gold!).ring;
  const inQuietHours = () => {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    return prefs.quietFrom <= prefs.quietTo
      ? hhmm >= prefs.quietFrom && hhmm < prefs.quietTo
      : hhmm >= prefs.quietFrom || hhmm < prefs.quietTo;
  };

  return (
    <div className="mt-4">
      {!embedded && (<div className="interior-hero world-hero mb-4 min-h-36 rounded-[2rem] p-5 text-white"
        style={{ background: "linear-gradient(135deg,#020617,#312e81 55%,#0f766e)" }}>
        <div className="relative flex items-center gap-3">
          <span className="icon-medallion h-14 w-14 shrink-0" style={{ background: "rgba(255,255,255,.22)", border: "1px solid rgba(255,255,255,.45)" }}>
            <Sparkles className="h-7 w-7" />
          </span>
          <div>
            <h2 className="font-display text-xl font-black">{ar ? "إعدادات متقدمة ✨" : "Advanced settings ✨"}</h2>
            <p className="mt-1 text-sm text-white/85">
              {ar ? "10 ميزات أقوى: خطة مذاكرة ذكية، عدّاد امتحانات، درع سلسلة، استوديو بانر، تحكم إشعارات، انغماس لغوي، حزم أوفلاين، مدرب استراحات، واجهة إنجازات وبطاقة تقدم."
                : "10 stronger powers: smart study plan, exam countdown planner, streak shield, banner studio, notification control, language immersion, offline packs, break coach, achievement showcase and a progress card."}
            </p>
          </div>
        </div>
      </div>)}
      {msg && <p role="status" className="mb-3 rounded-2xl px-4 py-2.5 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>{msg}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {/* 1 smart study plan */}
        <PlusCard group="study" icon={<BrainCircuit className="h-5 w-5" />} tone="linear-gradient(135deg,#312e81,#7c3aed)"
          title={ar ? "١١ · خطة المذاكرة الذكية" : "11 · Smart study plan"}
          desc={ar ? "خطة ٧ أيام بتتبني من دقتك الحقيقية في كل مادة: الأضعف ياخد وقت وأسئلة أكتر." : "A 7-day plan built from your real per-subject accuracy: weaker subjects get more time and questions."}>
          <label htmlFor="plus2-plan-minutes" className="text-sm font-bold">{ar ? "دقائق كل يوم" : "Minutes per day"} · {prefs.planMinutes}</label>
          <input id="plus2-plan-minutes" type="range" aria-label={ar ? "دقائق المذاكرة اليومية" : "Daily study minutes"}
            min={15} max={180} step={15} value={prefs.planMinutes}
            onChange={(e) => update({ planMinutes: Number(e.target.value) })} className="w-full accent-[var(--accent)]" />
          <button type="button" className={btnCls} onClick={generatePlan}>
            {prefs.plan.length ? (ar ? "أعد بناء الخطة" : "Rebuild plan") : (ar ? "ابنِ خطتي" : "Build my plan")}
          </button>
          {prefs.plan.length > 0 && (
            <>
              <p className="mt-3 text-sm font-bold text-dim">
                {ar ? `أنجزت ${planDone} من ${prefs.plan.length} جلسة` : `${planDone} of ${prefs.plan.length} sessions done`}
              </p>
              <ul className="mt-2 max-h-64 space-y-1.5 overflow-y-auto pe-1">
                {prefs.plan.map((item, i) => (
                  <li key={i} className="flex items-center gap-2 rounded-2xl bg-surface2 px-3 py-2 text-sm">
                    <input type="checkbox" checked={item.done}
                      aria-label={ar ? `إنهاء جلسة ${subjectName(item.subject, lang)}` : `Finish ${subjectName(item.subject, lang)} session`}
                      onChange={() => update({ plan: prefs.plan.map((p, j) => (j === i ? { ...p, done: !p.done } : p)) })}
                      className="h-5 w-5 shrink-0 accent-[var(--accent)]" />
                    <span className={`min-w-0 flex-1 font-bold ${item.done ? "line-through opacity-60" : ""}`}>
                      {subjectName(item.subject, lang)} · {item.minutes} {ar ? "دقيقة" : "min"} · {item.questions} {ar ? "سؤال" : "questions"}
                    </span>
                    <time className="shrink-0 text-xs text-dim">
                      {new Date(`${item.date}T00:00:00`).toLocaleDateString(ar ? "ar-EG" : "en-GB", { weekday: "short", day: "numeric", month: "short" })}
                    </time>
                  </li>
                ))}
              </ul>
            </>
          )}
        </PlusCard>

        {/* 2 exam countdown planner */}
        <PlusCard group="study" icon={<CalendarRange className="h-5 w-5" />} tone="linear-gradient(135deg,#b45309,#dc2626)"
          title={ar ? "١٢ · مخطط عدّاد الامتحانات" : "12 · Exam countdown planner"}
          desc={ar ? "سجّل امتحاناتك الجاية، وهنحسبلك فاضل كام يوم وهدف أسئلة يومي على حسب دقتك." : "Register upcoming exams; we compute days left and a daily question target from your accuracy."}>
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <label htmlFor="plus2-exam-subject" className="sr-only">{ar ? "المادة" : "Subject"}</label>
              <select id="plus2-exam-subject" value={examSubject || subjects[0] || ""} onChange={(e) => setExamSubject(e.target.value)}
                className="rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink">
                {subjects.map((s) => <option key={s} value={s}>{subjectName(s, lang)}</option>)}
              </select>
              <label htmlFor="plus2-exam-date" className="sr-only">{ar ? "تاريخ الامتحان" : "Exam date"}</label>
              <input id="plus2-exam-date" type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)}
                className="rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink" />
            </div>
            <label htmlFor="plus2-exam-title" className="sr-only">{ar ? "اسم الامتحان" : "Exam title"}</label>
            <input id="plus2-exam-title" value={examTitle} maxLength={60} onChange={(e) => setExamTitle(e.target.value)}
              placeholder={ar ? "اسم الامتحان (اختياري)" : "Exam title (optional)"} className={inputCls} />
            <button type="button" className={btnCls} disabled={!examDate}
              onClick={() => {
                update({ exams: [...prefs.exams, { id: Date.now(), subject: examSubject || subjects[0] || "arabic", date: examDate, title: examTitle.trim() }].sort((a, b) => a.date.localeCompare(b.date)) });
                setExamTitle(""); setExamDate("");
                flash(ar ? "الامتحان اتسجل في العدّاد ⏳" : "Exam added to the countdown ⏳");
              }}>
              {ar ? "أضف للعدّاد" : "Add to countdown"}
            </button>
          </div>
          <ul className="mt-3 space-y-1.5">
            {prefs.exams.map((exam) => {
              const days = Math.ceil((new Date(`${exam.date}T00:00:00`).getTime() - new Date(`${dayKey(new Date())}T00:00:00`).getTime()) / 86400000);
              const acc = accuracyOf.get(exam.subject);
              const accuracy = acc && acc.total > 0 ? (acc.correct / acc.total) * 100 : 50;
              const dailyTarget = days > 0 ? Math.max(10, Math.ceil((300 * (1.6 - accuracy / 100)) / days)) : 0;
              return (
                <li key={exam.id} className="flex items-center gap-2 rounded-2xl bg-surface2 px-3 py-2.5 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block font-black">{exam.title || subjectName(exam.subject, lang)}</span>
                    <span className="block text-xs font-bold text-dim">
                      {days > 0
                        ? (ar ? `فاضل ${days} يوم · هدفك ${dailyTarget} سؤال كل يوم` : `${days} days left · target ${dailyTarget} questions/day`)
                        : days === 0 ? (ar ? "الامتحان النهاردة — بالتوفيق يا بطل 💪" : "Exam is today — good luck 💪")
                        : (ar ? "التاريخ عدى" : "Date passed")}
                    </span>
                  </span>
                  <span className="font-display text-xl font-black" style={{ color: days <= 3 && days >= 0 ? "var(--bad)" : "var(--accent)" }}>
                    {Math.max(0, days)}
                  </span>
                  <button type="button" aria-label={ar ? "حذف الامتحان" : "Delete exam"}
                    onClick={() => update({ exams: prefs.exams.filter((e) => e.id !== exam.id) })}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
            {prefs.exams.length === 0 && <li className="text-sm text-dim">{ar ? "لسه مفيش امتحانات مسجلة." : "No exams registered yet."}</li>}
          </ul>
        </PlusCard>

        {/* 3 streak shield */}
        <PlusCard group="study" icon={<Shield className="h-5 w-5" />} tone="linear-gradient(135deg,#0369a1,#0f766e)"
          title={ar ? "١٣ · درع حماية السلسلة" : "13 · Streak shield"}
          desc={ar ? "درع بيحمي سلسلة أيامك لو فاتك يوم. بتكسب درع جديد كل ٧ أيام سلسلة." : "A shield protects your day streak if you miss a day. Earn a new one every 7 streak days."}>
          <div className="flex flex-wrap items-center gap-2 text-sm font-black">
            <span className="flex items-center gap-1.5 rounded-full bg-surface2 px-3 py-2">
              <Flame className="h-4 w-4" style={{ color: "var(--gold)" }} />
              {ar ? `سلسلتك ${streak} يوم` : `Streak ${streak} days`}
              {prefs.frozenDates.length > 0 && (ar ? ` + ${prefs.frozenDates.length} محمي` : ` + ${prefs.frozenDates.length} shielded`)}
            </span>
            <span className="flex items-center gap-1.5 rounded-full bg-surface2 px-3 py-2">
              <Shield className="h-4 w-4 text-accent" /> {ar ? `دروعك ${prefs.shields}` : `Shields ${prefs.shields}`}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Toggle on={prefs.shieldAuto} label={ar ? "حماية تلقائية" : "Auto-protect"}
              onClick={() => update({ shieldAuto: !prefs.shieldAuto })} />
            <button type="button" className={btnCls} disabled={streak < nextMilestone}
              onClick={() => {
                update({ shields: prefs.shields + 1, claimedMilestones: [...prefs.claimedMilestones, nextMilestone] });
                flash(ar ? "كسبت درع جديد 🛡️" : "New shield earned 🛡️");
              }}>
              {ar ? `استلم درع ${nextMilestone} يوم` : `Claim ${nextMilestone}-day shield`}
            </button>
            <button type="button" disabled={prefs.shields <= 0 || prefs.frozenDates.includes(yesterdayKey)}
              className="rounded-full border border-line px-4 py-2.5 text-sm font-black text-accent transition active:scale-95 disabled:opacity-50"
              onClick={() => {
                update({ shields: prefs.shields - 1, frozenDates: [...prefs.frozenDates, yesterdayKey] });
                flash(ar ? "امبارح اتحمى بالدرع 🛡️ سلسلتك في أمان" : "Yesterday shielded 🛡️ your streak is safe");
              }}>
              {ar ? "احمِ امبارح بدرع" : "Shield yesterday"}
            </button>
          </div>
          <p className="mt-2 text-xs font-bold text-dim">
            {stats?.playedToday
              ? (ar ? "لعبت النهاردة — سلسلتك بتكبر 🔥" : "You played today — streak growing 🔥")
              : (ar ? "لسه ملعبتش النهاردة، العب أي لعبة عشان تحافظ على السلسلة." : "Not played yet today — play any game to keep the streak.")}
          </p>
        </PlusCard>

        {/* 4 banner studio */}
        <PlusCard group="look" icon={<Palette className="h-5 w-5" />} tone="linear-gradient(135deg,#db2777,#7c3aed)"
          title={ar ? "١٤ · استوديو بانر الملف" : "14 · Profile banner studio"}
          desc={ar ? "بانر وإطار ولقب لملفك، بيظهروا في بطاقة تقدمك والمعاينة هنا فورًا." : "A banner, frame and title for your profile, shown here and on your progress card instantly."}>
          <div className="overflow-hidden rounded-3xl p-4 text-white" style={{ background: bannerCss }}>
            <div className="flex items-center gap-3">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/25 font-display text-2xl font-black"
                style={{ boxShadow: frameRing }}>
                {(userName || "؟").trim().charAt(0)}
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-black">{userName || (ar ? "بطل امتحانك" : "Emtehanak champion")}</p>
                <p className="truncate text-sm text-white/85">{prefs.bannerTitle || (ar ? "لقبك هنا" : "Your title here")}</p>
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={ar ? "البانر" : "Banner"}>
            {Object.entries(BANNERS).map(([id, b]) => (
              <button key={id} type="button" aria-pressed={prefs.banner === id} onClick={() => update({ banner: id })}
                className="rounded-full px-3 py-1.5 text-xs font-black text-white transition active:scale-95"
                style={{ background: b.css, outline: prefs.banner === id ? "3px solid var(--accent)" : "none" }}>
                {ar ? b.ar : b.en}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={ar ? "الإطار" : "Frame"}>
            {Object.entries(FRAMES).map(([id, f]) => (
              <button key={id} type="button" aria-pressed={prefs.frame === id} onClick={() => update({ frame: id })}
                className="rounded-full px-3 py-1.5 text-xs font-black transition active:scale-95"
                style={prefs.frame === id
                  ? { background: "var(--accent)", color: "var(--on-accent)" }
                  : { background: "var(--surface2)", color: "var(--dim)" }}>
                {ar ? f.ar : f.en}
              </button>
            ))}
          </div>
          <label htmlFor="plus2-banner-title" className="mt-3 block text-sm font-bold">{ar ? "لقبك" : "Your title"}</label>
          <input id="plus2-banner-title" value={prefs.bannerTitle} maxLength={40}
            onChange={(e) => update({ bannerTitle: e.target.value })}
            placeholder={ar ? "مثال: أسطورة الرياضيات" : "e.g. Maths legend"} className={`${inputCls} mt-1`} />
        </PlusCard>

        {/* 5 notification control */}
        <PlusCard group="sound" icon={<BellRing className="h-5 w-5" />} tone="linear-gradient(135deg,#ea580c,#db2777)"
          title={ar ? "١٥ · التحكم في الإشعارات" : "15 · Notification control"}
          desc={ar ? "اختار أنواع الإشعارات اللي توصلك في مركز الإشعارات، وساعات هدوء، وملخص يومي." : "Choose which notification kinds reach your center, quiet hours, and a daily digest."}>
          <div className="flex flex-wrap gap-1.5">
            {NOTIF_CATS.map((cat) => (
              <Toggle key={cat} on={prefs.notifCats[cat] !== false}
                label={ar ? NOTIF_LABELS[cat]!.ar : NOTIF_LABELS[cat]!.en}
                onClick={() => update({ notifCats: { ...prefs.notifCats, [cat]: prefs.notifCats[cat] === false } })} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label htmlFor="plus2-quiet-from" className="text-sm font-bold">{ar ? "هدوء من" : "Quiet from"}</label>
            <input id="plus2-quiet-from" type="time" value={prefs.quietFrom}
              onChange={(e) => update({ quietFrom: e.target.value || "22:00" })}
              className="rounded-2xl border border-line bg-surface2 px-3 py-2 text-sm font-bold text-ink" />
            <label htmlFor="plus2-quiet-to" className="text-sm font-bold">{ar ? "إلى" : "to"}</label>
            <input id="plus2-quiet-to" type="time" value={prefs.quietTo}
              onChange={(e) => update({ quietTo: e.target.value || "07:00" })}
              className="rounded-2xl border border-line bg-surface2 px-3 py-2 text-sm font-bold text-ink" />
            <Toggle on={prefs.digest} label={ar ? "ملخص يومي" : "Daily digest"}
              onClick={() => update({ digest: !prefs.digest })} />
          </div>
          <button type="button" className={`${btnCls} mt-3`}
            onClick={async () => {
              if (inQuietHours()) { flash(ar ? "دلوقتي في ساعات الهدوء — الإشعار اتأجل 🌙" : "Quiet hours now — notification postponed 🌙"); return; }
              try {
                if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission();
                if ("Notification" in window && Notification.permission === "granted") {
                  new Notification(ar ? "منصة امتحانك" : "Emtehanak", { body: ar ? "إشعاراتك شغالة تمام 🔔" : "Your notifications work 🔔" });
                }
              } catch { /* in-app message below */ }
              flash(ar ? "إشعاراتك شغالة تمام 🔔" : "Your notifications work 🔔");
            }}>
            {ar ? "جرّب إشعار" : "Test a notification"}
          </button>
          {prefs.digest && (
            <p className="mt-2 text-sm font-bold text-dim">
              {ar ? `ملخص النهاردة: ${attempts.filter((a) => dayKey(new Date(a.createdAt)) === dayKey(new Date())).length} امتحان · سلسلة ${streak} يوم · دقة ${overallAccuracy}٪`
                : `Today's digest: ${attempts.filter((a) => dayKey(new Date(a.createdAt)) === dayKey(new Date())).length} exams · ${streak}-day streak · ${overallAccuracy}% accuracy`}
            </p>
          )}
        </PlusCard>

        {/* 6 language immersion */}
        <PlusCard group="sound" icon={<Languages className="h-5 w-5" />} tone="linear-gradient(135deg,#2563eb,#0891b2)"
          title={ar ? "١٦ · وضع الانغماس اللغوي" : "16 · Language immersion mode"}
          desc={ar ? "عبارة يومية بلغة من اختيارك بتظهرلك في الموقع، تسمعها وتحفظها وتختبر نفسك فيها." : "A daily phrase in your chosen language appears across the site — hear it, learn it, quiz yourself."}>
          <div className="flex flex-wrap items-center gap-2">
            <Toggle on={prefs.immersionOn} label={ar ? "الانغماس" : "Immersion"}
              onClick={() => update({ immersionOn: !prefs.immersionOn })} />
            <label htmlFor="plus2-immersion-lang" className="sr-only">{ar ? "لغة الانغماس" : "Immersion language"}</label>
            <select id="plus2-immersion-lang" value={prefs.immersionLang}
              onChange={(e) => { update({ immersionLang: e.target.value }); setQuizPick(null); }}
              className="rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink">
              {Object.entries(IMMERSION).map(([id, p]) => (
                <option key={id} value={id}>{ar ? p.ar : p.en}</option>
              ))}
            </select>
            <span className="text-sm font-bold text-dim">
              {ar ? `حفظت ${prefs.immersionDone.length} عبارة` : `${prefs.immersionDone.length} phrases learned`}
            </span>
          </div>
          <div className="mt-3 rounded-2xl bg-surface2 px-3 py-2.5">
            <p className="font-display text-base font-black" dir="auto">{phrase.text}</p>
            <p className="mt-0.5 text-sm text-dim">{ar ? phrase.ar : phrase.en}</p>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={btnCls} onClick={() => speak(phrase.text, pack.voice)}>
              <Volume2 className="me-1 inline h-4 w-4" />{ar ? "اسمعها" : "Hear it"}
            </button>
          </div>
          <p className="mt-3 text-sm font-bold">{ar ? "اختبر نفسك: معنى العبارة إيه؟" : "Quiz: what does it mean?"}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {quizOptions.map((opt) => {
              const label = ar ? opt.ar : opt.en;
              const correct = opt.text === phrase.text;
              return (
                <button key={opt.text} type="button" aria-pressed={quizPick === opt.text}
                  onClick={() => setQuizPick(opt.text)}
                  className="rounded-full px-3 py-2 text-sm font-black transition active:scale-95"
                  style={quizPick === opt.text
                    ? { background: correct ? "var(--good)" : "var(--bad)", color: "#fff" }
                    : { background: "var(--surface2)", color: "var(--dim)" }}>
                  {label}
                </button>
              );
            })}
          </div>
          {quizPick && (
            <p role="status" className="mt-2 text-sm font-black" style={{ color: quizPick === phrase.text ? "var(--good)" : "var(--bad)" }}>
              {quizPick === phrase.text ? (ar ? "صح يا بطل 🎉" : "Correct 🎉") : (ar ? "غلط — جرّب تاني" : "Not quite — try again")}
            </p>
          )}
        </PlusCard>

        {/* 7 offline packs */}
        <PlusCard group="data" icon={<Download className="h-5 w-5" />} tone="linear-gradient(135deg,#475569,#0f766e)"
          title={ar ? "١٧ · حزم المواد أوفلاين" : "17 · Offline subject packs"}
          desc={ar ? "نزّل أسئلة مادة كاملة على جهازك وذاكر من غير نت. الحزم بتتحفظ في ذاكرة المتصفح." : "Download a subject's questions to your device and study with no connection. Packs live in browser cache."}>
          {!grade && <p className="mb-2 text-sm font-bold" style={{ color: "var(--bad)" }}>
            {ar ? "حدد صفك الدراسي من الإعدادات عشان تنزل حزم موادك." : "Set your grade in Settings to download your subject packs."}
          </p>}
          <ul className="space-y-1.5">
            {subjects.map((subject) => {
              const bankId = grade ? `${grade}-${subject}` : "";
              const packInfo = bankId ? prefs.offlinePacks[bankId] : undefined;
              return (
                <li key={subject} className="flex items-center gap-2 rounded-2xl bg-surface2 px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block font-black">{subjectName(subject, lang)}</span>
                    <span className="block text-xs font-bold text-dim">
                      {packInfo
                        ? (ar ? `${packInfo.questions} سؤال · ${(packInfo.size / 1024).toFixed(0)} كيلوبايت · ${new Date(packInfo.at).toLocaleDateString("ar-EG")}`
                          : `${packInfo.questions} questions · ${(packInfo.size / 1024).toFixed(0)} KB · ${new Date(packInfo.at).toLocaleDateString("en-GB")}`)
                        : (ar ? "مش منزلة" : "Not downloaded")}
                    </span>
                  </span>
                  {packInfo ? (
                    <button type="button" aria-label={ar ? `حذف حزمة ${subjectName(subject, lang)}` : `Delete ${subjectName(subject, lang)} pack`}
                      onClick={() => void deletePack(bankId)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : (
                    <button type="button" disabled={!grade || packBusy === subject}
                      onClick={() => void downloadPack(subject)}
                      className="shrink-0 rounded-full bg-accent px-3.5 py-2 text-sm font-black text-white transition active:scale-95 disabled:opacity-50">
                      {packBusy === subject ? (ar ? "بينزل…" : "Downloading…") : (ar ? "نزّل" : "Download")}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </PlusCard>

        {/* 8 break coach */}
        <PlusCard group="study" icon={<Eye className="h-5 w-5" />} tone="linear-gradient(135deg,#0f766e,#65a30d)"
          title={ar ? "١٨ · مدرب استراحات الشاشة" : "18 · Screen-time break coach"}
          desc={ar ? "كل فترة استخدام متواصل، هنفكرك باستراحة عين ٢٠ ثانية بقاعدة ٢٠-٢٠-٢٠." : "After continuous use, we remind you of a 20-second eye break (the 20-20-20 rule)."}>
          <div className="flex flex-wrap items-center gap-2">
            <Toggle on={prefs.breakOn} label={ar ? "المدرب" : "Coach"}
              onClick={() => update({ breakOn: !prefs.breakOn, lastBreakAt: Date.now() })} />
            {[20, 30, 45, 60].map((m) => (
              <button key={m} type="button" aria-pressed={prefs.breakEvery === m}
                onClick={() => update({ breakEvery: m })}
                className="rounded-full px-3 py-1.5 text-xs font-black transition active:scale-95"
                style={prefs.breakEvery === m
                  ? { background: "var(--accent)", color: "var(--on-accent)" }
                  : { background: "var(--surface2)", color: "var(--dim)" }}>
                {ar ? `كل ${m} دقيقة` : `Every ${m} min`}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm font-bold text-dim">
            {ar ? `استراحات أخدتها: ${prefs.breaksTaken}` : `Breaks taken: ${prefs.breaksTaken}`}
            {prefs.lastBreakAt > 0 && (ar
              ? ` · آخر استراحة ${new Date(prefs.lastBreakAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}`
              : ` · last at ${new Date(prefs.lastBreakAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`)}
          </p>
        </PlusCard>

        {/* 9 achievement showcase */}
        <PlusCard group="look" icon={<Award className="h-5 w-5" />} tone="linear-gradient(135deg,#b45309,#f59e0b)"
          title={ar ? "١٩ · واجهة إنجازاتي" : "19 · Achievement showcase"}
          desc={ar ? "اختار لحد ٣ شارات كسبتها تعرضهم في واجهة ملفك وبطاقة تقدمك." : "Pick up to 3 earned badges to showcase on your profile card."}>
          {earnedBadges.length === 0 ? (
            <p className="text-sm text-dim">{ar ? "لسه مكسبتش شارات — العب لعبة أو اخلص امتحان وهتظهر هنا." : "No badges yet — play a game or finish an exam and they appear here."}</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {earnedBadges.map((b) => {
                const picked = prefs.showcase.includes(b.id);
                return (
                  <button key={b.id} type="button" aria-pressed={picked}
                    onClick={() => {
                      if (picked) update({ showcase: prefs.showcase.filter((x) => x !== b.id) });
                      else if (prefs.showcase.length < 3) update({ showcase: [...prefs.showcase, b.id] });
                      else flash(ar ? "الواجهة بتاخد ٣ شارات بس" : "Showcase holds 3 badges max");
                    }}
                    className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-black transition active:scale-95"
                    style={picked
                      ? { background: "var(--gold)", color: "#fff" }
                      : { background: "var(--gold-soft)", color: "var(--gold)" }}>
                    <b.icon className="h-4 w-4" /> {t(lang, b.nameKey)}
                  </button>
                );
              })}
            </div>
          )}
          {prefs.showcase.length > 0 && (
            <div className="mt-3 rounded-3xl p-4 text-white" style={{ background: bannerCss }}>
              <p className="text-xs font-black text-white/75">{ar ? "واجهتك" : "Your showcase"}</p>
              <p className="mt-1 font-display text-base font-black">
                🏆 {prefs.showcase.map((id) => {
                  const def = BADGE_DEFS.find((b) => b.id === id);
                  return def ? t(lang, def.nameKey) : id;
                }).join(" · ")}
              </p>
            </div>
          )}
        </PlusCard>

        {/* 10 share progress card */}
        <PlusCard group="look" icon={<Share2 className="h-5 w-5" />} tone="linear-gradient(135deg,#7c3aed,#2563eb)"
          title={ar ? "٢٠ · بطاقة تقدمي للمشاركة" : "20 · Share my progress card"}
          desc={ar ? "بطاقة صورة بأرقامك الحقيقية وشاراتك ولقبك — اختار الثيم والإحصائيات وشاركها." : "An image card with your real numbers, badges and title — pick theme and stats, then share."}>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={ar ? "ثيم البطاقة" : "Card theme"}>
            {[["royal", ar ? "ملكي" : "Royal"], ["nile", ar ? "النيل" : "Nile"], ["gold", ar ? "ذهبي" : "Golden"], ["space", ar ? "فضائي" : "Space"]].map(([id, label]) => (
              <button key={id} type="button" aria-pressed={prefs.shareTheme === id}
                onClick={() => update({ shareTheme: id! })}
                className="rounded-full px-3 py-1.5 text-xs font-black transition active:scale-95"
                style={prefs.shareTheme === id
                  ? { background: "var(--accent)", color: "var(--on-accent)" }
                  : { background: "var(--surface2)", color: "var(--dim)" }}>
                {label}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={ar ? "إحصائيات البطاقة" : "Card stats"}>
            {[["points", ar ? "النقاط" : "Points"], ["streak", ar ? "السلسلة" : "Streak"], ["accuracy", ar ? "الدقة" : "Accuracy"],
              ["exams", ar ? "الامتحانات" : "Exams"], ["level", ar ? "المستوى" : "Level"], ["certs", ar ? "الشهادات" : "Certificates"]].map(([id, label]) => {
              const picked = prefs.shareStats.includes(id!);
              return (
                <button key={id} type="button" aria-pressed={picked}
                  onClick={() => {
                    if (picked) update({ shareStats: prefs.shareStats.filter((x) => x !== id) });
                    else if (prefs.shareStats.length < 4) update({ shareStats: [...prefs.shareStats, id!] });
                    else flash(ar ? "البطاقة بتاخد ٤ إحصائيات بس" : "Card holds 4 stats max");
                  }}
                  className="rounded-full px-3 py-1.5 text-xs font-black transition active:scale-95"
                  style={picked
                    ? { background: "var(--accent)", color: "var(--on-accent)" }
                    : { background: "var(--surface2)", color: "var(--dim)" }}>
                  {label}
                </button>
              );
            })}
          </div>
          <canvas ref={canvasRef} className="mt-3 w-full max-w-[240px] rounded-3xl shadow-lg" aria-label={ar ? "معاينة بطاقة التقدم" : "Progress card preview"} />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnCls} onClick={() => { drawShareCard(); flash(ar ? "المعاينة اتحدثت 🖼️" : "Preview updated 🖼️"); }}>
              {ar ? "معاينة" : "Preview"}
            </button>
            <button type="button" className={btnCls} onClick={() => void shareCard()}>
              <Share2 className="me-1 inline h-4 w-4" />{ar ? "شارك / نزّل البطاقة" : "Share / download card"}
            </button>
          </div>
        </PlusCard>
      </div>
    </div>
  );
}

// ---------------- admin-plus-2 (10 more powers) ----------------

type OpsRow = Record<string, string | number | boolean | null>;
const n = (v: string | number | boolean | null | undefined): number => (typeof v === "number" ? v : 0);
const s = (v: string | number | boolean | null | undefined): string => (typeof v === "string" ? v : "");

export function AdminPlus2({ lang, token, embedded }: { lang: Lang; token: string; embedded?: boolean }) {
  const ar = lang === "ar";
  const queryClient = useQueryClient();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [tTitle, setTTitle] = useState("");
  const [tGrade, setTGrade] = useState("");
  const [tSubject, setTSubject] = useState("");
  const [tPrize, setTPrize] = useState("300");
  const [tHours, setTHours] = useState("48");
  const [rebalanceAmount, setRebalanceAmount] = useState("50");
  const [abA, setAbA] = useState("");
  const [abB, setAbB] = useState("");
  const [abBodyA, setAbBodyA] = useState("");
  const [abBodyB, setAbBodyB] = useState("");
  const [groupName, setGroupName] = useState("");
  const [groupSchool, setGroupSchool] = useState("");
  const [groupGrade, setGroupGrade] = useState("");
  const [memberPick, setMemberPick] = useState<Record<string, string>>({});
  const [backupLabel, setBackupLabel] = useState("");
  const [gapGrade, setGapGrade] = useState("sec3");

  const centerQ = useQuery({
    queryKey: ["adminCommandCenter", token],
    queryFn: () => api.adminCommandCenter({ token }),
    refetchInterval: 30000, retry: false,
  });
  const d = centerQ.data;
  const flash = (ok: boolean, text: string) => { setMsg({ ok, text }); window.setTimeout(() => setMsg(null), 5000); };
  const opsM = useMutation({
    mutationFn: async (args: { op: string; payload: Record<string, unknown>; doneAr: string; doneEn: string }) =>
      await api.adminOpsAction({
        token,
        op: args.op as "tournament_start",
        payload: JSON.stringify(args.payload),
      }),
    onSuccess: (r, args) => {
      flash(r.ok, r.ok ? `${ar ? args.doneAr : args.doneEn} (${r.affected})` : (ar ? "العملية اترفضت" : "Operation denied"));
      void queryClient.invalidateQueries({ queryKey: ["adminCommandCenter"] });
      void queryClient.invalidateQueries({ queryKey: ["adminInsights"] });
      void queryClient.invalidateQueries({ queryKey: ["platformBanner"] });
    },
    onError: () => flash(false, ar ? "حصل خطأ، جرّب تاني" : "Something failed, try again"),
  });
  const run = (op: string, payload: Record<string, unknown>, doneAr: string, doneEn: string) =>
    opsM.mutate({ op, payload, doneAr, doneEn });

  if (centerQ.isPending) return <p className="mt-4 py-8 text-center text-sm font-bold text-dim">{ar ? "بيحمّل مركز القيادة…" : "Loading command center…"}</p>;
  if (!d?.isAdmin) return null;

  const insightText = (row: OpsRow): string => {
    const code = s(row.code); const value = n(row.value); const value2 = n(row.value2);
    const subject = s(row.subject) ? subjectName(s(row.subject), lang) : "";
    switch (code) {
      case "growth": {
        const diff = value2 > 0 ? Math.round(((value - value2) / value2) * 100) : value > 0 ? 100 : 0;
        return ar ? `نشاط الامتحانات آخر ٧ أيام: ${value} مقابل ${value2} قبلها (${diff >= 0 ? "+" : ""}${diff}٪)`
          : `Exam activity last 7 days: ${value} vs ${value2} before (${diff >= 0 ? "+" : ""}${diff}%)`;
      }
      case "weak_subject":
        return ar ? `أضعف مادة: ${subject} بدقة ${value}٪ من ${value2} امتحان — محتاجة دعم`
          : `Weakest subject: ${subject} at ${value}% accuracy over ${value2} exams — needs support`;
      case "top_subject":
        return ar ? `أكتر مادة نشاطًا: ${subject} (${value} امتحان)` : `Most active subject: ${subject} (${value} exams)`;
      case "inactive":
        return ar ? `${value} من ${value2} طالب غير نشط من ٧ أيام أو أكتر` : `${value} of ${value2} students inactive for 7+ days`;
      case "at_risk":
        return ar ? `${value} طالب في خطر التسرب — شوف كاشف الخطر تحت` : `${value} students at churn risk — see the detector below`;
      case "cheating":
        return ar ? `${value} حساب عليهم علامات غش (${value2} حدث مضاد للغش)` : `${value} accounts flagged for cheating patterns (${value2} anti-cheat events)`;
      default: return code;
    }
  };
  const reasonText = (reason: string): string => ({
    never: ar ? "مبدأش خالص" : "Never started",
    inactive: ar ? "غير نشط" : "Inactive",
    struggling: ar ? "دقة ضعيفة" : "Low accuracy",
    both: ar ? "غير نشط + دقة ضعيفة" : "Inactive + low accuracy",
  } as Record<string, string>)[reason] ?? reason;

  const matrixOf = new Map(d.matrix.map((m) => [`${s(m.grade)}|${s(m.subject)}`, m]));
  const gaps = (GRADE_SUBJECTS[gapGrade] ?? []).map((subject) => {
    const row = matrixOf.get(`${gapGrade}|${subject}`);
    return { subject, attempts: n(row?.attempts), accuracy: n(row?.accuracy) };
  }).sort((a, b) => a.attempts - b.attempts);
  const tournament = d.tournament;
  const ab = d.abTest;
  const abWinner = ab && n(ab.viewsA) + n(ab.viewsB) > 0
    ? (n(ab.clicksA) / Math.max(1, n(ab.viewsA)) >= n(ab.clicksB) / Math.max(1, n(ab.viewsB)) ? "A" : "B")
    : null;
  const health = d.health;
  const downloadBackup = (row: OpsRow) => {
    const blob = new Blob([s(row.snapshot)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `emtehanak-backup-${n(row.id)}.json`; a.click();
    URL.revokeObjectURL(url);
  };
  const exportCheating = () => {
    const csv = ["id,name,grade,cheatEvents,fastPerfect,score",
      ...d.cheating.map((c) => [n(c.id), `"${s(c.name).replace(/"/g, '""')}"`, s(c.grade), n(c.cheatEvents), n(c.fastPerfect), n(c.score)].join(","))].join("\n");
    const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = "emtehanak-cheating-report.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mt-4">
      {!embedded && (<div className="interior-hero world-hero mb-4 min-h-36 rounded-[2rem] p-5 text-white"
        style={{ background: "linear-gradient(135deg,#020617,#450a0a 55%,#312e81)" }}>
        <div className="relative flex items-center gap-3">
          <span className="icon-medallion h-14 w-14 shrink-0" style={{ background: "rgba(255,255,255,.22)", border: "1px solid rgba(255,255,255,.45)" }}>
            <LayoutDashboard className="h-7 w-7" />
          </span>
          <div>
            <h2 className="font-display text-xl font-black">{ar ? "إدارة متقدمة 👑" : "Advanced admin 👑"}</h2>
            <p className="mt-1 text-sm text-white/85">
              {ar ? "10 خواص أقوى: تقرير ذكي، كاشف تسرب، كاشف غش، بطولة حية، موازنة اقتصاد، فجوات محتوى، اختبار A/B، مجموعات مدارس، نسخ احتياطي وصحة نظام."
                : "10 stronger powers: smart report, churn detector, cheating detector, live tournament, economy balancer, content gaps, A/B test, school groups, backup/restore and system health."}
            </p>
          </div>
        </div>
      </div>)}
      {msg && <p role="status" className="mb-3 rounded-2xl px-4 py-2.5 text-sm font-bold"
        style={msg.ok ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>{msg.text}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {/* 1 smart insights report */}
        <PlusCard group="monitor" icon={<BrainCircuit className="h-5 w-5" />} tone="linear-gradient(135deg,#312e81,#0891b2)"
          title={ar ? "١١ · التقرير الذكي" : "11 · Smart insights report"}
          desc={ar ? "تحليل تلقائي من بيانات المنصة الحقيقية: نمو، أضعف مادة، خمول، خطر وغش." : "Automatic analysis of real platform data: growth, weakest subject, inactivity, risk and cheating."}>
          <ul className="space-y-1.5">
            {d.insights.map((row, i) => (
              <li key={i} className="flex items-start gap-2 rounded-2xl bg-surface2 px-3 py-2.5 text-sm font-bold">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
                <span>{insightText(row)}</span>
              </li>
            ))}
            {d.insights.length === 0 && <li className="text-sm text-dim">{ar ? "لسه مفيش بيانات كفاية للتحليل." : "Not enough data yet."}</li>}
          </ul>
          <button type="button" className={`${btnCls} mt-3`}
            onClick={() => void centerQ.refetch()}>
            {ar ? "حدّث التقرير" : "Refresh report"}
          </button>
        </PlusCard>

        {/* 2 at-risk */}
        <PlusCard group="monitor" icon={<UserRoundX className="h-5 w-5" />} tone="linear-gradient(135deg,#be123c,#ea580c)"
          title={ar ? "١٢ · كاشف التسرب والطلاب في خطر" : "12 · Churn & at-risk detector"}
          desc={ar ? "طلاب مبدأوش، أو غايبين ٧ أيام، أو دقتهم تحت ٥٠٪ — مرتبين بالأخطر، مع نقاط تشجيع جماعية." : "Students who never started, vanished 7+ days, or sit under 50% accuracy — worst first, with bulk encouragement points."}>
          {d.atRisk.length === 0 ? <p className="text-sm text-dim">{ar ? "مفيش طلاب في خطر دلوقتي 🎉" : "No students at risk right now 🎉"}</p> : (
            <>
              <ul className="max-h-64 space-y-1.5 overflow-y-auto pe-1">
                {d.atRisk.slice(0, 15).map((r) => (
                  <li key={n(r.id)} className="flex items-center gap-2 rounded-2xl bg-surface2 px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-black">{s(r.name)}{s(r.grade) ? ` · ${gradeName(s(r.grade), lang)}` : ""}</span>
                      <span className="block text-xs font-bold" style={{ color: "var(--bad)" }}>
                        {reasonText(s(r.reason))} · {ar ? `غايب ${n(r.idleDays)} يوم · دقة ${n(r.accuracy)}٪ · ${n(r.exams)} امتحان`
                          : `idle ${n(r.idleDays)}d · ${n(r.accuracy)}% accuracy · ${n(r.exams)} exams`}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full px-2 py-1 text-xs font-black text-white" style={{ background: "var(--bad)" }}>
                      {n(r.risk)}
                    </span>
                  </li>
                ))}
              </ul>
              <button type="button" className={`${btnCls} mt-3`} disabled={opsM.isPending}
                onClick={() => run("atrisk_grant", { ids: d.atRisk.map((r) => n(r.id)), amount: 30 },
                  "نقاط التشجيع وصلت للطلاب في خطر 💌", "Encouragement points sent 💌")}>
                {ar ? "ابعت ٣٠ نقطة تشجيع للكل" : "Send 30 encouragement points to all"}
              </button>
            </>
          )}
        </PlusCard>

        {/* 3 cheating detector */}
        <PlusCard group="monitor" icon={<ShieldAlert className="h-5 w-5" />} tone="linear-gradient(135deg,#7f1d1d,#be123c)"
          title={ar ? "١٣ · كاشف أنماط الغش" : "13 · Cheating pattern detector"}
          desc={ar ? "أحداث مضاد الغش + امتحانات شبه كاملة خلصت بسرعة مستحيلة، مرتبة بدرجة الاشتباه." : "Anti-cheat events plus near-perfect attempts finished impossibly fast, ranked by suspicion score."}>
          {d.cheating.length === 0 ? <p className="text-sm text-dim">{ar ? "مفيش علامات غش متسجلة 🎉" : "No cheating signals recorded 🎉"}</p> : (
            <>
              <ul className="max-h-64 space-y-1.5 overflow-y-auto pe-1">
                {d.cheating.map((c) => (
                  <li key={n(c.id)} className="flex items-center gap-2 rounded-2xl bg-surface2 px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-black">{s(c.name)}{s(c.grade) ? ` · ${gradeName(s(c.grade), lang)}` : ""}</span>
                      <span className="block text-xs font-bold text-dim">
                        {ar ? `${n(c.cheatEvents)} حدث خروج من الامتحان · ${n(c.fastPerfect)} امتحان سريع شبه كامل`
                          : `${n(c.cheatEvents)} exam-exit events · ${n(c.fastPerfect)} fast near-perfect attempts`}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full px-2 py-1 text-xs font-black text-white" style={{ background: "#7f1d1d" }}>
                      {n(c.score)}
                    </span>
                  </li>
                ))}
              </ul>
              <button type="button" className="mt-3 rounded-full border border-line px-4 py-2.5 text-sm font-black text-accent transition active:scale-95"
                onClick={exportCheating}>
                <Download className="me-1 inline h-4 w-4" />{ar ? "تصدير تقرير الغش CSV" : "Export cheating report CSV"}
              </button>
            </>
          )}
        </PlusCard>

        {/* 4 live tournament */}
        <PlusCard group="control" icon={<Swords className="h-5 w-5" />} tone="linear-gradient(135deg,#92400e,#dc2626)"
          title={ar ? "١٤ · التحكم في البطولة الحية" : "14 · Live tournament control"}
          desc={ar ? "بطولة بصف ومادة وجايزة ومدة، ترتيبها من امتحانات الطلاب الحقيقية في وقتها، والجوائز بتتوزع نقاطًا." : "A tournament by grade/subject/prize/duration, ranked from real attempts in its window, prizes paid as points."}>
          {tournament ? (
            <div className="rounded-2xl bg-surface2 px-3 py-2.5 text-sm">
              <p className="font-black">
                🏆 {s(tournament.title)} {tournament.active ? (ar ? "· شغالة" : "· live") : (ar ? "· وقفت" : "· ended")}
                {tournament.awarded ? (ar ? " · الجوائز اتوزعت" : " · prizes paid") : ""}
              </p>
              <p className="mt-0.5 text-xs font-bold text-dim">
                {s(tournament.grade) ? `${gradeName(s(tournament.grade), lang)} · ` : ""}
                {s(tournament.subject) ? `${subjectName(s(tournament.subject), lang)} · ` : ""}
                {ar ? `الجايزة ${n(tournament.prize)} نقطة · تنتهي ${new Date(n(tournament.endsAt)).toLocaleString("ar-EG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`
                  : `Prize ${n(tournament.prize)} points · ends ${new Date(n(tournament.endsAt)).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`}
              </p>
            </div>
          ) : <p className="text-sm text-dim">{ar ? "مفيش بطولة دلوقتي." : "No tournament right now."}</p>}
          {d.tournamentBoard.length > 0 && (
            <ol className="mt-2 space-y-1.5">
              {d.tournamentBoard.slice(0, 5).map((r, i) => (
                <li key={n(r.id)} className="flex items-center gap-2 rounded-2xl bg-surface2 px-3 py-2 text-sm">
                  <span className="font-display font-black" style={{ color: "var(--gold)" }}>{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-bold">{s(r.name)}</span>
                  <span className="shrink-0 text-xs font-bold text-dim">
                    {ar ? `${n(r.correct)} إجابة صح · ${n(r.exams)} امتحان` : `${n(r.correct)} correct · ${n(r.exams)} exams`}
                  </span>
                </li>
              ))}
            </ol>
          )}
          <div className="mt-3 space-y-2">
            <label htmlFor="plus2-t-title" className="sr-only">{ar ? "اسم البطولة" : "Tournament title"}</label>
            <input id="plus2-t-title" value={tTitle} maxLength={120} onChange={(e) => setTTitle(e.target.value)}
              placeholder={ar ? "اسم البطولة" : "Tournament title"} className={inputCls} />
            <div className="flex flex-wrap gap-2">
              <label htmlFor="plus2-t-grade" className="sr-only">{ar ? "الصف" : "Grade"}</label>
              <select id="plus2-t-grade" value={tGrade} onChange={(e) => setTGrade(e.target.value)}
                className="rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink">
                <option value="">{ar ? "كل الصفوف" : "All grades"}</option>
                {GRADES.map((g) => <option key={g} value={g}>{gradeName(g, lang)}</option>)}
              </select>
              <label htmlFor="plus2-t-subject" className="sr-only">{ar ? "المادة" : "Subject"}</label>
              <select id="plus2-t-subject" value={tSubject} onChange={(e) => setTSubject(e.target.value)}
                className="rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink">
                <option value="">{ar ? "كل المواد" : "All subjects"}</option>
                {["arabic", "english", "math", "science", "social", "biology", "chemistry", "physics", "history", "geography"].map((sub) => (
                  <option key={sub} value={sub}>{subjectName(sub, lang)}</option>
                ))}
              </select>
              <label htmlFor="plus2-t-prize" className="sr-only">{ar ? "الجايزة بالنقاط" : "Prize points"}</label>
              <input id="plus2-t-prize" type="number" inputMode="numeric" min={0} max={100000} value={tPrize}
                onChange={(e) => setTPrize(e.target.value)}
                className="w-28 rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink" />
              <label htmlFor="plus2-t-hours" className="sr-only">{ar ? "المدة بالساعات" : "Duration hours"}</label>
              <input id="plus2-t-hours" type="number" inputMode="numeric" min={1} max={720} value={tHours}
                onChange={(e) => setTHours(e.target.value)}
                className="w-24 rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink" />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnCls} disabled={opsM.isPending || !tTitle.trim()}
                onClick={() => run("tournament_start",
                  { title: tTitle.trim(), grade: tGrade, subject: tSubject, prize: Number(tPrize) || 0, hours: Number(tHours) || 48 },
                  "البطولة بدأت 🏆", "Tournament started 🏆")}>
                {ar ? "ابدأ بطولة" : "Start tournament"}
              </button>
              {tournament?.active === true && (
                <button type="button" disabled={opsM.isPending}
                  className="rounded-full border border-line px-4 py-2.5 text-sm font-black text-accent transition active:scale-95"
                  onClick={() => run("tournament_end", {}, "البطولة وقفت", "Tournament ended")}>
                  {ar ? "إنهاء البطولة" : "End tournament"}
                </button>
              )}
              {tournament && !tournament.awarded && n(tournament.prize) > 0 && (
                <button type="button" disabled={opsM.isPending}
                  className="rounded-full px-4 py-2.5 text-sm font-black text-white transition active:scale-95"
                  style={{ background: "var(--gold)" }}
                  onClick={() => run("tournament_award", {}, "الجوائز اتوزعت على أول ٣ 🏆", "Prizes paid to top 3 🏆")}>
                  {ar ? "وزّع الجوائز" : "Pay prizes"}
                </button>
              )}
            </div>
          </div>
        </PlusCard>

        {/* 5 economy balancer */}
        <PlusCard group="control" icon={<PiggyBank className="h-5 w-5" />} tone="linear-gradient(135deg,#065f46,#059669)"
          title={ar ? "١٥ · موازنة اقتصاد المكافآت" : "15 · Reward economy balancer"}
          desc={ar ? "توزيع النقاط الحقيقي بين الطلاب، ومنحة موازنة للي تحت الوسيط عشان محدش يقع ورا." : "The real points distribution across students, plus a balancing grant for everyone below the median."}>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              [n(d.economy.totalIssued), ar ? "نقطة مصدرة" : "Points issued"],
              [n(d.economy.median), ar ? "الوسيط" : "Median"],
              [n(d.economy.p90), ar ? "أعلى ١٠٪" : "Top 10%"],
              [n(d.economy.max), ar ? "الأعلى" : "Max"],
              [n(d.economy.belowMedian), ar ? "تحت الوسيط" : "Below median"],
              [n(d.economy.students), ar ? "طالب" : "Students"],
            ].map(([v, label]) => (
              <div key={String(label)} className="rounded-2xl bg-surface2 px-2 py-3">
                <p className="font-display text-lg font-black">{Number(v).toLocaleString(ar ? "ar-EG" : "en-GB")}</p>
                <p className="text-[11px] font-bold text-dim">{label}</p>
              </div>
            ))}
          </div>
          {s(d.economy.topSource) && (
            <p className="mt-2 text-sm font-bold text-dim">
              {ar ? `أكبر مصدر نقاط: ${s(d.economy.topSource)} (${n(d.economy.topSourcePoints)} نقطة)`
                : `Biggest points source: ${s(d.economy.topSource)} (${n(d.economy.topSourcePoints)} points)`}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label htmlFor="plus2-rebalance" className="text-sm font-bold">{ar ? "منحة الموازنة" : "Balancing grant"}</label>
            <input id="plus2-rebalance" type="number" inputMode="numeric" min={1} max={10000} value={rebalanceAmount}
              onChange={(e) => setRebalanceAmount(e.target.value)}
              className="w-28 rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink" />
            <button type="button" className={btnCls} disabled={opsM.isPending}
              onClick={() => run("economy_rebalance", { amount: Number(rebalanceAmount) || 50 },
                "الموازنة اتطبقت على اللي تحت الوسيط ⚖️", "Balancing grant applied ⚖️")}>
              {ar ? "طبّق الموازنة" : "Apply balancing"}
            </button>
          </div>
        </PlusCard>

        {/* 6 content gaps */}
        <PlusCard group="monitor" icon={<Radar className="h-5 w-5" />} tone="linear-gradient(135deg,#155e75,#2563eb)"
          title={ar ? "١٦ · كاشف فجوات المحتوى" : "16 · Content gap finder"}
          desc={ar ? "مواد كل صف مرتبة بالأقل امتحانًا — الفجوات اللي محتاجة ترويج أو محتوى." : "Each grade's subjects ranked by fewest attempts — the gaps needing promotion or content."}>
          <label htmlFor="plus2-gap-grade" className="sr-only">{ar ? "الصف" : "Grade"}</label>
          <select id="plus2-gap-grade" value={gapGrade} onChange={(e) => setGapGrade(e.target.value)}
            className="rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink">
            {GRADES.map((g) => <option key={g} value={g}>{gradeName(g, lang)}</option>)}
          </select>
          <ul className="mt-3 space-y-1.5">
            {gaps.map((g) => (
              <li key={g.subject} className="flex items-center gap-2 rounded-2xl bg-surface2 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate font-black">{subjectName(g.subject, lang)}</span>
                {g.attempts === 0
                  ? <span className="rounded-full px-2 py-1 text-xs font-black text-white" style={{ background: "var(--bad)" }}>{ar ? "فجوة: صفر امتحان" : "Gap: zero attempts"}</span>
                  : <span className="text-xs font-bold text-dim">{ar ? `${g.attempts} امتحان · دقة ${g.accuracy}٪` : `${g.attempts} attempts · ${g.accuracy}% accuracy`}</span>}
              </li>
            ))}
          </ul>
        </PlusCard>

        {/* 7 A/B test */}
        <PlusCard group="control" icon={<FlaskConical className="h-5 w-5" />} tone="linear-gradient(135deg,#6d28d9,#db2777)"
          title={ar ? "١٧ · اختبار إعلان A/B" : "17 · A/B announcement test"}
          desc={ar ? "نسختين من إعلان، كل طالب بيشوف واحدة، والمشاهدات والدوسات بتتحسب لحد ما يبان الفائز." : "Two announcement variants, each student sees one, views and clicks counted until a winner emerges."}>
          {ab ? (
            <div className="space-y-1.5 text-sm">
              {(["A", "B"] as const).map((v) => {
                const views = n(ab[`views${v}`]); const clicks = n(ab[`clicks${v}`]);
                const ctr = views > 0 ? Math.round((clicks / views) * 1000) / 10 : 0;
                return (
                  <div key={v} className="rounded-2xl bg-surface2 px-3 py-2.5">
                    <p className="font-black">
                      {v} · {s(ab[`title${v}`])}
                      {abWinner === v && views > 0 ? (ar ? " · الفائز حاليًا 🏆" : " · leading 🏆") : ""}
                    </p>
                    <p className="text-xs font-bold text-dim">
                      {ar ? `${views} مشاهدة · ${clicks} دوسة · نسبة دوس ${ctr}٪` : `${views} views · ${clicks} clicks · CTR ${ctr}%`}
                    </p>
                  </div>
                );
              })}
              <p className="text-xs font-bold text-dim">
                {ab.active ? (ar ? "الاختبار شغال دلوقتي" : "Test is running") : (ar ? "الاختبار وقف" : "Test ended")}
              </p>
            </div>
          ) : <p className="text-sm text-dim">{ar ? "مفيش اختبار A/B دلوقتي." : "No A/B test right now."}</p>}
          <div className="mt-3 space-y-2">
            <label htmlFor="plus2-ab-a" className="sr-only">{ar ? "عنوان النسخة A" : "Variant A title"}</label>
            <input id="plus2-ab-a" value={abA} maxLength={160} onChange={(e) => setAbA(e.target.value)}
              placeholder={ar ? "عنوان النسخة A" : "Variant A title"} className={inputCls} />
            <label htmlFor="plus2-ab-body-a" className="sr-only">{ar ? "نص النسخة A" : "Variant A body"}</label>
            <input id="plus2-ab-body-a" value={abBodyA} maxLength={500} onChange={(e) => setAbBodyA(e.target.value)}
              placeholder={ar ? "نص النسخة A" : "Variant A body"} className={inputCls} />
            <label htmlFor="plus2-ab-b" className="sr-only">{ar ? "عنوان النسخة B" : "Variant B title"}</label>
            <input id="plus2-ab-b" value={abB} maxLength={160} onChange={(e) => setAbB(e.target.value)}
              placeholder={ar ? "عنوان النسخة B" : "Variant B title"} className={inputCls} />
            <label htmlFor="plus2-ab-body-b" className="sr-only">{ar ? "نص النسخة B" : "Variant B body"}</label>
            <input id="plus2-ab-body-b" value={abBodyB} maxLength={500} onChange={(e) => setAbBodyB(e.target.value)}
              placeholder={ar ? "نص النسخة B" : "Variant B body"} className={inputCls} />
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnCls} disabled={opsM.isPending || !abA.trim() || !abB.trim()}
                onClick={() => run("ab_create", { titleA: abA.trim(), titleB: abB.trim(), bodyA: abBodyA.trim(), bodyB: abBodyB.trim() },
                  "اختبار A/B بدأ 🧪", "A/B test started 🧪")}>
                {ar ? "ابدأ الاختبار" : "Start test"}
              </button>
              {ab?.active === true && (
                <button type="button" disabled={opsM.isPending}
                  className="rounded-full border border-line px-4 py-2.5 text-sm font-black text-accent transition active:scale-95"
                  onClick={() => run("ab_end", {}, "اختبار A/B وقف", "A/B test ended")}>
                  {ar ? "إنهاء الاختبار" : "End test"}
                </button>
              )}
            </div>
          </div>
        </PlusCard>

        {/* 8 school/class groups */}
        <PlusCard group="control" icon={<GraduationCap className="h-5 w-5" />} tone="linear-gradient(135deg,#0f766e,#155e75)"
          title={ar ? "١٨ · مجموعات المدارس والفصول" : "18 · School & class groups"}
          desc={ar ? "أنشئ مجموعة مدرسة أو فصل، ضيف طلابها، شوف نقاطها، وادّيها نقاط جماعية." : "Create a school or class group, add its students, see its points, grant group points."}>
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <label htmlFor="plus2-group-name" className="sr-only">{ar ? "اسم المجموعة" : "Group name"}</label>
              <input id="plus2-group-name" value={groupName} maxLength={80} onChange={(e) => setGroupName(e.target.value)}
                placeholder={ar ? "اسم الفصل/المجموعة" : "Class/group name"} className={`${inputCls} flex-1`} />
              <label htmlFor="plus2-group-school" className="sr-only">{ar ? "المدرسة" : "School"}</label>
              <input id="plus2-group-school" value={groupSchool} maxLength={80} onChange={(e) => setGroupSchool(e.target.value)}
                placeholder={ar ? "المدرسة" : "School"} className={`${inputCls} flex-1`} />
              <label htmlFor="plus2-group-grade" className="sr-only">{ar ? "الصف" : "Grade"}</label>
              <select id="plus2-group-grade" value={groupGrade} onChange={(e) => setGroupGrade(e.target.value)}
                className="rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink">
                <option value="">{ar ? "كل الصفوف" : "All grades"}</option>
                {GRADES.map((g) => <option key={g} value={g}>{gradeName(g, lang)}</option>)}
              </select>
            </div>
            <button type="button" className={btnCls} disabled={opsM.isPending || !groupName.trim()}
              onClick={() => {
                run("group_create", { name: groupName.trim(), school: groupSchool.trim(), grade: groupGrade, members: [] },
                  "المجموعة اتعملت 🎓", "Group created 🎓");
                setGroupName(""); setGroupSchool("");
              }}>
              {ar ? "أنشئ مجموعة" : "Create group"}
            </button>
          </div>
          <ul className="mt-3 space-y-2">
            {d.groups.map((g) => {
              const gid = String(n(g.id));
              const memberIds = s(g.memberIds).split(",").filter(Boolean).map(Number);
              return (
                <li key={gid} className="rounded-2xl bg-surface2 px-3 py-2.5 text-sm">
                  <p className="font-black">
                    {s(g.name)}{s(g.school) ? ` · ${s(g.school)}` : ""}{s(g.grade) ? ` · ${gradeName(s(g.grade), lang)}` : ""}
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-dim">
                    {ar ? `${n(g.members)} طالب · ${n(g.points)} نقطة` : `${n(g.members)} students · ${n(g.points)} points`}
                    {s(g.memberNames) ? ` · ${s(g.memberNames)}` : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <label htmlFor={`plus2-member-${gid}`} className="sr-only">{ar ? "اختر طالب" : "Pick a student"}</label>
                    <select id={`plus2-member-${gid}`} value={memberPick[gid] ?? ""}
                      onChange={(e) => setMemberPick({ ...memberPick, [gid]: e.target.value })}
                      className="min-w-0 flex-1 rounded-2xl border border-line bg-surface px-3 py-2 text-sm font-bold text-ink">
                      <option value="">{ar ? "اختر طالب…" : "Pick a student…"}</option>
                      {d.students.filter((st) => !memberIds.includes(n(st.id))).map((st) => (
                        <option key={n(st.id)} value={n(st.id)}>
                          {s(st.name)}{s(st.grade) ? ` · ${gradeName(s(st.grade), lang)}` : ""}
                        </option>
                      ))}
                    </select>
                    <button type="button" disabled={opsM.isPending || !memberPick[gid]}
                      className="rounded-full bg-accent px-3.5 py-2 text-sm font-black text-white transition active:scale-95 disabled:opacity-50"
                      onClick={() => run("group_add", { groupId: n(g.id), members: [Number(memberPick[gid])] },
                        "الطالب انضم للمجموعة", "Student added to group")}>
                      {ar ? "ضيف" : "Add"}
                    </button>
                    <button type="button" disabled={opsM.isPending || n(g.members) === 0}
                      className="rounded-full border border-line px-3.5 py-2 text-sm font-black text-accent transition active:scale-95 disabled:opacity-50"
                      onClick={() => run("group_grant", { groupId: n(g.id), amount: 20 },
                        "نقاط المجموعة وصلت 🎓", "Group points sent 🎓")}>
                      {ar ? "+٢٠ نقطة للكل" : "+20 pts to all"}
                    </button>
                    <button type="button" aria-label={ar ? `حذف مجموعة ${s(g.name)}` : `Delete group ${s(g.name)}`}
                      disabled={opsM.isPending}
                      onClick={() => run("group_delete", { groupId: n(g.id) }, "المجموعة اتحذفت", "Group deleted")}
                      className="flex h-9 w-9 items-center justify-center rounded-full" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
            {d.groups.length === 0 && <li className="text-sm text-dim">{ar ? "لسه مفيش مجموعات." : "No groups yet."}</li>}
          </ul>
        </PlusCard>

        {/* 9 backup / restore */}
        <PlusCard group="data" icon={<AlarmClockCheck className="h-5 w-5" />} tone="linear-gradient(135deg,#334155,#0f172a)"
          title={ar ? "١٩ · النسخ الاحتياطي والاستعادة" : "19 · Backup & restore"}
          desc={ar ? "لقطة من إعدادات الإدارة كلها (تحكم، مجدولات، مجموعات، بطولة، A/B، اقتصاد) تنزلها أو ترجعها بضغطة." : "A snapshot of all admin state (control, scheduled, groups, tournament, A/B, economy) to download or restore in one tap."}>
          <div className="flex flex-wrap gap-2">
            <label htmlFor="plus2-backup-label" className="sr-only">{ar ? "اسم النسخة" : "Backup label"}</label>
            <input id="plus2-backup-label" value={backupLabel} maxLength={80} onChange={(e) => setBackupLabel(e.target.value)}
              placeholder={ar ? "اسم النسخة (اختياري)" : "Backup label (optional)"} className={`${inputCls} flex-1`} />
            <button type="button" className={btnCls} disabled={opsM.isPending}
              onClick={() => run("backup_create", { label: backupLabel.trim() || (ar ? "نسخة احتياطية" : "Backup") },
                "النسخة الاحتياطية اتعملت 💾", "Backup created 💾")}>
              {ar ? "اعمل نسخة دلوقتي" : "Back up now"}
            </button>
          </div>
          <ul className="mt-3 space-y-1.5">
            {d.backups.map((b) => (
              <li key={n(b.id)} className="flex items-center gap-2 rounded-2xl bg-surface2 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-black">{s(b.label)}</span>
                  <span className="block text-xs font-bold text-dim">
                    {new Date(n(b.at)).toLocaleString(ar ? "ar-EG" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    {` · ${(s(b.snapshot).length / 1024).toFixed(1)} KB`}
                  </span>
                </span>
                <button type="button" className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs font-black text-accent"
                  onClick={() => downloadBackup(b)}>
                  {ar ? "تنزيل" : "Download"}
                </button>
                <button type="button" disabled={opsM.isPending}
                  className="shrink-0 rounded-full bg-accent px-3 py-1.5 text-xs font-black text-white disabled:opacity-50"
                  onClick={() => run("backup_restore", { backupId: n(b.id) },
                    "النسخة اترجعت 💾", "Backup restored 💾")}>
                  {ar ? "استعادة" : "Restore"}
                </button>
                <button type="button" aria-label={ar ? "حذف النسخة" : "Delete backup"} disabled={opsM.isPending}
                  onClick={() => run("backup_delete", { backupId: n(b.id) }, "النسخة اتحذفت", "Backup deleted")}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
            {d.backups.length === 0 && <li className="text-sm text-dim">{ar ? "لسه مفيش نسخ احتياطية." : "No backups yet."}</li>}
          </ul>
        </PlusCard>

        {/* 10 system health */}
        <PlusCard group="monitor" icon={<HeartPulse className="h-5 w-5" />} tone="linear-gradient(135deg,#0d9488,#2563eb)"
          title={ar ? "٢٠ · مراقب صحة النظام" : "20 · System health monitor"}
          desc={ar ? "فحص حي لاتصال Supabase (الدخول والجداول) وآخر نشاط وآخر نسخة احتياطية." : "A live probe of the Supabase connection (Auth + tables), last activity and last backup."}>
          <ul className="space-y-1.5 text-sm font-bold">
            {[
              [health.authOk === true, ar ? "Supabase Auth بيرد" : "Supabase Auth responding"],
              [health.tablesOk === true, ar ? "جداول البيانات بترد" : "Data tables responding"],
              [n(health.lastActivityAt) > 0 && Date.now() - n(health.lastActivityAt) < 86400000,
                ar ? "نشاط في آخر ٢٤ ساعة (المنصة صاحية)" : "Activity in the last 24h (platform awake)"],
              [n(health.lastBackupAt) > 0, ar ? "في نسخة احتياطية محفوظة" : "A backup snapshot exists"],
            ].map(([ok, label]) => (
              <li key={String(label)} className="flex items-center gap-2 rounded-2xl bg-surface2 px-3 py-2.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: ok ? "var(--good)" : "var(--bad)" }} />
                <span className="flex-1">{label}</span>
                <span style={{ color: ok ? "var(--good)" : "var(--bad)" }}>{ok ? (ar ? "شغال" : "OK") : (ar ? "مشكلة" : "Issue")}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm font-bold text-dim">
            {ar ? `النسخة: ${s(health.edition) === "static" ? "GitHub Pages" : "الخادم"} · ${n(health.users)} حساب · ${n(health.attempts)} امتحان · آخر نشاط ${n(health.lastActivityAt) ? new Date(n(health.lastActivityAt)).toLocaleString("ar-EG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}`
              : `Edition: ${s(health.edition) === "static" ? "GitHub Pages" : "Server"} · ${n(health.users)} accounts · ${n(health.attempts)} attempts · last activity ${n(health.lastActivityAt) ? new Date(n(health.lastActivityAt)).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}`}
          </p>
          <p className="mt-1 break-all text-xs text-dim" dir="ltr">{s(health.supabaseUrl)}</p>
          <button type="button" className={`${btnCls} mt-3`} onClick={() => void centerQ.refetch()}>
            <Crown className="me-1 inline h-4 w-4" />{ar ? "افحص دلوقتي" : "Probe now"}
          </button>
          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
            <Users className="h-4 w-4" />
            {ar ? "حارس إبقاء Supabase صاحي شغال كل ٧٢ ساعة من جدول المنصة." : "The Supabase keep-alive guard runs every 72 hours from the platform schedule."}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-dim">
            <Trophy className="h-4 w-4" />
            {ar ? `آخر فحص: ${new Date(n(health.checkedAt)).toLocaleTimeString("ar-EG")}` : `Last probe: ${new Date(n(health.checkedAt)).toLocaleTimeString("en-GB")}`}
          </p>
        </PlusCard>
      </div>
    </div>
  );
}
