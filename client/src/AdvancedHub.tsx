// Unified advanced hubs (2026-12-29, owner's order): there is no separate
// «إعدادات أسطورية» section any more — all 20 advanced settings features
// live in ONE «إعدادات متقدمة», organised into sub-groups with search.
// The admin waves are merged the same way into ONE «إدارة متقدمة»
// (20 powers). Both editions, AR/EN. The feature cards themselves stay
// in SettingsAdminPlus / SettingsAdminPlus2 and hide/show through
// PlusFilterContext; this file owns the single hero, the search box,
// the group chips and the searchable index (titles + synonyms).
import { useMemo, useState, type ReactNode } from "react";
import { Crown, Search, Sparkles, X } from "lucide-react";
import type { Lang } from "./i18n";
import {
  AdminPlus, PlusFilterContext, SettingsPlus, plusNorm,
} from "./SettingsAdminPlus";
import { AdminPlus2, SettingsPlus2 } from "./SettingsAdminPlus2";

interface HubGroup { id: string; ar: string; en: string; emoji: string }
interface HubEntry { group: string; ar: string; en: string; kw: string; weight?: number }

const SETTINGS_GROUPS: HubGroup[] = [
  { id: "study", ar: "المذاكرة والتركيز", en: "Study & focus", emoji: "📚" },
  { id: "sound", ar: "الصوت والإشعارات", en: "Sound & alerts", emoji: "🔔" },
  { id: "look", ar: "الشكل والراحة", en: "Look & comfort", emoji: "🎨" },
  { id: "data", ar: "البيانات والأمان", en: "Data & safety", emoji: "🛡️" },
];

const SETTINGS_INDEX: HubEntry[] = [
  { group: "study", ar: "تذكير المذاكرة", en: "Study reminders", kw: "منبه ميعاد أيام تنبيه reminder alarm schedule days" },
  { group: "study", ar: "الهدف اليومي", en: "Daily goal", kw: "أسئلة كل يوم تقدم goal questions target" },
  { group: "study", ar: "وضع التركيز", en: "Focus mode", kw: "حجب تشتيت مؤقت focus block distractions" },
  { group: "study", ar: "شكل مؤقّت الامتحان", en: "Exam timer style", kw: "وقت ساعة عد تنازلي timer countdown clock" },
  { group: "sound", ar: "الصوت والاهتزاز", en: "Sound & haptics", kw: "مؤثرات اهتزاز صامت sound vibration mute effects" },
  { group: "sound", ar: "سرعة ونبرة الصوت", en: "Voice speed & pitch", kw: "نطق قراءة صوتية voice speech pitch rate" },
  { group: "look", ar: "القراءة المريحة", en: "Comfortable reading", kw: "خط حجم تباعد عين font size spacing eyes" },
  { group: "data", ar: "توفير البيانات والتخزين", en: "Data saver & storage", kw: "نت باقة مساحة تخزين data storage saver" },
  { group: "look", ar: "إمكانية الوصول", en: "Accessibility", kw: "تباين حركة ألوان contrast motion accessibility" },
  { group: "data", ar: "قفل ولي الأمر", en: "Parental PIN", kw: "رقم سري حماية أهل pin parent lock password" },
  { group: "study", ar: "خطة المذاكرة الذكية", en: "Smart study plan", kw: "جدول أسبوع مواد ضعيفة plan schedule week subjects" },
  { group: "study", ar: "مخطط عدّاد الامتحانات", en: "Exam countdown planner", kw: "مواعيد امتحان تاريخ countdown dates planner" },
  { group: "study", ar: "درع حماية السلسلة", en: "Streak shield", kw: "أيام متتالية حماية streak shield days" },
  { group: "look", ar: "استوديو بانر الملف", en: "Profile banner studio", kw: "خلفية إطار صورة ملف banner frame profile" },
  { group: "sound", ar: "التحكم في الإشعارات", en: "Notification control", kw: "تنبيهات إشعار فئات notifications alerts categories" },
  { group: "sound", ar: "وضع الانغماس اللغوي", en: "Language immersion mode", kw: "لغات عبارات نطق immersion languages phrases" },
  { group: "data", ar: "حزم المواد أوفلاين", en: "Offline subject packs", kw: "تحميل بدون نت مواد offline download packs" },
  { group: "study", ar: "مدرب استراحات الشاشة", en: "Screen-time break coach", kw: "راحة عين شاشة استراحة break screen eyes rest" },
  { group: "look", ar: "واجهة إنجازاتي", en: "Achievement showcase", kw: "شارات أوسمة إنجاز badges achievements showcase" },
  { group: "look", ar: "بطاقة تقدمي للمشاركة", en: "Share my progress card", kw: "مشاركة صورة تقدم نقاط share progress card" },
];

const ADMIN_GROUPS: HubGroup[] = [
  { id: "monitor", ar: "المراقبة والتحليلات", en: "Monitoring & analytics", emoji: "📡" },
  { id: "control", ar: "التحكم والمسابقات", en: "Control & contests", emoji: "🎛️" },
  { id: "data", ar: "البيانات والأمان", en: "Data & safety", emoji: "🗄️" },
];

const ADMIN_INDEX: HubEntry[] = [
  { group: "monitor", ar: "النشاط الحي", en: "Live activity feed", kw: "تسجيلات امتحانات نتائج مباشر live feed activity" },
  { group: "monitor", ar: "نمو المنصة", en: "Platform growth", kw: "رسم بياني أيام نمو growth chart days" },
  { group: "monitor", ar: "تحليلات الأوائل والمواد", en: "Top students & subjects", kw: "أوائل مواد ترتيب top subjects analytics" },
  { group: "monitor", ar: "كاشف نقاط الضعف", en: "Weak-spot detector", kw: "ضعف أخطاء مواد weak detector mistakes" },
  { group: "control", ar: "جدولة الإعلانات والمسابقات", en: "Announcement scheduler", kw: "إعلان مسابقة موعد scheduler announcements contests" },
  { group: "control", ar: "شرائح الطلاب", en: "Segments: bulk points & export", kw: "نقاط جماعية تصدير csv شرائح bulk points export segments", weight: 2 },
  { group: "monitor", ar: "صحة المحتوى", en: "Content health", kw: "بنوك أسئلة محتوى content health banks" },
  { group: "control", ar: "التحكم في المنصة", en: "Platform control", kw: "صيانة إيقاف تشغيل maintenance platform control" },
  { group: "data", ar: "سجل تدقيق الإدارة", en: "Admin audit log", kw: "سجل عمليات تدقيق audit log history" },
  { group: "monitor", ar: "التقرير الذكي", en: "Smart insights report", kw: "تحليل تقرير ذكاء insights report analysis" },
  { group: "monitor", ar: "كاشف التسرب والطلاب في خطر", en: "Churn & at-risk detector", kw: "خمول خطر تسرب churn at-risk inactive" },
  { group: "monitor", ar: "كاشف أنماط الغش", en: "Cheating pattern detector", kw: "غش سرعة إجابات cheating detector" },
  { group: "control", ar: "التحكم في البطولة الحية", en: "Live tournament control", kw: "بطولة مباريات مباشر tournament live" },
  { group: "control", ar: "موازنة اقتصاد المكافآت", en: "Reward economy balancer", kw: "نقاط مكافآت اقتصاد rewards economy points" },
  { group: "monitor", ar: "كاشف فجوات المحتوى", en: "Content gap finder", kw: "فجوات دروس ناقص content gaps missing" },
  { group: "control", ar: "اختبار إعلان A/B", en: "A/B announcement test", kw: "تجربة إعلان مقارنة ab test announcement" },
  { group: "control", ar: "مجموعات المدارس والفصول", en: "School & class groups", kw: "مدارس فصول مجموعات schools classes groups" },
  { group: "data", ar: "النسخ الاحتياطي والاستعادة", en: "Backup & restore", kw: "نسخة احتياطية استرجاع backup restore" },
  { group: "monitor", ar: "مراقب صحة النظام", en: "System health monitor", kw: "خادم نظام صحة system health server" },
];

function Hub({ lang, title, desc, gradient, icon, groups, index, searchPh, children }: {
  lang: Lang; title: string; desc: string; gradient: string; icon: ReactNode;
  groups: HubGroup[]; index: HubEntry[]; searchPh: string; children: ReactNode;
}) {
  const ar = lang === "ar";
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("all");
  const total = index.reduce((sum, e) => sum + (e.weight ?? 1), 0);
  const labels = useMemo(
    () => Object.fromEntries(groups.map((g) => [g.id, ar ? `${g.emoji} ${g.ar}` : `${g.emoji} ${g.en}`])),
    [groups, ar],
  );
  const groupCount = (id: string) =>
    index.filter((e) => e.group === id).reduce((sum, e) => sum + (e.weight ?? 1), 0);
  const visible = useMemo(() => {
    const q = plusNorm(query);
    return index
      .filter((e) => group === "all" || e.group === group)
      .filter((e) => {
        if (!q) return true;
        const g = groups.find((x) => x.id === e.group);
        return plusNorm(`${e.ar} ${e.en} ${e.kw} ${g?.ar ?? ""} ${g?.en ?? ""}`).includes(q);
      })
      .reduce((sum, e) => sum + (e.weight ?? 1), 0);
  }, [index, groups, group, query]);
  const extra = useMemo<[string, string][]>(() => index.flatMap((e) => {
    const g = groups.find((x) => x.id === e.group);
    const both = `${e.kw} ${g?.ar ?? ""} ${g?.en ?? ""}`;
    return [[e.ar, `${e.en} ${both}`], [e.en, `${e.ar} ${both}`]] as [string, string][];
  }), [index, groups]);
  const filtering = group !== "all" || query.trim() !== "";
  const reset = () => { setQuery(""); setGroup("all"); };
  const nf = new Intl.NumberFormat(ar ? "ar-EG" : "en-GB");

  return (
    <div className="mt-4">
      <div className="interior-hero world-hero mb-4 min-h-36 rounded-[2rem] p-5 text-white" style={{ background: gradient }}>
        <div className="relative flex items-center gap-3">
          <span className="icon-medallion h-14 w-14 shrink-0" style={{ background: "rgba(255,255,255,.22)", border: "1px solid rgba(255,255,255,.45)" }}>
            {icon}
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-black">{title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-white/85">{desc}</p>
          </div>
        </div>
      </div>

      <div className="mb-3 flex items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-1 shadow-sm">
        <Search className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
        <input
          type="search" value={query} onChange={(e) => setQuery(e.target.value)}
          aria-label={searchPh} placeholder={searchPh}
          className="min-h-11 min-w-0 flex-1 bg-transparent text-base font-bold text-ink outline-none placeholder:font-normal placeholder:text-dim"
        />
        {query && (
          <button type="button" onClick={() => setQuery("")}
            aria-label={ar ? "مسح البحث" : "Clear search"}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface2 text-dim transition active:scale-95">
            <X className="h-4.5 w-4.5" />
          </button>
        )}
      </div>

      <nav className="mb-2 flex flex-wrap gap-2" aria-label={ar ? "مجموعات الميزات" : "Feature groups"}>
        {[{ id: "all", ar: "الكل", en: "All", emoji: "✨" }, ...groups].map((g) => {
          const active = group === g.id;
          const count = g.id === "all" ? total : groupCount(g.id);
          return (
            <button key={g.id} type="button" aria-pressed={active} onClick={() => setGroup(g.id)}
              className="rounded-full border px-3.5 py-2 text-sm font-black shadow-sm transition active:scale-95"
              style={active
                ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" }
                : { background: "var(--surface)", color: "var(--accent)", borderColor: "var(--border)" }}>
              {g.emoji} {ar ? g.ar : g.en} · {nf.format(count)}
            </button>
          );
        })}
      </nav>

      {filtering && (
        <p className="mb-1 flex flex-wrap items-center gap-2 text-sm font-bold text-dim" role="status">
          {ar ? `عرض ${nf.format(visible)} من ${nf.format(total)}` : `Showing ${nf.format(visible)} of ${nf.format(total)}`}
          <button type="button" onClick={reset}
            className="rounded-full bg-accentsoft px-3 py-1 text-xs font-black text-accent transition active:scale-95">
            {ar ? "عرض الكل" : "Show all"}
          </button>
        </p>
      )}

      {visible === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-surface p-6 text-center">
          <Search className="mx-auto mb-2 h-9 w-9 text-dim" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-dim">
            {ar ? `مفيش ميزة مطابقة لـ«${query}» — جرّب كلمة أقصر أو امسح البحث.` : `No feature matches “${query}” — try a shorter word or clear the search.`}
          </p>
          <button type="button" onClick={reset}
            className="mt-3 rounded-xl bg-accent px-4 py-2.5 font-bold text-white transition active:scale-95">
            {ar ? "عرض كل الميزات" : "Show every feature"}
          </button>
        </div>
      ) : (
        <PlusFilterContext.Provider value={{ query, group, labels, extra }}>
          {children}
        </PlusFilterContext.Provider>
      )}
    </div>
  );
}

export function AdvancedSettingsHub({ lang, token, userId, userName, grade }: {
  lang: Lang; token: string | null; userId: number; userName: string; grade: string | null;
}) {
  const ar = lang === "ar";
  return (
    <Hub
      lang={lang}
      title={ar ? "إعدادات متقدمة ✨" : "Advanced settings ✨"}
      desc={ar
        ? "٢٠ ميزة في مكان واحد منظمة في ٤ مجموعات: مذاكرة وتركيز، صوت وإشعارات، شكل وراحة، بيانات وأمان — ابحث أو اختر مجموعة، وكلها بتتحفظ لحسابك وبتشتغل فورًا."
        : "20 features in one place, organised in 4 groups: study & focus, sound & alerts, look & comfort, data & safety — search or pick a group; everything saves to your account and applies instantly."}
      gradient="linear-gradient(135deg,#312e81,#0f766e 55%,#b45309)"
      icon={<Sparkles className="h-7 w-7" />}
      groups={SETTINGS_GROUPS}
      index={SETTINGS_INDEX}
      searchPh={ar ? "ابحث في الإعدادات المتقدمة… تذكير، قفل، إشعارات" : "Search advanced settings… reminder, lock, alerts"}
    >
      <SettingsPlus lang={lang} token={token} userId={userId} embedded />
      <SettingsPlus2 lang={lang} token={token} userId={userId} userName={userName} grade={grade} embedded />
    </Hub>
  );
}

export function AdvancedAdminHub({ lang, token }: { lang: Lang; token: string }) {
  const ar = lang === "ar";
  return (
    <Hub
      lang={lang}
      title={ar ? "إدارة متقدمة 👑" : "Advanced admin 👑"}
      desc={ar
        ? "٢٠ خاصية إدارة في مكان واحد منظمة في ٣ مجموعات: مراقبة وتحليلات، تحكم ومسابقات، بيانات وأمان — ابحث أو اختر مجموعة."
        : "20 admin powers in one place, organised in 3 groups: monitoring & analytics, control & contests, data & safety — search or pick a group."}
      gradient="linear-gradient(135deg,#450a0a,#7c2d12 55%,#312e81)"
      icon={<Crown className="h-7 w-7" />}
      groups={ADMIN_GROUPS}
      index={ADMIN_INDEX}
      searchPh={ar ? "ابحث في أدوات الإدارة… غش، بطولة، نسخ احتياطي" : "Search admin tools… cheating, tournament, backup"}
    >
      <AdminPlus lang={lang} token={token} embedded />
      <AdminPlus2 lang={lang} token={token} embedded />
    </Hub>
  );
}
