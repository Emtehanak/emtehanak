// مدينتي التعليمية — the learning city: a little city that GROWS
// with the student's real study. Every building is unlocked by a
// real number from the account — exams finished, questions answered,
// game points, day streak, certificates — computed live from the
// platform's own stats actions; nothing is decorative-only: a locked
// building shows exactly what is missing to build it, and the city
// visibly fills in as the student studies.

import { useQuery } from "@tanstack/react-query";
import {
BookOpen, Building2, ChevronLeft, ChevronRight, FlaskConical,
Landmark, Library, Moon, School, Sun, Trophy,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

interface BuildingDef {
  id: string;
  icon: typeof School;
  nameAr: string; nameEn: string;
  descAr: string; descEn: string;
  metric: (s: CityStats) => number;
  target: number;
  unitAr: string; unitEn: string;
  x: number; y: number; // % position in the city scene
}

interface CityStats {
  exams: number;
  questions: number;
  points: number;
  streak: number;
  certs: number;
  games: number;
}

const BUILDINGS: BuildingDef[] = [
  { id: "school", icon: School, nameAr: "المدرسة", nameEn: "School", descAr: "أول مبنى في مدينتك — بيتبني مع أول امتحان تخلصه.", descEn: "Your city's first building — built with your first finished exam.", metric: (s) => s.exams, target: 1, unitAr: "امتحان", unitEn: "exams", x: 16, y: 58 },
  { id: "library", icon: Library, nameAr: "المكتبة", nameEn: "Library", descAr: "تتفتح لما تجاوب 100 سؤال.", descEn: "Opens when you answer 100 questions.", metric: (s) => s.questions, target: 100, unitAr: "سؤال", unitEn: "questions", x: 36, y: 42 },
  { id: "lab", icon: FlaskConical, nameAr: "المعمل", nameEn: "Lab", descAr: "يتبني لما تخلص 5 امتحانات.", descEn: "Built when you finish 5 exams.", metric: (s) => s.exams, target: 5, unitAr: "امتحانات", unitEn: "exams", x: 58, y: 55 },
  { id: "park", icon: BookOpen, nameAr: "حديقة القراءة", nameEn: "Reading Garden", descAr: "تكبر مع سلسلة أيام لعبك — 3 أيام ورا بعض.", descEn: "Grows with your play streak — 3 days in a row.", metric: (s) => s.streak, target: 3, unitAr: "أيام متتالية", unitEn: "day streak", x: 78, y: 40 },
  { id: "stadium", icon: Trophy, nameAr: "ملعب الأبطال", nameEn: "Champions Stadium", descAr: "يتبني لما تجمع 500 نقطة من الألعاب والتحديات.", descEn: "Built when you collect 500 game & challenge points.", metric: (s) => s.points, target: 500, unitAr: "نقطة", unitEn: "points", x: 24, y: 78 },
  { id: "museum", icon: Landmark, nameAr: "متحف الإنجازات", nameEn: "Achievement Museum", descAr: "يفتح أبوابه مع أول شهادة تكسبها.", descEn: "Opens its doors with your first earned certificate.", metric: (s) => s.certs, target: 1, unitAr: "شهادة", unitEn: "certificates", x: 48, y: 76 },
  { id: "tower", icon: Building2, nameAr: "برج التفوق", nameEn: "Excellence Tower", descAr: "أعلى مبنى في المدينة — لما تجاوب 1000 سؤال.", descEn: "The city's tallest building — when you answer 1,000 questions.", metric: (s) => s.questions, target: 1000, unitAr: "سؤال", unitEn: "questions", x: 70, y: 72 },
  { id: "arcade", icon: Trophy, nameAr: "صالة الألعاب", nameEn: "Games Hall", descAr: "تتفتح بعد 10 جولات ألعاب وتحديات.", descEn: "Opens after 10 game & challenge rounds.", metric: (s) => s.games, target: 10, unitAr: "جولات", unitEn: "rounds", x: 88, y: 62 },
];

export function CityScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
  const attemptsQ = useQuery({
    queryKey: ["cityAttempts", token],
    queryFn: () => api.listAttempts({ token: token ?? undefined, limit: 1 }),
    enabled: Boolean(token),
  });
  const gamesQ = useQuery({
    queryKey: ["gameStats", token, localToday()],
    queryFn: () => api.getGameStats({ token: token ?? undefined, today: localToday() }),
    enabled: Boolean(token),
  });
  const certsQ = useQuery({
    queryKey: ["certificates", token],
    queryFn: () => api.getCertificates({ token: token ?? "" }),
    enabled: Boolean(token),
  });

  const stats: CityStats = {
    exams: attemptsQ.data?.stats.exams ?? 0,
    questions: attemptsQ.data?.stats.questionsAnswered ?? 0,
    points: gamesQ.data?.totalPoints ?? 0,
    streak: gamesQ.data?.longestStreak ?? 0,
    certs: certsQ.data?.certificates.filter((c) => c.earned).length ?? 0,
    games: gamesQ.data?.gamesPlayed ?? 0,
  };
  const builtCount = BUILDINGS.filter((b) => stats && b.metric(stats) >= b.target).length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Building2 className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مدينتي التعليمية", "My Learning City")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!token ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {L(lang, "سجّل دخولك عشان مدينتك تتبني من مذاكرتك الحقيقية وتفضل محفوظة في حسابك.", "Sign in so your city is built from your real study and saved on your account.")}
        </p>
      ) : (
        <>
          <p className="mb-3 text-sm leading-relaxed text-dim">
            {L(lang, `مدينتك بتكبر بمذاكرتك الحقيقية: ${builtCount} من ${BUILDINGS.length} مباني اتبنت لحد دلوقتي. كل مبنى مكتوب تحته بيحتاج إيه عشان يتبني.`,
              `Your city grows with your real study: ${builtCount} of ${BUILDINGS.length} buildings built so far. Each building below says exactly what it needs.`)}
          </p>

          {/* City scene */}
          <div className="relative overflow-hidden rounded-3xl border border-line shadow-sm"
            style={{ background: theme === "dark" ? "linear-gradient(180deg,#12283d 0%,#1d3a2a 70%,#274435 100%)" : "linear-gradient(180deg,#bfe6f7 0%,#e8f6df 68%,#cdeac0 100%)", minHeight: 300 }}
            role="img" aria-label={L(lang, "مشهد مدينتك التعليمية", "Your learning city scene")}>
            <svg viewBox="0 0 100 60" className="block w-full" aria-hidden="true">
              <ellipse cx="85" cy="8" rx="6" ry="6" fill={theme === "dark" ? "#f5f0c8" : "#ffd94d"} opacity="0.9" />
              <path d="M0 52 Q25 46 50 51 T100 50 L100 60 L0 60 Z" fill={theme === "dark" ? "#1c4630" : "#9ed69a"} />
              <path d="M0 56 Q30 53 60 56 T100 55 L100 60 L0 60 Z" fill={theme === "dark" ? "#26573c" : "#7cc47f"} />
              <path d="M6 55 C30 50 70 58 94 53" stroke={theme === "dark" ? "#3d7a55" : "#e8dcc0"} strokeWidth="2.4" fill="none" strokeDasharray="4 3" />
            </svg>
            {BUILDINGS.map((b) => {
              const built = b.metric(stats) >= b.target;
              return (
                <span key={b.id} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                  style={{ left: `${b.x}%`, top: `${b.y}%` }}>
                  <span className="flex items-center justify-center rounded-2xl shadow"
                    style={{
                      width: 44, height: 44,
                      background: built ? "var(--accent)" : "rgba(120,120,120,0.35)",
                      color: built ? "#fff" : "rgba(255,255,255,0.75)",
                      border: built ? "2px solid #fff" : "2px dashed rgba(255,255,255,0.6)",
                      filter: built ? undefined : "grayscale(1)",
                    }}>
                    <b.icon style={{ width: 22, height: 22 }} />
                  </span>
                  <span className="mt-0.5 whitespace-nowrap rounded-full px-1.5 py-px text-[9px] font-bold shadow-sm"
                    style={{ background: "rgba(255,255,255,0.88)", color: "#274435" }}>
                    {L(lang, b.nameAr, b.nameEn)}{built ? " ✓" : ""}
                  </span>
                </span>
              );
            })}
          </div>

          {/* Building list with real progress */}
          <div className="mt-4 flex flex-col gap-2.5">
            {BUILDINGS.map((b) => {
              const value = b.metric(stats);
              const built = value >= b.target;
              const pct = Math.min(100, Math.round((value / b.target) * 100));
              return (
                <article key={b.id} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                      style={built
                        ? { background: "var(--accent)", color: "#fff" }
                        : { background: "var(--surface-2)", color: "var(--dim)" }}>
                      <b.icon className="h-5.5 w-5.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-display font-bold text-ink">
                        {L(lang, b.nameAr, b.nameEn)}
                        {built && <span className="ms-2 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>{L(lang, "اتبنى ✓", "Built ✓")}</span>}
                      </p>
                      <p className="mt-0.5 text-sm leading-relaxed text-dim">{L(lang, b.descAr, b.descEn)}</p>
                    </div>
                    <span className="shrink-0 text-sm font-black text-ink">
                      {nf.format(Math.min(value, b.target))}/{nf.format(b.target)}
                      <span className="block text-center text-[10px] font-bold text-dim">{L(lang, b.unitAr, b.unitEn)}</span>
                    </span>
                  </div>
                  <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-surface2">
                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: built ? "var(--good)" : "var(--accent)" }} />
                  </div>
                  {!built && (
                    <p className="mt-1.5 text-xs font-bold text-dim">
                      {L(lang, `فاضل ${nf.format(b.target - value)} ${b.unitAr} ويتبني`, `${nf.format(b.target - value)} more ${b.unitEn} to build it`)}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
    </main>
  );
}
