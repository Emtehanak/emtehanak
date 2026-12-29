// Settings-plus + Admin-plus (2026-12-29): 10 new settings features and
// 10 new admin features, in the legendary world system (gradient world
// cards, icon medallions, ≤8 choices per card). Settings prefs live on
// the device keyed by account and are applied app-wide by PlusRuntime;
// admin data/actions go through the admin-guarded server actions (and
// their static-edition mirrors), never around them.
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Accessibility, Activity, AlarmClock, BarChart3, BellRing, CalendarClock,
  Contrast, Crown, Database, Download, Eye, Focus, Gauge, HeartPulse,
  History, Lock, Megaphone, Sparkles, Star, Target, Timer, Trophy,
  Users, Vibrate, Volume2, Wrench, X,
} from "lucide-react";
import { api } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();
import { gradeName, subjectName, type Lang } from "./i18n";
import { VIDEOS } from "./videosData";

// ---------------- shared prefs ----------------

export interface PlusPrefs {
  reminderOn: boolean; reminderTime: string; reminderDays: number[];
  dailyGoal: number;
  focusMinutes: number; focusUntil: number;
  timerStyle: "pill" | "bar" | "ring" | "digits";
  soundOn: boolean; hapticsOn: boolean;
  voiceRate: number; voicePitch: number;
  fontScale: number; dyslexia: boolean;
  dataSaver: boolean;
  contrast: boolean; reduceMotion: boolean;
  pinHash: string; lockOnOpen: boolean;
}
export const PLUS_DEFAULTS: PlusPrefs = {
  reminderOn: false, reminderTime: "17:00", reminderDays: [0, 1, 2, 3, 4],
  dailyGoal: 20, focusMinutes: 25, focusUntil: 0, timerStyle: "pill",
  soundOn: false, hapticsOn: false, voiceRate: 1, voicePitch: 1,
  fontScale: 100, dyslexia: false, dataSaver: false,
  contrast: false, reduceMotion: false, pinHash: "", lockOnOpen: false,
};
const plusKey = (userId: number) => `emtehanak.plus.${userId || "guest"}`;
export function loadPlus(userId: number): PlusPrefs {
  try {
    const raw = localStorage.getItem(plusKey(userId));
    if (raw) return { ...PLUS_DEFAULTS, ...(JSON.parse(raw) as Partial<PlusPrefs>) };
  } catch { /* defaults */ }
  return { ...PLUS_DEFAULTS };
}
export function savePlus(userId: number, prefs: PlusPrefs): void {
  try { localStorage.setItem(plusKey(userId), JSON.stringify(prefs)); } catch { /* full */ }
  applyPlus(prefs);
}
export function applyPlus(prefs: PlusPrefs): void {
  const root = document.documentElement;
  root.style.fontSize = `${prefs.fontScale}%`;
  root.classList.toggle("plus-contrast", prefs.contrast);
  root.classList.toggle("plus-reduce-motion", prefs.reduceMotion);
  root.classList.toggle("plus-dyslexia", prefs.dyslexia);
  root.classList.toggle("plus-data-saver", prefs.dataSaver);
  root.classList.toggle("plus-focus", prefs.focusUntil > Date.now());
  try {
    localStorage.setItem("emtehanak.plus.timerStyle", prefs.timerStyle);
    localStorage.setItem("emtehanak.plus.voiceRate", String(prefs.voiceRate));
    localStorage.setItem("emtehanak.plus.voicePitch", String(prefs.voicePitch));
  } catch { /* ignore */ }
}
async function hashPin(pin: string): Promise<string> {
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`emtehanak-pin:${pin}`));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    let h = 0;
    for (const c of pin) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return `fallback-${h}`;
  }
}
function beep(freq = 880): void {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.2);
  } catch { /* no audio */ }
}

export const GRADES = ["prim1", "prim2", "prim3", "prim4", "prim5", "prim6", "prep1", "prep2", "prep3", "sec1", "sec2", "sec3"];
const DAY_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const DAY_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Unified hub filter (2026-12-29): the two settings waves and the two
// admin waves now live in ONE «إعدادات متقدمة» / ONE «إدارة متقدمة»
// section each, organised into sub-groups with search. The hub provides
// {query, group, labels}; each card declares its group and hides itself
// when it does not match — no card is ever duplicated or lost.
export interface PlusFilter { query: string; group: string; labels: Record<string, string>; extra?: [string, string][] }
export const PlusFilterContext = createContext<PlusFilter | null>(null);

export function plusNorm(text: string): string {
  return text.toLowerCase()
    .replace(/[ً-ٰٟ]/g, "")
    .replace(/[إأآا]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .trim();
}

export function PlusCard({ icon, title, desc, children, tone, group }: {
  icon: React.ReactNode; title: string; desc: string; children: React.ReactNode; tone: string;
  group?: string;
}) {
  const filter = useContext(PlusFilterContext);
  if (filter) {
    if (filter.group !== "all" && group !== filter.group) return null;
    const q = plusNorm(filter.query);
    const extra = filter.extra?.find(([key]) => title.includes(key))?.[1] ?? "";
    if (q && !plusNorm(`${title} ${group ? (filter.labels[group] ?? "") : ""} ${extra}`).includes(q)) return null;
  }
  const groupLabel = filter && group ? filter.labels[group] : undefined;
  return (
    <section className="card-premium overflow-hidden rounded-3xl border border-line bg-surface p-4" aria-label={title}>
      <div className="mb-3 flex items-start gap-3">
        <span className="icon-medallion h-11 w-11 shrink-0 text-white" style={{ background: tone }}>{icon}</span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base font-black leading-tight">{title}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-dim">{desc}</p>
        </div>
        {groupLabel && (
          <span className="shrink-0 rounded-full bg-accentsoft px-2.5 py-1 text-[11px] font-black text-accent">{groupLabel}</span>
        )}
      </div>
      {children}
    </section>
  );
}
export function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onClick}
      className="flex items-center gap-2 rounded-full border border-line px-3 py-2 text-sm font-bold transition active:scale-95"
      style={on ? { background: "var(--accent)", color: "var(--on-accent)" } : { background: "var(--surface2)", color: "var(--dim)" }}>
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: on ? "#fff" : "var(--dim)" }} />
      {label}
    </button>
  );
}
export const inputCls = "w-full rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink outline-none focus:border-accent";
export const btnCls = "rounded-full bg-accent px-4 py-2.5 text-sm font-black text-white transition active:scale-95 disabled:opacity-50";

// ---------------- runtime (app-wide effects) ----------------

export function PlusRuntime({ lang, userId }: { lang: Lang; userId: number }) {
  const ar = lang === "ar";
  const [prefs, setPrefs] = useState<PlusPrefs>(() => loadPlus(userId));
  const [toast, setToast] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(() => {
    try { return sessionStorage.getItem("emtehanak.plus.unlocked") === "1"; } catch { return false; }
  });
  const [pinEntry, setPinEntry] = useState("");
  const [pinError, setPinError] = useState(false);
  const bannerQ = useQuery({
    queryKey: ["platformBanner"], queryFn: () => api.getPlatformBanner({}),
    refetchInterval: 60000, retry: false,
  });

  useEffect(() => { setPrefs(loadPlus(userId)); }, [userId]);
  useEffect(() => { applyPlus(prefs); }, [prefs]);

  // Sound + haptics on taps, when enabled.
  useEffect(() => {
    if (!prefs.soundOn && !prefs.hapticsOn) return;
    const onClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("button")) return;
      if (prefs.hapticsOn) try { navigator.vibrate?.(12); } catch { /* unsupported */ }
      if (prefs.soundOn) beep(660);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [prefs.soundOn, prefs.hapticsOn]);

  // Reminder + focus-end watcher.
  useEffect(() => {
    const tick = () => {
      const cur = loadPlus(userId);
      setPrefs((prev) => (JSON.stringify(prev) === JSON.stringify(cur) ? prev : cur));
      const now = new Date();
      if (cur.reminderOn && cur.reminderDays.includes(now.getDay())) {
        const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        const firedKey = `emtehanak.plus.reminded.${now.toISOString().slice(0, 10)}`;
        if (hhmm === cur.reminderTime && !localStorage.getItem(firedKey)) {
          localStorage.setItem(firedKey, "1");
          const msg = ar ? "وقت المذاكرة يا بطل! افتح مهمة النهاردة وكمّل هدفك 🎯" : "Study time! Open today's mission and hit your goal 🎯";
          setToast(msg);
          try {
            if ("Notification" in window && Notification.permission === "granted") {
              new Notification(ar ? "منصة امتحانك" : "Emtehanak", { body: msg });
            }
          } catch { /* in-app toast already shown */ }
          if (cur.hapticsOn) try { navigator.vibrate?.([80, 40, 80]); } catch { /* ignore */ }
        }
      }
      if (cur.focusUntil > 0 && cur.focusUntil <= Date.now()) {
        const next = { ...cur, focusUntil: 0 };
        savePlus(userId, next);
        setPrefs(next);
        setToast(ar ? "خلصت جلسة التركيز! خد بريك قصير وارجع أقوى 💪" : "Focus session done! Take a short break 💪");
        beep(1046);
      }
    };
    tick();
    const id = window.setInterval(tick, 20000);
    return () => window.clearInterval(id);
  }, [userId, ar]);

  const locked = Boolean(prefs.pinHash) && prefs.lockOnOpen && !unlocked;
  const banner = bannerQ.data;
  const focusLeft = prefs.focusUntil > Date.now() ? Math.ceil((prefs.focusUntil - Date.now()) / 60000) : 0;

  return (
    <>
      {banner?.maintenanceOn && (
        <div role="alert" className="sticky top-0 z-40 px-4 py-2.5 text-center text-sm font-black text-white"
          style={{ background: "linear-gradient(90deg,#b45309,#dc2626)" }}>
          🛠️ {banner.maintenanceText || (ar ? "صيانة مجدولة — المنصة شغالة، وبنطوّرها دلوقتي" : "Scheduled maintenance — the platform is up while we improve it")}
        </div>
      )}
      {banner && banner.featured.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5" aria-label={ar ? "أدوات مميزة" : "Featured tools"}>
          <Sparkles className="h-4 w-4" style={{ color: "var(--gold)" }} />
          {banner.featured.map((f) => (
            <span key={f} className="rounded-full px-2.5 py-0.5 text-xs font-black"
              style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>{f}</span>
          ))}
        </div>
      )}
      {focusLeft > 0 && (
        <div className="pointer-events-none fixed bottom-24 start-3 z-40 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-black text-white shadow-lg"
          style={{ background: "linear-gradient(135deg,#0f766e,#155e75)" }} role="status">
          <Focus className="h-4 w-4" /> {ar ? `تركيز: ${focusLeft} دقيقة` : `Focus: ${focusLeft} min`}
        </div>
      )}
      {toast && (
        <div role="status" className="fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-md items-center gap-2 rounded-3xl p-4 text-sm font-bold text-white shadow-2xl"
          style={{ background: "linear-gradient(135deg,#312e81,#0f766e)" }}>
          <BellRing className="h-5 w-5 shrink-0" />
          <span className="flex-1">{toast}</span>
          <button type="button" aria-label={ar ? "إغلاق" : "Close"} onClick={() => setToast(null)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/20"><X className="h-4 w-4" /></button>
        </div>
      )}
      {locked && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true"
          aria-label={ar ? "قفل ولي الأمر" : "Parental lock"}
          style={{ background: "linear-gradient(160deg,#071331,#312e81)" }}>
          <div className="w-full max-w-xs rounded-[2rem] bg-surface p-6 text-center shadow-2xl">
            <span className="icon-medallion mx-auto h-14 w-14 text-white" style={{ background: "linear-gradient(135deg,#7c3aed,#db2777)" }}>
              <Lock className="h-7 w-7" />
            </span>
            <h2 className="mt-3 font-display text-lg font-black">{ar ? "قفل ولي الأمر" : "Parental lock"}</h2>
            <p className="mt-1 text-sm text-dim">{ar ? "اكتب الرقم السري عشان تكمل" : "Enter the PIN to continue"}</p>
            <label htmlFor="plus-lock-pin" className="sr-only">{ar ? "الرقم السري" : "PIN"}</label>
            <input id="plus-lock-pin" type="password" inputMode="numeric" autoFocus value={pinEntry}
              onChange={(e) => { setPinEntry(e.target.value.replace(/\D/g, "").slice(0, 6)); setPinError(false); }}
              className={`${inputCls} mt-4 text-center text-xl tracking-[0.5em]`} />
            {pinError && <p className="mt-2 text-sm font-bold" style={{ color: "var(--bad)" }}>{ar ? "الرقم غلط، جرّب تاني" : "Wrong PIN, try again"}</p>}
            <button type="button" className={`${btnCls} mt-4 w-full`}
              onClick={async () => {
                if ((await hashPin(pinEntry)) === prefs.pinHash) {
                  try { sessionStorage.setItem("emtehanak.plus.unlocked", "1"); } catch { /* ignore */ }
                  setUnlocked(true);
                } else setPinError(true);
              }}>
              {ar ? "فتح" : "Unlock"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

// ---------------- settings-plus (10 features) ----------------

export function SettingsPlus({ lang, token, userId, embedded }: { lang: Lang; token: string | null; userId: number; embedded?: boolean }) {
  const ar = lang === "ar";
  const [prefs, setPrefs] = useState<PlusPrefs>(() => loadPlus(userId));
  const [msg, setMsg] = useState<string | null>(null);
  const [pinDraft, setPinDraft] = useState("");
  const [storageInfo, setStorageInfo] = useState<string | null>(null);
  useEffect(() => { setPrefs(loadPlus(userId)); }, [userId]);
  const update = (patch: Partial<PlusPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    savePlus(userId, next);
  };
  const flash = (m: string) => { setMsg(m); window.setTimeout(() => setMsg(null), 3500); };

  const attemptsQ = useQuery({
    queryKey: ["plusDailyGoal", token],
    queryFn: () => api.listAttempts({ token: token ?? undefined, limit: 100 }),
    retry: false,
  });
  const todayQuestions = useMemo(() => {
    const today = new Date().toDateString();
    return (attemptsQ.data?.attempts ?? [])
      .filter((a) => new Date(a.createdAt).toDateString() === today)
      .reduce((s, a) => s + a.total, 0);
  }, [attemptsQ.data]);
  const goalPct = Math.min(100, Math.round((todayQuestions / Math.max(1, prefs.dailyGoal)) * 100));

  const refreshStorage = async () => {
    try {
      const est = await navigator.storage?.estimate?.();
      const cachesList = "caches" in window ? await caches.keys() : [];
      const mb = est?.usage ? (est.usage / 1048576).toFixed(1) : "0";
      setStorageInfo(ar
        ? `المساحة المستخدمة على الجهاز: ${mb} ميجا · ${cachesList.length} ذاكرة مؤقتة`
        : `Device storage used: ${mb} MB · ${cachesList.length} caches`);
    } catch { setStorageInfo(ar ? "المتصفح مش بيكشف المساحة" : "Browser does not expose storage"); }
  };
  useEffect(() => { void refreshStorage(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mt-4">
      {!embedded && (<div className="interior-hero world-hero mb-4 min-h-36 rounded-[2rem] p-5 text-white"
        style={{ background: "linear-gradient(135deg,#312e81,#0f766e 60%,#b45309)" }}>
        <div className="relative flex items-center gap-3">
          <span className="icon-medallion h-14 w-14 shrink-0" style={{ background: "rgba(255,255,255,.22)", border: "1px solid rgba(255,255,255,.45)" }}>
            <Sparkles className="h-7 w-7" />
          </span>
          <div>
            <h2 className="font-display text-xl font-black">{ar ? "إعدادات متقدمة ✨" : "Advanced settings ✨"}</h2>
            <p className="mt-1 text-sm text-white/85">
              {ar ? "10 ميزات جديدة: تذكير مذاكرة، هدف يومي، تركيز، صوت، قراءة، خصوصية وقفل ولي أمر — كلها بتتحفظ على جهازك لحسابك وبتشتغل فورًا."
                : "10 new features: study reminders, daily goal, focus, sound, reading, data and parental lock — saved on this device for your account, applied instantly."}
            </p>
          </div>
        </div>
      </div>)}
      {msg && <p role="status" className="mb-3 rounded-2xl px-4 py-2.5 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>{msg}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {/* 1 reminders */}
        <PlusCard group="study" icon={<AlarmClock className="h-5 w-5" />} tone="linear-gradient(135deg,#7c3aed,#2563eb)"
          title={ar ? "١ · تذكير المذاكرة" : "1 · Study reminders"}
          desc={ar ? "ميعاد ثابت وأيام من اختيارك، وتنبيه داخل الموقع وإشعار جهاز لو وافقت." : "A fixed time on your chosen days, in-app plus a device notification if you allow it."}>
          <div className="flex flex-wrap items-center gap-2">
            <Toggle on={prefs.reminderOn} label={ar ? "التذكير" : "Reminder"}
              onClick={async () => {
                const next = !prefs.reminderOn;
                update({ reminderOn: next });
                if (next && "Notification" in window && Notification.permission === "default") {
                  try { await Notification.requestPermission(); } catch { /* in-app only */ }
                }
                flash(next ? (ar ? "التذكير اشتغل 🔔" : "Reminder on 🔔") : (ar ? "التذكير اتقفل" : "Reminder off"));
              }} />
            <label className="sr-only" htmlFor="plus-reminder-time">{ar ? "وقت التذكير" : "Reminder time"}</label>
            <input id="plus-reminder-time" type="time" aria-label={ar ? "وقت التذكير" : "Reminder time"} value={prefs.reminderTime}
              onChange={(e) => update({ reminderTime: e.target.value || "17:00" })}
              className="rounded-2xl border border-line bg-surface2 px-3 py-2 text-sm font-bold text-ink" />
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={ar ? "أيام التذكير" : "Reminder days"}>
            {(ar ? DAY_AR : DAY_EN).map((d, i) => (
              <button key={d} type="button" aria-pressed={prefs.reminderDays.includes(i)}
                onClick={() => update({ reminderDays: prefs.reminderDays.includes(i) ? prefs.reminderDays.filter((x) => x !== i) : [...prefs.reminderDays, i] })}
                className="rounded-full px-3 py-1.5 text-xs font-black transition active:scale-95"
                style={prefs.reminderDays.includes(i)
                  ? { background: "var(--accent)", color: "var(--on-accent)" }
                  : { background: "var(--surface2)", color: "var(--dim)" }}>{d}</button>
            ))}
          </div>
        </PlusCard>

        {/* 2 daily goal */}
        <PlusCard group="study" icon={<Target className="h-5 w-5" />} tone="linear-gradient(135deg,#059669,#0d9488)"
          title={ar ? "٢ · الهدف اليومي" : "2 · Daily goal"}
          desc={ar ? "عدد أسئلة كل يوم، وتقدمك النهاردة بيتحسب من امتحاناتك الحقيقية." : "Questions per day; today's progress counts from your real attempts."}>
          <div className="flex items-center gap-3">
            <label htmlFor="plus-goal" className="text-sm font-bold">{ar ? "الهدف" : "Goal"}</label>
            <input id="plus-goal" type="range" aria-label={ar ? "الهدف اليومي بالأسئلة" : "Daily goal in questions"} min={5} max={200} step={5} value={prefs.dailyGoal}
              onChange={(e) => update({ dailyGoal: Number(e.target.value) })} className="flex-1 accent-[var(--accent)]" />
            <span className="font-display text-lg font-black">{prefs.dailyGoal}</span>
          </div>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-surface2" role="progressbar" aria-valuenow={goalPct} aria-valuemin={0} aria-valuemax={100}
            aria-label={ar ? "تقدم الهدف اليومي" : "Daily goal progress"}>
            <div className="h-full rounded-full transition-all" style={{ width: `${goalPct}%`, background: "linear-gradient(90deg,#059669,#f59e0b)" }} />
          </div>
          <p className="mt-2 text-sm font-bold text-dim">
            {ar ? `النهاردة: ${todayQuestions} من ${prefs.dailyGoal} سؤال (${goalPct}٪)` : `Today: ${todayQuestions} of ${prefs.dailyGoal} questions (${goalPct}%)`}
            {goalPct >= 100 ? (ar ? " — هدفك اتحقق يا بطل 🏆" : " — goal smashed 🏆") : ""}
          </p>
        </PlusCard>

        {/* 3 focus */}
        <PlusCard group="study" icon={<Focus className="h-5 w-5" />} tone="linear-gradient(135deg,#0f766e,#155e75)"
          title={ar ? "٣ · وضع التركيز" : "3 · Focus mode"}
          desc={ar ? "جلسة تركيز بمؤقّت: بيخفي المساعد العائم والمشتتات لحد ما تخلص." : "A timed focus session that hides the floating assistant and distractions."}>
          <div className="flex flex-wrap items-center gap-2">
            {[15, 25, 45, 60].map((m) => (
              <button key={m} type="button" aria-pressed={prefs.focusMinutes === m}
                onClick={() => update({ focusMinutes: m })}
                className="rounded-full px-3 py-1.5 text-xs font-black transition active:scale-95"
                style={prefs.focusMinutes === m ? { background: "var(--accent)", color: "var(--on-accent)" } : { background: "var(--surface2)", color: "var(--dim)" }}>
                {m} {ar ? "دقيقة" : "min"}
              </button>
            ))}
          </div>
          {prefs.focusUntil > Date.now() ? (
            <button type="button" className={`${btnCls} mt-3`} onClick={() => { update({ focusUntil: 0 }); flash(ar ? "جلسة التركيز وقفت" : "Focus stopped"); }}>
              {ar ? "إنهاء التركيز" : "End focus"}
            </button>
          ) : (
            <button type="button" className={`${btnCls} mt-3`}
              onClick={() => { update({ focusUntil: Date.now() + prefs.focusMinutes * 60000 }); flash(ar ? "بدأ التركيز 🎯" : "Focus started 🎯"); }}>
              {ar ? "ابدأ التركيز" : "Start focus"}
            </button>
          )}
        </PlusCard>

        {/* 4 timer style */}
        <PlusCard group="study" icon={<Timer className="h-5 w-5" />} tone="linear-gradient(135deg,#b45309,#dc2626)"
          title={ar ? "٤ · شكل مؤقّت الامتحان" : "4 · Exam timer style"}
          desc={ar ? "شكل عدّاد الوقت جوه الامتحان الحقيقي: كبسولة، شريط، حلقة، أو أرقام كبيرة." : "How the countdown looks inside a real exam: pill, bar, ring or big digits."}>
          <div className="flex flex-wrap gap-2" role="group" aria-label={ar ? "شكل المؤقت" : "Timer style"}>
            {([
              ["pill", ar ? "كبسولة" : "Pill"], ["bar", ar ? "شريط" : "Bar"],
              ["ring", ar ? "حلقة" : "Ring"], ["digits", ar ? "أرقام كبيرة" : "Big digits"],
            ] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={prefs.timerStyle === id}
                onClick={() => { update({ timerStyle: id }); flash(ar ? "هيبان في امتحانك الجاي ⏱️" : "Shows in your next exam ⏱️"); }}
                className="rounded-full px-3.5 py-2 text-sm font-black transition active:scale-95"
                style={prefs.timerStyle === id ? { background: "var(--accent)", color: "var(--on-accent)" } : { background: "var(--surface2)", color: "var(--dim)" }}>
                {label}
              </button>
            ))}
          </div>
        </PlusCard>

        {/* 5 sound + haptics */}
        <PlusCard group="sound" icon={<Vibrate className="h-5 w-5" />} tone="linear-gradient(135deg,#db2777,#7c3aed)"
          title={ar ? "٥ · الصوت والاهتزاز" : "5 · Sound & haptics"}
          desc={ar ? "نغمة خفيفة واهتزاز مع كل دوسة، تقدر تقفل أي واحد لوحده." : "A soft tap tone and vibration on every tap; each switchable alone."}>
          <div className="flex flex-wrap gap-2">
            <Toggle on={prefs.soundOn} label={ar ? "صوت الدوسات" : "Tap sound"}
              onClick={() => { update({ soundOn: !prefs.soundOn }); if (!prefs.soundOn) beep(880); }} />
            <Toggle on={prefs.hapticsOn} label={ar ? "الاهتزاز" : "Vibration"}
              onClick={() => { update({ hapticsOn: !prefs.hapticsOn }); if (!prefs.hapticsOn) try { navigator.vibrate?.(30); } catch { /* ignore */ } }} />
          </div>
        </PlusCard>

        {/* 6 voice */}
        <PlusCard group="sound" icon={<Volume2 className="h-5 w-5" />} tone="linear-gradient(135deg,#2563eb,#0891b2)"
          title={ar ? "٦ · سرعة ونبرة الصوت" : "6 · Voice speed & pitch"}
          desc={ar ? "سرعة ونبرة صوت قراءة الأسئلة في المنصة، جرّبها دلوقتي." : "Speed and pitch of the voice that reads questions; try it now."}>
          <label htmlFor="plus-voice-rate" className="text-sm font-bold">{ar ? "السرعة" : "Speed"} · {prefs.voiceRate.toFixed(2)}×</label>
          <input id="plus-voice-rate" type="range" aria-label={ar ? "سرعة الصوت" : "Voice speed"} min={0.6} max={1.6} step={0.05} value={prefs.voiceRate}
            onChange={(e) => update({ voiceRate: Number(e.target.value) })} className="w-full accent-[var(--accent)]" />
          <label htmlFor="plus-voice-pitch" className="text-sm font-bold">{ar ? "النبرة" : "Pitch"} · {prefs.voicePitch.toFixed(2)}</label>
          <input id="plus-voice-pitch" type="range" aria-label={ar ? "نبرة الصوت" : "Voice pitch"} min={0.6} max={1.6} step={0.05} value={prefs.voicePitch}
            onChange={(e) => update({ voicePitch: Number(e.target.value) })} className="w-full accent-[var(--accent)]" />
          <button type="button" className={`${btnCls} mt-2`}
            onClick={() => {
              try {
                const u = new SpeechSynthesisUtterance(ar ? "أهلاً بيك في منصة امتحانك، بالتوفيق يا بطل" : "Welcome to Emtehanak, good luck champion");
                u.lang = ar ? "ar-EG" : "en-US"; u.rate = prefs.voiceRate; u.pitch = prefs.voicePitch;
                window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
              } catch { flash(ar ? "صوت الجهاز مش متاح هنا" : "Device voice unavailable here"); }
            }}>
            {ar ? "جرّب الصوت" : "Try the voice"}
          </button>
        </PlusCard>

        {/* 7 reading */}
        <PlusCard group="look" icon={<Eye className="h-5 w-5" />} tone="linear-gradient(135deg,#0891b2,#059669)"
          title={ar ? "٧ · القراءة المريحة" : "7 · Comfortable reading"}
          desc={ar ? "حجم خط الموقع كله، ووضع قراءة بمسافات أوسع للي بيتلخبط في الحروف." : "Whole-site text size, plus a wide-spacing reading mode for letter mix-ups."}>
          <label htmlFor="plus-font" className="text-sm font-bold">{ar ? "حجم الخط" : "Text size"} · {prefs.fontScale}٪</label>
          <input id="plus-font" type="range" aria-label={ar ? "حجم الخط" : "Text size"} min={85} max={130} step={5} value={prefs.fontScale}
            onChange={(e) => update({ fontScale: Number(e.target.value) })} className="w-full accent-[var(--accent)]" />
          <div className="mt-2">
            <Toggle on={prefs.dyslexia} label={ar ? "مسافات قراءة واسعة" : "Wide reading spacing"}
              onClick={() => update({ dyslexia: !prefs.dyslexia })} />
          </div>
          <p className="mt-3 rounded-2xl bg-surface2 px-3 py-2 text-sm leading-relaxed">
            {ar ? "معاينة: العلم نور، والاجتهاد طريق النجاح." : "Preview: Knowledge is light, effort is the road."}
          </p>
        </PlusCard>

        {/* 8 data saver + offline */}
        <PlusCard group="data" icon={<Database className="h-5 w-5" />} tone="linear-gradient(135deg,#475569,#0f172a)"
          title={ar ? "٨ · توفير البيانات والتخزين" : "8 · Data saver & storage"}
          desc={ar ? "يخفي الصور الزخرفية الكبيرة لتوفير الباقة، ويدير مساحة الجهاز والذاكرة المؤقتة." : "Hides big decorative images to save data, and manages device storage and caches."}>
          <Toggle on={prefs.dataSaver} label={ar ? "توفير البيانات" : "Data saver"}
            onClick={() => update({ dataSaver: !prefs.dataSaver })} />
          {storageInfo && <p className="mt-3 text-sm font-bold text-dim">{storageInfo}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnCls}
              onClick={async () => {
                try {
                  if ("caches" in window) for (const k of await caches.keys()) await caches.delete(k);
                  flash(ar ? "الذاكرة المؤقتة اتنضفت 🧹" : "Caches cleared 🧹");
                } catch { flash(ar ? "معرفناش ننضف الذاكرة" : "Could not clear caches"); }
                void refreshStorage();
              }}>
              {ar ? "تنضيف الذاكرة المؤقتة" : "Clear caches"}
            </button>
            <button type="button" className="rounded-full border border-line px-4 py-2.5 text-sm font-black text-accent transition active:scale-95"
              onClick={async () => {
                try {
                  const ok = await navigator.storage?.persist?.();
                  flash(ok ? (ar ? "بياناتك محمية من المسح التلقائي 🔒" : "Your data is protected from auto-clear 🔒")
                    : (ar ? "المتصفح رفض الحماية الدائمة" : "Browser declined persistent storage"));
                } catch { flash(ar ? "الحماية مش متاحة هنا" : "Persistence unavailable here"); }
              }}>
              {ar ? "حماية بياناتي" : "Protect my data"}
            </button>
          </div>
        </PlusCard>

        {/* 9 accessibility */}
        <PlusCard group="look" icon={<Accessibility className="h-5 w-5" />} tone="linear-gradient(135deg,#9333ea,#2563eb)"
          title={ar ? "٩ · إمكانية الوصول" : "9 · Accessibility"}
          desc={ar ? "تباين أعلى للنصوص، وتقليل الحركة والأنيميشن في الموقع كله." : "Higher text contrast, and reduced motion across the whole site."}>
          <div className="flex flex-wrap gap-2">
            <Toggle on={prefs.contrast} label={ar ? "تباين عالي" : "High contrast"}
              onClick={() => update({ contrast: !prefs.contrast })} />
            <Toggle on={prefs.reduceMotion} label={ar ? "تقليل الحركة" : "Reduce motion"}
              onClick={() => update({ reduceMotion: !prefs.reduceMotion })} />
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-dim">
            <Contrast className="h-4 w-4" />
            {ar ? "بيتطبق فورًا على كل الصفحات والميزات." : "Applies instantly to every page and feature."}
          </p>
        </PlusCard>

        {/* 10 parental PIN */}
        <PlusCard group="data" icon={<Lock className="h-5 w-5" />} tone="linear-gradient(135deg,#7c3aed,#db2777)"
          title={ar ? "١٠ · قفل ولي الأمر" : "10 · Parental PIN"}
          desc={ar ? "رقم سري ٤-٦ أرقام يقفل المنصة عند الفتح على الجهاز ده. الرقم بيتحفظ مشفّر ومحدش بيبعته لأي مكان." : "A 4–6 digit PIN that locks the platform on open on this device. Stored hashed, never sent anywhere."}>
          {prefs.pinHash ? (
            <>
              <Toggle on={prefs.lockOnOpen} label={ar ? "اقفل عند الفتح" : "Lock on open"}
                onClick={() => update({ lockOnOpen: !prefs.lockOnOpen })} />
              <div className="mt-3 flex gap-2">
                <label htmlFor="plus-pin-remove" className="sr-only">{ar ? "الرقم السري الحالي" : "Current PIN"}</label>
                <input id="plus-pin-remove" type="password" inputMode="numeric" value={pinDraft}
                  onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder={ar ? "الرقم الحالي" : "Current PIN"} className={inputCls} />
                <button type="button" className={btnCls}
                  onClick={async () => {
                    if ((await hashPin(pinDraft)) === prefs.pinHash) {
                      update({ pinHash: "", lockOnOpen: false }); setPinDraft("");
                      flash(ar ? "القفل اتشال" : "Lock removed");
                    } else flash(ar ? "الرقم غلط" : "Wrong PIN");
                  }}>
                  {ar ? "إلغاء القفل" : "Remove"}
                </button>
              </div>
            </>
          ) : (
            <div className="flex gap-2">
              <label htmlFor="plus-pin-new" className="sr-only">{ar ? "رقم سري جديد" : "New PIN"}</label>
              <input id="plus-pin-new" type="password" inputMode="numeric" value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder={ar ? "٤-٦ أرقام" : "4–6 digits"} className={inputCls} />
              <button type="button" className={btnCls} disabled={pinDraft.length < 4}
                onClick={async () => {
                  update({ pinHash: await hashPin(pinDraft), lockOnOpen: true }); setPinDraft("");
                  try { sessionStorage.setItem("emtehanak.plus.unlocked", "1"); } catch { /* ignore */ }
                  flash(ar ? "القفل اتفعّل 🔐" : "Lock enabled 🔐");
                }}>
                {ar ? "تفعيل" : "Enable"}
              </button>
            </div>
          )}
        </PlusCard>
      </div>
    </div>
  );
}

// ---------------- admin-plus (10 features) ----------------

export function AdminPlus({ lang, token, embedded }: { lang: Lang; token: string; embedded?: boolean }) {
  const ar = lang === "ar";
  const queryClient = useQueryClient();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [segRole, setSegRole] = useState<string>("");
  const [segGrade, setSegGrade] = useState<string>("");
  const [bulkAmount, setBulkAmount] = useState("50");
  const [schedTitle, setSchedTitle] = useState("");
  const [schedBody, setSchedBody] = useState("");
  const [schedKind, setSchedKind] = useState<"announcement" | "contest">("announcement");
  const [schedGrade, setSchedGrade] = useState("");
  const [schedWhen, setSchedWhen] = useState("");
  const [maintOn, setMaintOn] = useState<boolean | null>(null);
  const [maintText, setMaintText] = useState<string | null>(null);
  const [featuredText, setFeaturedText] = useState<string | null>(null);

  const insightsQ = useQuery({
    queryKey: ["adminInsights", token],
    queryFn: () => api.adminInsights({ token }),
    refetchInterval: 15000, retry: false,
  });
  const d = insightsQ.data;
  const invalidate = () => { void queryClient.invalidateQueries({ queryKey: ["adminInsights"] }); void queryClient.invalidateQueries({ queryKey: ["platformBanner"] }); };
  const flash = (ok: boolean, text: string) => { setMsg({ ok, text }); window.setTimeout(() => setMsg(null), 4500); };

  const bulkM = useMutation({
    mutationFn: async () => await api.adminBulkPoints({
      token,
      role: (segRole || null) as "student" | "parent" | "teacher" | "admin" | null,
      grade: segGrade || null,
      amount: Math.trunc(Number(bulkAmount) || 0),
    }),
    onSuccess: (r) => { flash(r.ok, r.ok ? (ar ? `اتطبقت على ${r.affected} حساب ✅` : `Applied to ${r.affected} accounts ✅`) : (ar ? "معرفناش نطبق النقاط" : "Could not apply points")); invalidate(); },
    onError: () => flash(false, ar ? "حصل خطأ، جرّب تاني" : "Something failed, try again"),
  });
  const exportM = useMutation({
    mutationFn: async () => await api.adminExportUsers({
      token,
      role: (segRole || null) as "student" | "parent" | "teacher" | "admin" | null,
      grade: segGrade || null,
    }),
    onSuccess: (r) => {
      if (!r.ok) { flash(false, ar ? "التصدير اترفض" : "Export denied"); return; }
      const esc = (v: string | number | boolean | null) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const csv = ["name,identifier,role,stage,grade,exams,accuracy,points,usageMinutes,joinedAt,banned",
        ...r.users.map((u) => [u.name, u.identifier, u.role, u.stage, u.grade, u.exams, u.accuracy, u.points, u.usageMinutes, u.joinedAt, u.banned].map(esc).join(","))].join("\n");
      const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url; a.download = "emtehanak-users.csv"; a.click();
      URL.revokeObjectURL(url);
      flash(true, ar ? `اتصدّر ${r.users.length} حساب 📥` : `Exported ${r.users.length} accounts 📥`);
      invalidate();
    },
    onError: () => flash(false, ar ? "حصل خطأ في التصدير" : "Export failed"),
  });
  const schedM = useMutation({
    mutationFn: async () => await api.adminScheduleAnnouncement({
      token, kind: schedKind, title: schedTitle.trim(), body: schedBody.trim(),
      prize: null, targetGrade: schedGrade || null,
      publishAt: schedWhen ? new Date(schedWhen).getTime() : Date.now() + 3600000,
    }),
    onSuccess: (r) => {
      flash(r.ok, r.ok ? (ar ? "اتجدول وهيتنشر لوحده في ميعاده 🗓️" : "Scheduled; it publishes itself on time 🗓️") : (ar ? "الجدولة اترفضت" : "Scheduling denied"));
      if (r.ok) { setSchedTitle(""); setSchedBody(""); }
      invalidate();
    },
    onError: () => flash(false, ar ? "اكتب عنوان ونص وميعاد صحيح" : "Add a title, body and a valid time"),
  });
  const cancelM = useMutation({
    mutationFn: async (id: number) => await api.adminCancelScheduled({ token, id }),
    onSuccess: () => { flash(true, ar ? "اتلغى المجدول" : "Scheduled item cancelled"); invalidate(); },
    onError: () => flash(false, ar ? "معرفناش نلغي" : "Could not cancel"),
  });
  const controlM = useMutation({
    mutationFn: async () => await api.adminSetPlatformControl({
      token,
      maintenanceOn: maintOn ?? d?.control.maintenanceOn ?? false,
      maintenanceText: (maintText ?? d?.control.maintenanceText ?? "").trim(),
      featured: (featuredText ?? (d?.control.featured ?? []).join("، ")).split(/[,،]/).map((x) => x.trim()).filter(Boolean).slice(0, 12),
    }),
    onSuccess: (r) => { flash(r.ok, r.ok ? (ar ? "اتحفظ وظهر للكل ✅" : "Saved and live for everyone ✅") : (ar ? "اترفض الحفظ" : "Save denied")); invalidate(); },
    onError: () => flash(false, ar ? "حصل خطأ في الحفظ" : "Save failed"),
  });

  if (insightsQ.isPending) return <p className="mt-4 py-8 text-center text-sm font-bold text-dim">{ar ? "بيحمّل لوحة الإدارة المتقدمة…" : "Loading advanced admin…"}</p>;
  if (!d?.isAdmin) return null;
  const maxGrowth = Math.max(1, ...d.growth.map((g) => Math.max(g.users, g.attempts)));
  const weakSubjects = [...d.subjects].filter((s) => s.attempts >= 1).sort((a, b) => a.accuracy - b.accuracy).slice(0, 5);

  return (
    <div className="mt-4">
      {!embedded && (<div className="interior-hero world-hero mb-4 min-h-36 rounded-[2rem] p-5 text-white"
        style={{ background: "linear-gradient(135deg,#450a0a,#7c2d12 55%,#312e81)" }}>
        <div className="relative flex items-center gap-3">
          <span className="icon-medallion h-14 w-14 shrink-0" style={{ background: "rgba(255,255,255,.22)", border: "1px solid rgba(255,255,255,.45)" }}>
            <Crown className="h-7 w-7" />
          </span>
          <div>
            <h2 className="font-display text-xl font-black">{ar ? "إدارة متقدمة 👑" : "Advanced admin 👑"}</h2>
            <p className="mt-1 text-sm text-white/85">
              {ar ? "10 خواص جديدة: نشاط حي، نمو، تحليلات، كاشف ضعف، جدولة إعلانات، نقاط جماعية، تصدير شرائح، صحة محتوى، سجل تدقيق وتحكم في المنصة."
                : "10 new powers: live feed, growth, analytics, weak-spot detector, announcement scheduler, bulk points, segment export, content health, audit log and platform control."}
            </p>
          </div>
        </div>
      </div>)}
      {msg && <p role="status" className="mb-3 rounded-2xl px-4 py-2.5 text-sm font-bold"
        style={msg.ok ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>{msg.text}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {/* 1 live feed */}
        <PlusCard group="monitor" icon={<Activity className="h-5 w-5" />} tone="linear-gradient(135deg,#dc2626,#ea580c)"
          title={ar ? "١ · النشاط الحي" : "1 · Live activity feed"}
          desc={ar ? "أحدث التسجيلات والامتحانات والنتائج، بتتحدث لوحدها كل ١٥ ثانية." : "Newest sign-ups, attempts and results, auto-refreshing every 15 seconds."}>
          {d.feed.length === 0 ? <p className="text-sm text-dim">{ar ? "لسه مفيش نشاط." : "No activity yet."}</p> : (
            <ul className="space-y-1.5">
              {d.feed.slice(0, 10).map((f, i) => (
                <li key={i} className="flex items-center gap-2 rounded-2xl bg-surface2 px-3 py-2 text-sm">
                  <span aria-hidden="true">{f.kind === "user" ? "🆕" : f.kind === "attempt" ? "📝" : "🎮"}</span>
                  <span className="min-w-0 flex-1 truncate font-bold">{f.text}</span>
                  <time className="shrink-0 text-xs text-dim">{new Date(f.at).toLocaleString(ar ? "ar-EG" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>
                </li>
              ))}
            </ul>
          )}
        </PlusCard>

        {/* 2 growth */}
        <PlusCard group="monitor" icon={<BarChart3 className="h-5 w-5" />} tone="linear-gradient(135deg,#2563eb,#7c3aed)"
          title={ar ? "٢ · نمو المنصة (١٤ يوم)" : "2 · Platform growth (14 days)"}
          desc={ar ? "حسابات جديدة (ذهبي) وامتحانات (أزرق) كل يوم من البيانات الحقيقية." : "New accounts (gold) and attempts (blue) per day, from real data."}>
          <div className="flex h-32 items-end gap-1" role="img"
            aria-label={ar ? `رسم نمو: ${d.growth.reduce((s, g) => s + g.users, 0)} حساب جديد و${d.growth.reduce((s, g) => s + g.attempts, 0)} امتحان في ١٤ يوم` : "Growth chart, last 14 days"}>
            {d.growth.map((g) => (
              <div key={g.day} className="flex flex-1 items-end justify-center gap-0.5" title={`${g.day}: ${g.users} / ${g.attempts}`}>
                <span className="w-1.5 rounded-t" style={{ height: `${Math.max(3, (g.users / maxGrowth) * 100)}%`, background: "#f59e0b" }} />
                <span className="w-1.5 rounded-t" style={{ height: `${Math.max(3, (g.attempts / maxGrowth) * 100)}%`, background: "#2563eb" }} />
              </div>
            ))}
          </div>
          <p className="mt-2 text-sm font-bold text-dim">
            {ar ? `آخر ١٤ يوم: ${d.growth.reduce((s, g) => s + g.users, 0)} حساب جديد · ${d.growth.reduce((s, g) => s + g.attempts, 0)} امتحان`
              : `Last 14 days: ${d.growth.reduce((s, g) => s + g.users, 0)} new accounts · ${d.growth.reduce((s, g) => s + g.attempts, 0)} attempts`}
          </p>
        </PlusCard>

        {/* 3 analytics */}
        <PlusCard group="monitor" icon={<Trophy className="h-5 w-5" />} tone="linear-gradient(135deg,#b45309,#f59e0b)"
          title={ar ? "٣ · تحليلات الأوائل والمواد" : "3 · Top students & subjects"}
          desc={ar ? "أعلى الطلاب نقاطًا، وأكتر المواد امتحانًا بدقة إجاباتها." : "Highest-points students, and most-attempted subjects with accuracy."}>
          <ol className="space-y-1.5">
            {d.topStudents.slice(0, 5).map((s, i) => (
              <li key={i} className="flex items-center gap-2 rounded-2xl bg-surface2 px-3 py-2 text-sm">
                <span className="font-display font-black" style={{ color: "var(--gold)" }}>{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-bold">{s.name}{s.grade ? ` · ${gradeName(s.grade, lang)}` : ""}</span>
                <span className="shrink-0 text-xs font-bold text-dim">{s.points} {ar ? "نقطة" : "pts"} · {s.exams} {ar ? "امتحان" : "exams"} · {s.accuracy}٪</span>
              </li>
            ))}
            {d.topStudents.length === 0 && <li className="text-sm text-dim">{ar ? "لسه مفيش طلاب." : "No students yet."}</li>}
          </ol>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {d.subjects.slice(0, 8).map((s) => (
              <span key={s.subject} className="rounded-full bg-accentsoft px-2.5 py-1 text-xs font-black text-accent">
                {subjectName(s.subject, lang)} · {s.attempts} · {s.accuracy}٪
              </span>
            ))}
          </div>
        </PlusCard>

        {/* 4 weak detector */}
        <PlusCard group="monitor" icon={<Gauge className="h-5 w-5" />} tone="linear-gradient(135deg,#be123c,#7c2d12)"
          title={ar ? "٤ · كاشف نقاط الضعف" : "4 · Weak-spot detector"}
          desc={ar ? "الأسئلة اللي الطلاب بيغلطوا فيها أكتر، والمواد الأضعف دقة — عشان تعرف تركز على إيه." : "Most-missed questions and lowest-accuracy subjects, so you know where to focus."}>
          {d.weakQuestions.length > 0 ? (
            <ul className="space-y-1.5">
              {d.weakQuestions.slice(0, 5).map((w, i) => (
                <li key={i} className="rounded-2xl bg-surface2 px-3 py-2 text-sm">
                  <span className="font-bold">{w.q}</span>
                  <span className="mt-0.5 block text-xs font-bold" style={{ color: "var(--bad)" }}>
                    {subjectName(w.subject, lang)} · {ar ? `غلط ${w.wrong} من ${w.seen}` : `${w.wrong} wrong of ${w.seen}`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-dim">{ar ? "لسه مفيش أسئلة ضعيفة متسجلة — دي المواد الأضعف دقة:" : "No weak questions recorded yet — lowest-accuracy subjects:"}</p>
          )}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {weakSubjects.map((s) => (
              <span key={s.subject} className="rounded-full px-2.5 py-1 text-xs font-black" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                {subjectName(s.subject, lang)} · {s.accuracy}٪
              </span>
            ))}
          </div>
        </PlusCard>

        {/* 5 scheduler */}
        <PlusCard group="control" icon={<CalendarClock className="h-5 w-5" />} tone="linear-gradient(135deg,#0891b2,#155e75)"
          title={ar ? "٥ · جدولة الإعلانات والمسابقات" : "5 · Announcement scheduler"}
          desc={ar ? "اكتب الإعلان أو المسابقة وحدد ميعاده، وهيتنشر لوحده ويوصل للطلاب." : "Write it, pick the time, and it publishes itself to students."}>
          <div className="space-y-2">
            <label htmlFor="plus-sched-title" className="sr-only">{ar ? "عنوان الإعلان" : "Announcement title"}</label>
            <input id="plus-sched-title" value={schedTitle} onChange={(e) => setSchedTitle(e.target.value)}
              placeholder={ar ? "العنوان" : "Title"} className={inputCls} {...FIELDS.adminScheduleAnnouncement.title} />
            <label htmlFor="plus-sched-body" className="sr-only">{ar ? "نص الإعلان" : "Announcement body"}</label>
            <textarea id="plus-sched-body" value={schedBody} onChange={(e) => setSchedBody(e.target.value)}
              placeholder={ar ? "النص" : "Body"} rows={2} className={inputCls} {...FIELDS.adminScheduleAnnouncement.body} />
            <div className="flex flex-wrap gap-2">
              <label htmlFor="plus-sched-kind" className="sr-only">{ar ? "النوع" : "Kind"}</label>
              <select id="plus-sched-kind" value={schedKind} onChange={(e) => setSchedKind(e.target.value as "announcement" | "contest")} className="rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink">
                <option value="announcement">{ar ? "إعلان" : "Announcement"}</option>
                <option value="contest">{ar ? "مسابقة" : "Contest"}</option>
              </select>
              <label htmlFor="plus-sched-grade" className="sr-only">{ar ? "الصف المستهدف" : "Target grade"}</label>
              <select id="plus-sched-grade" value={schedGrade} onChange={(e) => setSchedGrade(e.target.value)} className="rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink">
                <option value="">{ar ? "كل الطلاب" : "All students"}</option>
                {GRADES.map((g) => <option key={g} value={g}>{gradeName(g, lang)}</option>)}
              </select>
              <label htmlFor="plus-sched-when" className="sr-only">{ar ? "ميعاد النشر" : "Publish time"}</label>
              <input id="plus-sched-when" type="datetime-local" value={schedWhen} onChange={(e) => setSchedWhen(e.target.value)}
                className="rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink" />
            </div>
            <button type="button" className={btnCls} disabled={schedM.isPending || !schedTitle.trim() || !schedBody.trim() || !schedWhen}
              onClick={() => schedM.mutate()}>
              {ar ? "جدولة النشر" : "Schedule it"}
            </button>
            {d.scheduled.length > 0 && (
              <ul className="space-y-1.5">
                {d.scheduled.map((s) => (
                  <li key={s.id} className="flex items-center gap-2 rounded-2xl bg-surface2 px-3 py-2 text-sm">
                    <Megaphone className="h-4 w-4 shrink-0 text-accent" />
                    <span className="min-w-0 flex-1 truncate font-bold">{s.title}</span>
                    <time className="shrink-0 text-xs text-dim">{new Date(s.publishAt).toLocaleString(ar ? "ar-EG" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>
                    <button type="button" aria-label={ar ? `إلغاء ${s.title}` : `Cancel ${s.title}`}
                      onClick={() => cancelM.mutate(s.id)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-dim transition active:scale-95" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </PlusCard>

        {/* 6+7 segment: bulk points + export share the segment picker */}
        <PlusCard group="control" icon={<Users className="h-5 w-5" />} tone="linear-gradient(135deg,#059669,#065f46)"
          title={ar ? "٦+٧ · شرائح الطلاب: نقاط جماعية وتصدير" : "6+7 · Segments: bulk points & export"}
          desc={ar ? "اختار شريحة (دور و/أو صف) وادّيها نقاط مرة واحدة، أو صدّرها ملف CSV ببيانات نشاطها." : "Pick a segment (role and/or grade), grant it points at once, or export it as CSV with activity data."}>
          <div className="flex flex-wrap gap-2">
            <label htmlFor="plus-seg-role" className="sr-only">{ar ? "الدور" : "Role"}</label>
            <select id="plus-seg-role" value={segRole} onChange={(e) => setSegRole(e.target.value)} className="rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink">
              <option value="">{ar ? "كل الأدوار" : "All roles"}</option>
              <option value="student">{ar ? "طلاب" : "Students"}</option>
              <option value="parent">{ar ? "أولياء أمور" : "Parents"}</option>
              <option value="teacher">{ar ? "معلمون" : "Teachers"}</option>
              <option value="admin">{ar ? "مديرون" : "Admins"}</option>
            </select>
            <label htmlFor="plus-seg-grade" className="sr-only">{ar ? "الصف" : "Grade"}</label>
            <select id="plus-seg-grade" value={segGrade} onChange={(e) => setSegGrade(e.target.value)} className="rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink">
              <option value="">{ar ? "كل الصفوف" : "All grades"}</option>
              {GRADES.map((g) => <option key={g} value={g}>{gradeName(g, lang)}</option>)}
            </select>
            <label htmlFor="plus-bulk-amount" className="sr-only">{ar ? "عدد النقاط" : "Points amount"}</label>
            <input id="plus-bulk-amount" type="number" inputMode="numeric" value={bulkAmount}
              onChange={(e) => setBulkAmount(e.target.value)} min={-10000} max={10000}
              className="w-28 rounded-2xl border border-line bg-surface2 px-3 py-2.5 text-sm font-bold text-ink" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnCls} disabled={bulkM.isPending} onClick={() => bulkM.mutate()}>
              <Star className="me-1 inline h-4 w-4" />{ar ? "تطبيق النقاط على الشريحة" : "Apply points to segment"}
            </button>
            <button type="button" disabled={exportM.isPending} onClick={() => exportM.mutate()}
              className="rounded-full border border-line px-4 py-2.5 text-sm font-black text-accent transition active:scale-95 disabled:opacity-50">
              <Download className="me-1 inline h-4 w-4" />{ar ? "تصدير CSV" : "Export CSV"}
            </button>
          </div>
          <p className="mt-2 text-xs font-bold text-dim">{ar ? "رقم سالب = خصم. الحسابات المحظورة بتتخطى." : "Negative amount = deduct. Banned accounts are skipped."}</p>
        </PlusCard>

        {/* 8 content health */}
        <PlusCard group="monitor" icon={<HeartPulse className="h-5 w-5" />} tone="linear-gradient(135deg,#0d9488,#2563eb)"
          title={ar ? "٨ · صحة المحتوى" : "8 · Content health"}
          desc={ar ? "عدّادات حية لمحتوى المنصة ونشاطها في نظرة واحدة." : "Live counters for platform content and activity at a glance."}>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              [d.health.users, ar ? "حساب" : "Accounts"],
              [d.health.attempts, ar ? "امتحان" : "Attempts"],
              [d.health.gameResults, ar ? "نتيجة لعبة" : "Game results"],
              [VIDEOS.length, ar ? "درس فيديو" : "Video lessons"],
              [d.health.announcements, ar ? "إعلان ومسابقة" : "Announcements"],
              [d.health.facts, ar ? "حقيقة منهج" : "Curriculum facts"],
              [d.health.contests, ar ? "مسابقة رسمية" : "Contests"],
              [d.health.cheatAttempts, ar ? "محاولة غش" : "Cheat attempts"],
              [d.scheduled.length, ar ? "مجدول للنشر" : "Scheduled"],
            ].map(([v, label]) => (
              <div key={String(label)} className="rounded-2xl bg-surface2 px-2 py-3">
                <p className="font-display text-lg font-black">{Number(v).toLocaleString(ar ? "ar-EG" : "en-GB")}</p>
                <p className="text-[11px] font-bold text-dim">{label}</p>
              </div>
            ))}
          </div>
        </PlusCard>

        {/* 9 platform control */}
        <PlusCard group="control" icon={<Wrench className="h-5 w-5" />} tone="linear-gradient(135deg,#92400e,#dc2626)"
          title={ar ? "٩ · التحكم في المنصة" : "9 · Platform control"}
          desc={ar ? "شريط صيانة يظهر لكل الزوار، وأدوات مميزة بتتسلط عليها الأضواء فوق الموقع." : "A maintenance banner for every visitor, and featured tools spotlighted across the site."}>
          <Toggle on={maintOn ?? d.control.maintenanceOn} label={ar ? "شريط الصيانة" : "Maintenance banner"}
            onClick={() => setMaintOn(!(maintOn ?? d.control.maintenanceOn))} />
          <label htmlFor="plus-maint-text" className="mt-3 block text-sm font-bold">{ar ? "نص الشريط" : "Banner text"}</label>
          <input id="plus-maint-text" value={maintText ?? d.control.maintenanceText}
            onChange={(e) => setMaintText(e.target.value)} {...FIELDS.adminSetPlatformControl.maintenanceText}
            placeholder={ar ? "مثال: بنطوّر المنصة الليلة من ١٢ لـ ١" : "e.g. Upgrading tonight, 12–1"} className={`${inputCls} mt-1`} />
          <label htmlFor="plus-featured" className="mt-3 block text-sm font-bold">{ar ? "الأدوات المميزة (افصل بفاصلة)" : "Featured tools (comma separated)"}</label>
          <input id="plus-featured" value={featuredText ?? d.control.featured.join("، ")}
            onChange={(e) => setFeaturedText(e.target.value)}
            placeholder={ar ? "المساعد الذكي، اللغات، الفيديوهات" : "Smart assistant, Languages, Videos"} className={`${inputCls} mt-1`} />
          <button type="button" className={`${btnCls} mt-3`} disabled={controlM.isPending} onClick={() => controlM.mutate()}>
            {ar ? "حفظ ونشر للكل" : "Save & publish to all"}
          </button>
        </PlusCard>

        {/* 10 audit log */}
        <PlusCard group="data" icon={<History className="h-5 w-5" />} tone="linear-gradient(135deg,#334155,#0f172a)"
          title={ar ? "١٠ · سجل تدقيق الإدارة" : "10 · Admin audit log"}
          desc={ar ? "كل إجراء إداري جديد بيتسجل هنا: مين، عمل إيه، وإمتى." : "Every new admin action is recorded here: who, what, and when."}>
          {d.audit.length === 0 ? (
            <p className="text-sm text-dim">{ar ? "لسه مفيش إجراءات متسجلة — جرّب النقاط الجماعية أو التحكم في المنصة." : "No actions logged yet — try bulk points or platform control."}</p>
          ) : (
            <ul className="space-y-1.5">
              {d.audit.slice(0, 10).map((a, i) => (
                <li key={i} className="flex items-center gap-2 rounded-2xl bg-surface2 px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate font-bold">{a.adminName} · {a.action} · {a.detail}</span>
                  <time className="shrink-0 text-xs text-dim">{new Date(a.at).toLocaleString(ar ? "ar-EG" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>
                </li>
              ))}
            </ul>
          )}
        </PlusCard>
      </div>
    </div>
  );
}
