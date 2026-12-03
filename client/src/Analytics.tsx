// تحليل الأداء — performance analytics.
//
// The student's real attempts of the last 8 Monday-start weeks,
// aggregated server-side (getAnalytics) into a question-weighted
// average score per week per subject. The line chart plots that
// average (0–100 scale, gaps where a week had no attempts — never
// interpolated), and a bar chart shows questions answered per week.
// The trend badge compares the second half of the subject's active
// weeks with the first half (server-computed).

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer,
Tooltip, XAxis, YAxis,
} from "recharts";
import { BarChart3, TrendingDown, TrendingUp, Minus, Sprout } from "lucide-react";
import { api } from "./api";
import { subjectName, t, type DictKey, type Lang } from "./i18n";

function weekLabel(weekStart: string, lang: Lang): string {
  const d = new Date(`${weekStart}T00:00:00`);
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", { day: "numeric", month: "numeric" }).format(d);
}

const TREND_META: Record<"up" | "down" | "flat" | "new", { key: DictKey; color: string; Icon: typeof TrendingUp }> = {
  up: { key: "analyticsTrendUp", color: "var(--good)", Icon: TrendingUp },
  down: { key: "analyticsTrendDown", color: "var(--bad)", Icon: TrendingDown },
  flat: { key: "analyticsTrendFlat", color: "var(--dim)", Icon: Minus },
  new: { key: "analyticsTrendNew", color: "var(--gold)", Icon: Sprout },
};

export function AnalyticsSection({ lang, token }: { lang: Lang; token: string | null }) {
  const [selected, setSelected] = useState<string>("overall");
  const analyticsQ = useQuery({
    queryKey: ["analytics", token],
    queryFn: () => api.getAnalytics({ token: token ?? "" }),
    enabled: Boolean(token),
  });
  const data = analyticsQ.data;
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");

  if (!token) return null;
  if (analyticsQ.isPending) {
    return (
      <section aria-label={t(lang, "analyticsTitle")}>
        <h2 className="mb-2 flex items-center gap-2 font-display text-lg font-bold">
          <BarChart3 className="h-5 w-5 text-accent" /> {t(lang, "analyticsTitle")}
        </h2>
        <p className="py-4 text-center text-sm text-dim">{t(lang, "loadingQuestions")}</p>
      </section>
    );
  }
  if (!data || data.subjects.length === 0) {
    return (
      <section aria-label={t(lang, "analyticsTitle")}>
        <h2 className="mb-2 flex items-center gap-2 font-display text-lg font-bold">
          <BarChart3 className="h-5 w-5 text-accent" /> {t(lang, "analyticsTitle")}
        </h2>
        <p className="rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm leading-relaxed text-dim">
          {t(lang, "analyticsEmpty")}
        </p>
      </section>
    );
  }

  const selectedSubject = selected === "overall" ? null : data.subjects.find((s) => s.subject === selected) ?? null;
  const series = selectedSubject ? selectedSubject.points : data.overall;
  const lineData = series.map((p) => ({
    week: weekLabel(p.weekStart, lang),
    avg: p.avgPct,
    questions: p.questions,
  }));
  const barData = data.overall.map((p) => ({
    week: weekLabel(p.weekStart, lang),
    questions: p.questions,
  }));
  const trend = selectedSubject ? TREND_META[selectedSubject.trend] : null;

  return (
    <section aria-label={t(lang, "analyticsTitle")}>
      <h2 className="mb-1 flex items-center gap-2 font-display text-lg font-bold">
        <BarChart3 className="h-5 w-5 text-accent" /> {t(lang, "analyticsTitle")}
      </h2>
      <p className="mb-3 text-sm leading-relaxed text-dim">{t(lang, "analyticsDesc")}</p>

      <div className="mb-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label={t(lang, "pickSubject")}>
        <button type="button" role="radio" aria-checked={selected === "overall"} onClick={() => setSelected("overall")}
          className="min-h-10 rounded-full border-2 px-3.5 text-sm font-bold"
          style={selected === "overall"
            ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
            : { borderColor: "var(--border)", color: "var(--ink)" }}>
          {t(lang, "analyticsOverall")}
        </button>
        {data.subjects.map((s) => (
          <button key={s.subject} type="button" role="radio" aria-checked={selected === s.subject}
            onClick={() => setSelected(s.subject)}
            className="min-h-10 rounded-full border-2 px-3.5 text-sm font-bold"
            style={selected === s.subject
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
              : { borderColor: "var(--border)", color: "var(--ink)" }}>
            {subjectName(s.subject, lang)}
          </button>
        ))}
      </div>

      <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="font-display text-base font-bold">
            {selectedSubject ? subjectName(selectedSubject.subject, lang) : t(lang, "analyticsOverall")}
          </p>
          <span className="flex items-center gap-2 text-sm font-bold text-dim">
            {selectedSubject && selectedSubject.avgPct !== null && (
              <span>{t(lang, "analyticsAvgLabel")}: {nf.format(Math.round(selectedSubject.avgPct))}%</span>
            )}
            {trend && (
              <span className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-black"
                style={{ background: "var(--surface-2)", color: trend.color }}>
                <trend.Icon className="h-4 w-4" /> {t(lang, trend.key)}
              </span>
            )}
          </span>
        </div>
        <div dir="ltr" style={{ width: "100%", height: 220 }}>
          <ResponsiveContainer>
            <LineChart data={lineData} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="week" tick={{ fontSize: 11, fill: "var(--dim)" }} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "var(--dim)" }} tickLine={false} axisLine={false} />
              <Tooltip
                formatter={(value: number | string) => [`${value}%`, t(lang, "analyticsAvgLabel")]}
                contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }}
              />
              <Line type="monotone" dataKey="avg" stroke="var(--accent)" strokeWidth={2.5}
                dot={{ r: 3.5, fill: "var(--accent)" }} activeDot={{ r: 5 }} connectNulls={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-1 text-center text-xs text-dim">{t(lang, "analyticsQuestionsWeek")}</p>
        <div dir="ltr" style={{ width: "100%", height: 130 }}>
          <ResponsiveContainer>
            <BarChart data={barData} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="week" tick={{ fontSize: 11, fill: "var(--dim)" }} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
              <YAxis domain={[0, "auto"]} allowDecimals={false} tick={{ fontSize: 11, fill: "var(--dim)" }} tickLine={false} axisLine={false} />
              <Tooltip
                formatter={(value: number | string) => [nf.format(Number(value)), t(lang, "statsQuestions")]}
                contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }}
              />
              <Bar dataKey="questions" fill="var(--gold)" radius={[5, 5, 0, 0]} maxBarSize={34} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
