// تقرير التقدم — progress report export (PDF / print).
//
// A tidy one-document report built entirely from the student's real
// server data: identity (name, stage/grade, rank, level), the headline
// numbers (exams, questions, average, best, correct-answer rate, game
// points, day streak), a per-subject grades table computed from the
// account's own attempts, the latest exams, and every official
// certificate the account has claimed (with serial numbers).
//
// "Save as PDF" opens the browser's print dialog scoped — via the
// `report-printing` body class and the @media print rules in
// theme.css — to the report sheet alone, so the student (or a parent)
// can save it as a PDF file or print it on paper. The sheet itself is
// rendered in fixed paper colors so it prints identically from both
// the light and dark themes.

import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
Award, ChevronLeft, ChevronRight, FileDown, Moon, Sun,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { gradeName, stageName, subjectName, t, type Lang } from "./i18n";
import { levelOf, localToday } from "./Games";
import { RankBadge, type RankTier } from "./Rank";
import { AdminBadge } from "./AdminBadge";
import { UserAvatar } from "./UserAvatar";
import { certKindTitleKey } from "./CertQr";

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type RankInfo = NonNullable<ApiResponse<typeof api, "getMe">["rank"]>;
type Attempt = ApiResponse<typeof api, "listAttempts">["attempts"][number];

function fmtDate(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

interface SubjectRow {
  subject: string;
  exams: number;
  questions: number;
  correct: number;
  avgPct: number;
  bestPct: number;
}

function subjectRowsOf(attempts: Attempt[]): SubjectRow[] {
  const bySubject = new Map<string, SubjectRow>();
  for (const a of attempts) {
    const row = bySubject.get(a.subject) ?? {
      subject: a.subject, exams: 0, questions: 0, correct: 0, avgPct: 0, bestPct: 0,
    };
    row.exams += 1;
    row.questions += a.total;
    row.correct += a.correct;
    row.bestPct = Math.max(row.bestPct, a.scorePct);
    bySubject.set(a.subject, row);
  }
  const rows = [...bySubject.values()];
  for (const r of rows) r.avgPct = r.questions > 0 ? Math.round((r.correct / r.questions) * 100) : 0;
  rows.sort((x, y) => y.questions - x.questions);
  return rows;
}

export function ProgressReportScreen({ lang, theme, onToggleTheme, token, user, rank, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser;
  rank: RankInfo | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const nf = useMemo(() => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US"), [lang]);
  const todayLabel = useMemo(
    () => new Date().toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { year: "numeric", month: "long", day: "numeric" }),
    [lang],
  );

  // A report must reflect the student's latest data at the moment it
  // is generated, so all three queries bypass the shared 30s query
  // cache and refetch on every open.
  const attemptsQ = useQuery({
    queryKey: ["reportAttempts", token],
    queryFn: () => api.listAttempts({ token: token ?? undefined, limit: 100 }),
    enabled: !!token,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const statsQ = useQuery({
    queryKey: ["reportGameStats", token],
    queryFn: () => api.getGameStats({ token: token ?? undefined, today: localToday() }),
    enabled: !!token,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const certsQ = useQuery({
    queryKey: ["reportCertificates", token],
    queryFn: () => api.getMyCertificates({ token: token ?? "" }),
    enabled: !!token,
    staleTime: 0,
    refetchOnMount: "always",
  });

  const stats = attemptsQ.data?.stats;
  const attempts = attemptsQ.data?.attempts ?? [];
  const gameStats = statsQ.data;
  const certs = certsQ.data?.certificates ?? [];
  const subjectRows = useMemo(() => subjectRowsOf(attempts), [attempts]);
  const recent = attempts.slice(0, 12);
  // Parent/teacher summary, derived only from the student's own
  // attempts: strongest & weakest subject (by accuracy, min. 10
  // questions so one lucky exam cannot crown a subject), the trend
  // of the latest exams vs the ones before them, and recent
  // activity. No invented numbers — empty when there is no data.
  const insights = useMemo(() => {
    const solid = subjectRows.filter((r) => r.questions >= 10);
    const byAvg = [...solid].sort((x, y) => y.avgPct - x.avgPct);
    const strongest = byAvg[0] ?? null;
    const weakest = byAvg.length > 1 ? byAvg[byAvg.length - 1]! : null;
    const avgOf = (list: Attempt[]) =>
      list.length ? Math.round(list.reduce((sum, a) => sum + a.scorePct, 0) / list.length) : null;
    const latestAvg = avgOf(attempts.slice(0, 5));
    const beforeAvg = avgOf(attempts.slice(5, 10));
    const trend = latestAvg !== null && beforeAvg !== null ? latestAvg - beforeAvg : null;
    const now = Date.now();
    const inDays = (days: number) =>
      attempts.filter((a) => now - new Date(a.createdAt).getTime() <= days * 86_400_000).length;
    return { strongest, weakest, trend, last7: inDays(7), last30: inDays(30) };
  }, [attempts, subjectRows]);
  const level = gameStats ? (gameStats.levelOverride ?? levelOf(gameStats.totalPoints).level) : null;
  const accuracy = stats && stats.questionsAnswered > 0
    ? Math.round((stats.correctTotal / stats.questionsAnswered) * 100)
    : null;
  const ready = attemptsQ.data !== undefined && statsQ.data !== undefined && certsQ.data !== undefined;

  // Never leave the print-scoping class behind if the screen unmounts.
  useEffect(() => () => { document.body.classList.remove("report-printing"); }, []);

  const printReport = () => {
    document.body.classList.add("report-printing");
    const cleanup = () => document.body.classList.remove("report-printing");
    window.addEventListener("afterprint", cleanup, { once: true });
    window.setTimeout(() => window.print(), 80);
    window.setTimeout(cleanup, 3000);
  };

  const statCells: { label: string; value: string }[] = [
    { label: t(lang, "shareCardLevel"), value: level !== null ? nf.format(level) : "—" },
    { label: t(lang, "shareCardPoints"), value: nf.format(rank?.points ?? gameStats?.totalPoints ?? 0) },
    { label: t(lang, "statsExams"), value: nf.format(stats?.exams ?? 0) },
    { label: t(lang, "statsQuestions"), value: nf.format(stats?.questionsAnswered ?? 0) },
    { label: t(lang, "statsAvg"), value: stats && stats.exams ? `${nf.format(Math.round(stats.avgPct))}%` : "—" },
    { label: t(lang, "statsBest"), value: stats && stats.exams ? `${nf.format(Math.round(stats.bestPct))}%` : "—" },
    { label: t(lang, "profileAccuracy"), value: accuracy !== null ? `${nf.format(accuracy)}%` : "—" },
    { label: t(lang, "shareCardCerts"), value: nf.format(certs.length) },
  ];

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <FileDown className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "reportTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-4 text-sm leading-relaxed text-dim">{t(lang, "reportDesc")}</p>

      <button type="button" onClick={printReport} disabled={!ready}
        className="mb-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-50">
        <FileDown className="h-5 w-5" /> {ready ? t(lang, "reportDownloadBtn") : t(lang, "loadingQuestions")}
      </button>

      {/* ---- the printable sheet (fixed paper colors, both themes) ---- */}
      <div id="progress-report-sheet" className="report-sheet overflow-hidden rounded-3xl shadow-md"
        style={{ background: "#ffffff", color: "#17352d", border: "1px solid #e2dbc9" }}>
        {/* header band */}
        <div className="px-5 py-4" style={{ background: "linear-gradient(120deg, #0e6b5c, #0b4a3e)", color: "#ffffff" }}>
          <p className="font-display text-xl font-black">{t(lang, "appName")}</p>
          <p className="mt-0.5 font-display text-base font-bold" style={{ color: "#ffd97a" }}>
            {t(lang, "reportTitle")}
          </p>
          <p className="mt-1 text-xs" style={{ color: "rgba(255,255,255,0.85)" }}>
            {t(lang, "reportGeneratedOn", { d: todayLabel })}
          </p>
        </div>

        <div className="px-5 py-4">
          {/* identity */}
          <div className="flex items-center gap-3.5">
            <UserAvatar source={user} size={64} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-display text-lg font-black">
                <span className="min-w-0">{user.name}</span>
                {user.role === "admin" && <AdminBadge lang={lang} />}
                {rank && <RankBadge tier={rank.tier as RankTier} lang={lang} />}
              </p>
              <p className="mt-0.5 text-sm font-bold" style={{ color: "#5d7169" }}>
                {[user.stage ? stageName(user.stage as "prim" | "prep" | "sec", lang) : "",
                  user.grade ? gradeName(user.grade, lang) : ""].filter(Boolean).join(" · ")}
              </p>
              <p className="mt-0.5 text-xs" style={{ color: "#5d7169" }}>
                {t(lang, "profileMemberSince", { d: fmtDate(user.createdAt, lang) })}
              </p>
            </div>
          </div>

          {/* headline numbers */}
          <div className="mt-4 grid grid-cols-4 gap-2">
            {statCells.map((s) => (
              <div key={s.label} className="rounded-xl px-1.5 py-2.5 text-center" style={{ background: "#f7f5ef" }}>
                <p className="font-display text-base font-black" style={{ color: "#0e6b5c" }}>{s.value}</p>
                <p className="mt-0.5 text-[10px] font-bold leading-tight" style={{ color: "#5d7169" }}>{s.label}</p>
              </div>
            ))}
          </div>

          {!ready && <p className="py-6 text-center text-sm" style={{ color: "#5d7169" }}>{t(lang, "loadingQuestions")}</p>}
          {ready && attempts.length === 0 && (
            <p className="mt-4 rounded-xl border border-dashed px-4 py-5 text-center text-sm leading-relaxed"
              style={{ borderColor: "#e2dbc9", color: "#5d7169" }}>
              {t(lang, "reportNoData")}
            </p>
          )}

          {/* parent / teacher summary */}
          {ready && attempts.length > 0 && (
            <>
              <h2 className="mb-2 mt-5 font-display text-base font-black">
                {lang === "ar" ? "ملخص لولي الأمر والمدرس" : "Parent & teacher summary"}
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl px-3 py-2.5" style={{ background: "#e0f3e7" }}>
                  <p className="text-[11px] font-bold" style={{ color: "#5d7169" }}>
                    {lang === "ar" ? "أقوى مادة" : "Strongest subject"}
                  </p>
                  <p className="font-display text-sm font-black" style={{ color: "#178a50" }}>
                    {insights.strongest
                      ? `${subjectName(insights.strongest.subject, lang)} · ${nf.format(insights.strongest.avgPct)}%`
                      : "—"}
                  </p>
                </div>
                <div className="rounded-xl px-3 py-2.5" style={{ background: "#fbe7e4" }}>
                  <p className="text-[11px] font-bold" style={{ color: "#5d7169" }}>
                    {lang === "ar" ? "مادة تحتاج تركيزًا" : "Needs focus"}
                  </p>
                  <p className="font-display text-sm font-black" style={{ color: "#c93a3a" }}>
                    {insights.weakest
                      ? `${subjectName(insights.weakest.subject, lang)} · ${nf.format(insights.weakest.avgPct)}%`
                      : "—"}
                  </p>
                </div>
                <div className="rounded-xl px-3 py-2.5" style={{ background: "#f7f5ef" }}>
                  <p className="text-[11px] font-bold" style={{ color: "#5d7169" }}>
                    {lang === "ar" ? "اتجاه آخر الامتحانات" : "Recent trend"}
                  </p>
                  <p className="font-display text-sm font-black" style={{ color: "#0e6b5c" }}>
                    {insights.trend === null ? "—"
                      : insights.trend > 0 ? (lang === "ar" ? `تحسّن +${nf.format(insights.trend)}%` : `Improving +${nf.format(insights.trend)}%`)
                      : insights.trend < 0 ? (lang === "ar" ? `تراجع ${nf.format(insights.trend)}%` : `Declining ${nf.format(insights.trend)}%`)
                      : (lang === "ar" ? "ثابت" : "Steady")}
                  </p>
                </div>
                <div className="rounded-xl px-3 py-2.5" style={{ background: "#f7f5ef" }}>
                  <p className="text-[11px] font-bold" style={{ color: "#5d7169" }}>
                    {lang === "ar" ? "نشاط المذاكرة" : "Study activity"}
                  </p>
                  <p className="font-display text-sm font-black" style={{ color: "#0e6b5c" }}>
                    {lang === "ar"
                      ? `${nf.format(insights.last7)} امتحانًا في ٧ أيام · ${nf.format(insights.last30)} في ٣٠ يومًا`
                      : `${nf.format(insights.last7)} exams in 7 days · ${nf.format(insights.last30)} in 30 days`}
                  </p>
                </div>
              </div>
              {insights.weakest && (
                <p className="mt-2.5 rounded-xl px-3 py-2.5 text-sm leading-relaxed" style={{ background: "#fff8e6", color: "#7a5b12" }}>
                  {lang === "ar"
                    ? `توصية: ركّزوا الفترة الجاية على مادة ${subjectName(insights.weakest.subject, lang)} بتدريب قصير يومي ومراجعة أخطاء الامتحانات السابقة، مع الحفاظ على تفوقه في ${insights.strongest ? subjectName(insights.strongest.subject, lang) : "باقي المواد"}.`
                    : `Recommendation: focus next on ${subjectName(insights.weakest.subject, lang)} with short daily practice and reviewing past mistakes, while keeping up the strength in ${insights.strongest ? subjectName(insights.strongest.subject, lang) : "other subjects"}.`}
                </p>
              )}
            </>
          )}

          {/* per-subject grades */}
          {ready && subjectRows.length > 0 && (
            <>
              <h2 className="mb-2 mt-5 font-display text-base font-black">{t(lang, "reportSubjectGrades")}</h2>
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr style={{ background: "#e2f1ec", color: "#0e6b5c" }}>
                    <th className="px-2.5 py-2 text-start font-display">{t(lang, "reportSubjectCol")}</th>
                    <th className="px-2 py-2 text-center font-display">{t(lang, "statsExams")}</th>
                    <th className="px-2 py-2 text-center font-display">{t(lang, "statsQuestions")}</th>
                    <th className="px-2 py-2 text-center font-display">{t(lang, "reportAvgCol")}</th>
                    <th className="px-2 py-2 text-center font-display">{t(lang, "reportBestCol")}</th>
                  </tr>
                </thead>
                <tbody>
                  {subjectRows.map((r) => (
                    <tr key={r.subject} style={{ borderTop: "1px solid #e2dbc9" }}>
                      <td className="px-2.5 py-2 font-bold">{subjectName(r.subject, lang)}</td>
                      <td className="px-2 py-2 text-center">{nf.format(r.exams)}</td>
                      <td className="px-2 py-2 text-center">{nf.format(r.questions)}</td>
                      <td className="px-2 py-2 text-center font-black" style={{ color: "#0e6b5c" }}>{nf.format(r.avgPct)}%</td>
                      <td className="px-2 py-2 text-center">{nf.format(r.bestPct)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {/* latest attempts */}
          {ready && recent.length > 0 && (
            <>
              <h2 className="mb-2 mt-5 font-display text-base font-black">{t(lang, "reportRecentExams")}</h2>
              <div className="flex flex-col">
                {recent.map((a) => (
                  <div key={a.id} className="flex items-center gap-2.5 py-2" style={{ borderTop: "1px solid #e2dbc9" }}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">
                        {subjectName(a.subject, lang)}
                        {a.topic ? <span style={{ color: "#5d7169" }}> · {a.topic}</span> : null}
                      </p>
                      <p className="text-xs" style={{ color: "#5d7169" }}>
                        {t(lang, a.mode === "exam" ? "modeExam" : "modePractice")} · {fmtDate(a.createdAt, lang)}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold" style={{ color: "#5d7169" }}>
                      {nf.format(a.correct)}/{nf.format(a.total)}
                    </span>
                    <span className="shrink-0 rounded-full px-2.5 py-1 font-display text-sm font-black"
                      style={a.scorePct >= 50
                        ? { background: "#e0f3e7", color: "#178a50" }
                        : { background: "#fbe7e4", color: "#c93a3a" }}>
                      {nf.format(Math.round(a.scorePct))}%
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* certificates */}
          <h2 className="mb-2 mt-5 flex items-center gap-2 font-display text-base font-black">
            <Award className="h-4.5 w-4.5" style={{ color: "#b97e10" }} /> {t(lang, "profileCertsHead")}
          </h2>
          {ready && certs.length === 0 && (
            <p className="text-sm" style={{ color: "#5d7169" }}>{t(lang, "reportNoCerts")}</p>
          )}
          <div className="flex flex-col">
            {certs.map((c) => (
              <div key={c.serial} className="flex items-center gap-2.5 py-2" style={{ borderTop: "1px solid #e2dbc9" }}>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{t(lang, certKindTitleKey(c.kind))}</p>
                  <p className="text-xs" style={{ color: "#5d7169" }}>{fmtDate(c.issuedAt, lang)}</p>
                </div>
                <span dir="ltr" className="shrink-0 text-sm font-black" style={{ color: "#b97e10" }}>{c.serial}</span>
              </div>
            ))}
          </div>

          <p className="mt-5 border-t pt-3 text-center text-[11px] leading-relaxed" style={{ borderColor: "#e2dbc9", color: "#5d7169" }}>
            {t(lang, "reportFooter")}
          </p>
        </div>
      </div>
    </main>
  );
}
