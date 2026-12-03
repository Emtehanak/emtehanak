// ملخص صفحة واحدة لكل درس — one-page lesson summary.
//
// The student picks a subject and one of its lessons (topics), and the
// platform composes a single tidy sheet for that lesson: the key laws,
// definitions and rules distilled server-side from the lesson's own
// questions' explanations, plus worked examples (real questions with
// their correct answer and full explanation). The sheet is rendered as
// a clean paper page the student can save as a PNG image (drawn on a
// canvas, like the certificates) or copy as plain text for printing.

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
BookOpen, Check, ChevronLeft, ChevronRight, Copy, FileText, ImageDown, Moon, Sun,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { SubjectPicker } from "./SubjectPicker";
import { gradeName, subjectName, t, type Lang } from "./i18n";

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type Summary = ApiResponse<typeof api, "getLessonSummary">;

/** Wraps text to a max pixel width for canvas drawing. */
function wrapLines(cx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (cx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws the summary sheet and returns it as a PNG blob. */
async function renderSummaryPng(args: {
  lang: Lang;
  title: string;
  subtitle: string;
  summary: Summary;
}): Promise<Blob | null> {
  const { lang, summary } = args;
  const rtl = lang === "ar";
  const W = 1240;
  const M = 72; // side margin
  const inner = W - M * 2;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = 16;
  const cx = canvas.getContext("2d");
  if (!cx) return null;

  const FONT_TITLE = "900 52px Cairo, Tajawal, sans-serif";
  const FONT_SUB = "600 27px Tajawal, sans-serif";
  const FONT_SECTION = "900 36px Cairo, Tajawal, sans-serif";
  const FONT_BODY = "500 29px Tajawal, sans-serif";
  const FONT_Q = "800 30px Tajawal, sans-serif";

  // ---- measure pass: wrap every block of text ----
  cx.font = FONT_TITLE;
  const titleLines = wrapLines(cx, summary.topic, inner);
  cx.font = FONT_BODY;
  const pointLines = summary.keyPoints.map((p, i) => wrapLines(cx, `${i + 1}. ${p}`, inner - 8));
  cx.font = FONT_Q;
  const exampleBlocks = summary.examples.map((ex, i) => {
    const q = wrapLines(cx, `${i + 1}) ${ex.q}`, inner - 24);
    cx.font = FONT_BODY;
    const a = wrapLines(cx, `${t(lang, "sumCorrectAnswer")}: ${ex.answer}`, inner - 24);
    const w = wrapLines(cx, `${t(lang, "sumExplanation")}: ${ex.why}`, inner - 24);
    cx.font = FONT_Q;
    return { q, a, w };
  });

  let h = 64; // top padding
  h += 34 + 18; // platform line + gap
  h += titleLines.length * 64 + 10;
  h += 40 + 26; // subtitle + divider gap
  h += 52 + 14; // key-points section header
  for (const lines of pointLines) h += lines.length * 44 + 12;
  if (exampleBlocks.length > 0) {
    h += 30 + 52 + 14; // examples section header
    for (const b of exampleBlocks) {
      h += 22 + b.q.length * 44 + 6 + b.a.length * 42 + 4 + b.w.length * 42 + 22 + 18;
    }
  }
  h += 44 + 30; // footer
  canvas.height = Math.ceil(h);

  // ---- draw pass (setting height reset the context state) ----
  cx.fillStyle = "#fffdf7";
  cx.fillRect(0, 0, W, canvas.height);
  cx.strokeStyle = "#b97e10";
  cx.lineWidth = 5;
  cx.strokeRect(22, 22, W - 44, canvas.height - 44);
  cx.textAlign = rtl ? "right" : "left";
  const X = rtl ? W - M : M;
  let y = 64;

  cx.fillStyle = "#0e6b5c";
  cx.font = "800 30px Cairo, Tajawal, sans-serif";
  cx.fillText(t(lang, "sumSheetFooter").split("—")[0]?.trim() ?? "", X, y + 30);
  y += 34 + 18;

  cx.fillStyle = "#17352d";
  cx.font = FONT_TITLE;
  for (const line of titleLines) { cx.fillText(line, X, y + 50); y += 64; }
  y += 10;

  cx.fillStyle = "#5d7169";
  cx.font = FONT_SUB;
  cx.fillText(args.subtitle, X, y + 30);
  y += 40;
  cx.fillStyle = "#b97e10";
  cx.fillRect(rtl ? W - M - 150 : M, y + 8, 150, 4);
  y += 26;

  cx.fillStyle = "#0e6b5c";
  cx.font = FONT_SECTION;
  cx.fillText(t(lang, "sumKeyPoints"), X, y + 40);
  y += 52 + 14;
  cx.fillStyle = "#17352d";
  cx.font = FONT_BODY;
  for (const lines of pointLines) {
    for (const line of lines) { cx.fillText(line, X, y + 32); y += 44; }
    y += 12;
  }

  if (exampleBlocks.length > 0) {
    y += 30;
    cx.fillStyle = "#0e6b5c";
    cx.font = FONT_SECTION;
    cx.fillText(t(lang, "sumExamples"), X, y + 40);
    y += 52 + 14;
    for (const b of exampleBlocks) {
      const boxTop = y;
      const boxH = 22 + b.q.length * 44 + 6 + b.a.length * 42 + 4 + b.w.length * 42 + 22;
      cx.fillStyle = "#f7f5ef";
      cx.fillRect(M - 14, boxTop, inner + 28, boxH);
      cx.strokeStyle = "#e2dbc9";
      cx.lineWidth = 2;
      cx.strokeRect(M - 14, boxTop, inner + 28, boxH);
      let by = boxTop + 22;
      const BX = rtl ? W - M - 10 : M + 10;
      cx.fillStyle = "#17352d";
      cx.font = FONT_Q;
      for (const line of b.q) { cx.fillText(line, BX, by + 32); by += 44; }
      by += 6;
      cx.fillStyle = "#178a50";
      cx.font = FONT_BODY;
      for (const line of b.a) { cx.fillText(line, BX, by + 30); by += 42; }
      by += 4;
      cx.fillStyle = "#40544b";
      for (const line of b.w) { cx.fillText(line, BX, by + 30); by += 42; }
      y = boxTop + boxH + 18;
      cx.font = FONT_Q;
    }
  }

  cx.fillStyle = "#5d7169";
  cx.font = "600 23px Tajawal, sans-serif";
  cx.textAlign = "center";
  cx.fillText(t(lang, "sumSheetFooter"), W / 2, y + 40);
  return await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

export function LessonSummaryScreen({ lang, theme, onToggleTheme, token, user, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [grade, setGrade] = useState(user?.grade ?? "prim1");
  const [subject, setSubject] = useState<string>("arabic");
  const bankId = `${grade}-${subject}`;
  const [topic, setTopic] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const topicsQ = useQuery({
    queryKey: ["bankTopics", bankId],
    queryFn: () => api.getBankTopics({ bankId }),
    enabled: topic === null,
  });
  const summaryQ = useQuery({
    queryKey: ["lessonSummary", token, bankId, topic],
    queryFn: () => api.getLessonSummary({ token: token ?? "", bankId, topic: topic ?? "" }),
    enabled: topic !== null && Boolean(token),
  });
  const summary = summaryQ.data;
  const subtitle = summary
    ? `${subjectName(subject, lang)} · ${gradeName(grade, lang)} · ${t(lang, "sumTopicQuestions", { n: summary.questionCount })}`
    : "";

  const saveImage = async () => {
    if (!summary || saving) return;
    setSaving(true);
    try {
      const blob = await renderSummaryPng({ lang, title: summary.topic, subtitle, summary });
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "emtehanak-lesson-summary.png";
        a.click();
        URL.revokeObjectURL(url);
      }
    } finally {
      setSaving(false);
    }
  };

  const copyText = async () => {
    if (!summary) return;
    const lines: string[] = [
      `${t(lang, "sumTitle")}: ${summary.topic}`,
      subtitle,
      "",
      `${t(lang, "sumKeyPoints")}:`,
      ...summary.keyPoints.map((p, i) => `${i + 1}. ${p}`),
    ];
    if (summary.examples.length > 0) {
      lines.push("", `${t(lang, "sumExamples")}:`);
      summary.examples.forEach((ex, i) => {
        lines.push(
          `${i + 1}) ${ex.q}`,
          `${t(lang, "sumCorrectAnswer")}: ${ex.answer}`,
          `${t(lang, "sumExplanation")}: ${ex.why}`,
          "",
        );
      });
    }
    lines.push(t(lang, "sumSheetFooter"));
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <FileText className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "sumTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {topic === null && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">{t(lang, "sumDesc")}</p>
          </div>
          <SubjectPicker lang={lang} grade={grade} subject={subject}
            onChange={(g, s) => { setGrade(g); setSubject(s); }} />
          <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold">
            <BookOpen className="h-5 w-5 text-accent" /> {t(lang, "sumPickTopic")}
          </h2>
          {topicsQ.isPending && <p className="py-6 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
          {topicsQ.error && (
            <div className="py-6 text-center">
              <p className="mb-3" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>
              <button type="button" onClick={() => void topicsQ.refetch()} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
                {t(lang, "retry")}
              </button>
            </div>
          )}
          {topicsQ.data && topicsQ.data.topics.length === 0 && (
            <p className="rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">{t(lang, "sumEmpty")}</p>
          )}
          <div className="flex flex-col gap-2">
            {(topicsQ.data?.topics ?? []).map((tp) => (
              <button key={tp.name} type="button" onClick={() => { setTopic(tp.name); setCopied(false); }} disabled={!token}
                className="flex min-h-12 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-start shadow-sm transition active:scale-[0.99] disabled:opacity-60">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-ink">{tp.name}</span>
                  <span className="block text-xs text-dim">{t(lang, "sumTopicQuestions", { n: tp.count })}</span>
                </span>
                <BackIcon className="h-5 w-5 shrink-0 rotate-180 text-dim" />
              </button>
            ))}
          </div>
          {!token && <p className="mt-3 text-center text-sm text-dim">{t(lang, "lbSignInHint")}</p>}
        </div>
      )}

      {topic !== null && summaryQ.isPending && (
        <p className="py-10 text-center text-dim">{t(lang, "loadingQuestions")}</p>
      )}
      {topic !== null && summaryQ.error && (
        <div className="py-8 text-center">
          <p className="mb-3" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>
          <button type="button" onClick={() => void summaryQ.refetch()} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
            {t(lang, "retry")}
          </button>
        </div>
      )}

      {topic !== null && summary && (
        <div>
          {/* The sheet itself: fixed paper colors in both themes, so what
              the student sees is exactly the printable page. */}
          <article className="overflow-hidden rounded-2xl shadow-md ring-1 ring-black/10" style={{ background: "#fffdf7", color: "#17352d" }}>
            <div style={{ height: 6, background: "#b97e10" }} />
            <div className="p-5">
              <p className="text-xs font-bold" style={{ color: "#0e6b5c" }}>{t(lang, "sumTitle")}</p>
              <h2 className="mt-1 font-display text-2xl font-black leading-snug">{summary.topic}</h2>
              <p className="mt-1 text-sm font-semibold" style={{ color: "#5d7169" }}>{subtitle}</p>
              <div className="my-4" style={{ height: 2, background: "#e7dfc8" }} />

              <h3 className="flex items-center gap-2 font-display text-lg font-black" style={{ color: "#0e6b5c" }}>
                <BookOpen className="h-5 w-5" /> {t(lang, "sumKeyPoints")}
              </h3>
              {summary.keyPoints.length === 0 && (
                <p className="mt-2 text-sm" style={{ color: "#5d7169" }}>{t(lang, "sumEmpty")}</p>
              )}
              <ol className="mt-3 flex flex-col gap-3">
                {summary.keyPoints.map((p, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black text-white" style={{ background: "#0e6b5c" }}>
                      {i + 1}
                    </span>
                    <span className="text-sm leading-loose">{p}</span>
                  </li>
                ))}
              </ol>

              {summary.examples.length > 0 && (
                <>
                  <h3 className="mt-6 flex items-center gap-2 font-display text-lg font-black" style={{ color: "#0e6b5c" }}>
                    <Check className="h-5 w-5" /> {t(lang, "sumExamples")}
                  </h3>
                  <div className="mt-3 flex flex-col gap-3">
                    {summary.examples.map((ex, i) => (
                      <section key={i} className="rounded-xl p-3.5" style={{ background: "#f7f5ef", border: "1px solid #e2dbc9" }}>
                        <p className="font-bold leading-relaxed">{i + 1}) {ex.q}</p>
                        <p className="mt-2 flex items-start gap-1.5 text-sm font-bold" style={{ color: "#178a50" }}>
                          <Check className="mt-0.5 h-4.5 w-4.5 shrink-0" />
                          <span>{t(lang, "sumCorrectAnswer")}: {ex.answer}</span>
                        </p>
                        <p className="mt-1.5 text-sm leading-loose" style={{ color: "#40544b" }}>
                          <span className="font-bold">{t(lang, "sumExplanation")}:</span> {ex.why}
                        </p>
                      </section>
                    ))}
                  </div>
                </>
              )}

              <p className="mt-5 text-center text-xs font-semibold" style={{ color: "#5d7169" }}>
                {t(lang, "sumSheetFooter")}
              </p>
            </div>
          </article>

          <div className="mt-4 flex flex-col gap-2.5">
            <button type="button" onClick={() => void saveImage()} disabled={saving}
              className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60">
              <ImageDown className="h-5 w-5" /> {saving ? t(lang, "sumSaving") : t(lang, "sumSaveImage")}
            </button>
            <div className="flex gap-2.5">
              <button type="button" onClick={() => void copyText()}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
                {copied ? <Check className="h-5 w-5" style={{ color: "var(--good)" }} /> : <Copy className="h-5 w-5" />}
                {copied ? t(lang, "sumCopied") : t(lang, "sumCopy")}
              </button>
              <button type="button" onClick={() => setTopic(null)}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
                {t(lang, "sumAnother")}
              </button>
            </div>
            {copied && (
              <p className="text-center text-sm font-bold" style={{ color: "var(--good)" }} role="status">{t(lang, "sumCopied")}</p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
