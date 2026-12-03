// خرائط ذهنية لكل درس — lesson mind maps.
//
// The student picks a subject and one of its lessons (topics), and the
// lesson becomes a colourful branching map: the lesson sits in the
// centre and its own key points fan out into branches — core ideas,
// laws & rules, definitions & terms, further details — plus a branch
// of worked examples (real questions from the lesson with their
// correct answer and explanation). Everything on the map is composed
// server-side from the lesson's own questions; the map can be saved
// as a PNG image or copied as a text outline.

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, ImageDown,
Lightbulb, ListTree, Moon, Network, Play, Scale, Sparkles, Sun, Target,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { SubjectPicker } from "./SubjectPicker";
import { gradeName, subjectName, t, type Lang } from "./i18n";

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type MindMap = ApiResponse<typeof api, "getMindMap">;
type BranchKey = MindMap["branches"][number]["key"];

const BRANCH_STYLE: Record<BranchKey, { color: string; soft: string; darkSoft: string }> = {
  ideas: { color: "#0e6b5c", soft: "#e2f1ec", darkSoft: "#173a31" },
  laws: { color: "#b45309", soft: "#f7ecd2", darkSoft: "#3a2f14" },
  definitions: { color: "#2563eb", soft: "#dbeafe", darkSoft: "#172d4d" },
  details: { color: "#be123c", soft: "#ffe4e6", darkSoft: "#3d1d24" },
};
const EXAMPLE_COLOR = "#c2410c";
const EXAMPLE_SOFT = "#ffedd5";
const EXAMPLE_DARK_SOFT = "#3a2413";

function branchTitle(lang: Lang, key: BranchKey): string {
  if (key === "ideas") return t(lang, "mmBranchIdeas");
  if (key === "laws") return t(lang, "mmBranchLaws");
  if (key === "definitions") return t(lang, "mmBranchDefinitions");
  return t(lang, "mmBranchDetails");
}

function BranchIcon({ branchKey, className }: { branchKey: BranchKey; className?: string }) {
  if (branchKey === "ideas") return <Lightbulb className={className} />;
  if (branchKey === "laws") return <Scale className={className} />;
  if (branchKey === "definitions") return <BookOpen className={className} />;
  return <Sparkles className={className} />;
}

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

/** Draws the mind map as a PNG: centre box on top, then one coloured
 *  section per branch with its points, then the worked examples. */
async function renderMindMapPng(args: {
  lang: Lang;
  subtitle: string;
  map: MindMap;
}): Promise<Blob | null> {
  const { lang, map } = args;
  const rtl = lang === "ar";
  const W = 1240;
  const M = 72;
  const inner = W - M * 2;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = 16;
  const cx = canvas.getContext("2d");
  if (!cx) return null;

  const FONT_TITLE = "900 50px Cairo, Tajawal, sans-serif";
  const FONT_SUB = "600 26px Tajawal, sans-serif";
  const FONT_BRANCH = "900 34px Cairo, Tajawal, sans-serif";
  const FONT_BODY = "500 28px Tajawal, sans-serif";
  const FONT_Q = "800 29px Tajawal, sans-serif";

  // ---- measure pass ----
  cx.font = FONT_TITLE;
  const titleLines = wrapLines(cx, map.topic, inner - 120);
  type Section = { title: string; color: string; lines: string[][] };
  const sections: Section[] = map.branches.map((b) => {
    cx.font = FONT_BODY;
    return {
      title: branchTitle(lang, b.key),
      color: BRANCH_STYLE[b.key].color,
      lines: b.points.map((p) => wrapLines(cx, `• ${p}`, inner - 36)),
    };
  });
  const exampleBlocks = map.examples.map((ex, i) => {
    cx.font = FONT_Q;
    const q = wrapLines(cx, `${i + 1}) ${ex.q}`, inner - 24);
    cx.font = FONT_BODY;
    const a = wrapLines(cx, `${t(lang, "sumCorrectAnswer")}: ${ex.answer}`, inner - 24);
    const w = wrapLines(cx, `${t(lang, "sumExplanation")}: ${ex.why}`, inner - 24);
    cx.font = FONT_Q;
    return { q, a, w };
  });

  let h = 56;
  h += 40 + 14; // platform line
  h += titleLines.length * 62 + 66; // centre box
  h += 38 + 30; // subtitle
  for (const s of sections) {
    h += 58 + 12;
    for (const lines of s.lines) h += lines.length * 42 + 10;
    h += 18;
  }
  if (exampleBlocks.length > 0) {
    h += 58 + 12;
    for (const b of exampleBlocks) h += 20 + b.q.length * 42 + 6 + b.a.length * 40 + 4 + b.w.length * 40 + 20 + 16;
    h += 10;
  }
  h += 44 + 30;
  canvas.height = Math.ceil(h);

  // ---- draw pass ----
  cx.fillStyle = "#fffdf7";
  cx.fillRect(0, 0, W, canvas.height);
  cx.strokeStyle = "#b97e10";
  cx.lineWidth = 5;
  cx.strokeRect(22, 22, W - 44, canvas.height - 44);
  const X = rtl ? W - M : M;
  let y = 56;

  cx.textAlign = rtl ? "right" : "left";
  cx.fillStyle = "#0e6b5c";
  cx.font = "800 29px Cairo, Tajawal, sans-serif";
  cx.fillText(t(lang, "mmTitle"), X, y + 30);
  y += 40 + 14;

  // Centre node box.
  const boxH = titleLines.length * 62 + 40;
  cx.fillStyle = "#0e6b5c";
  cx.beginPath();
  cx.roundRect(M - 14, y, inner + 28, boxH, 26);
  cx.fill();
  cx.fillStyle = "#ffffff";
  cx.font = FONT_TITLE;
  cx.textAlign = "center";
  let ty = y + 16;
  for (const line of titleLines) { cx.fillText(line, W / 2, ty + 48); ty += 62; }
  y += boxH + 12;
  cx.textAlign = rtl ? "right" : "left";
  cx.fillStyle = "#5d7169";
  cx.font = FONT_SUB;
  cx.textAlign = "center";
  cx.fillText(args.subtitle, W / 2, y + 26);
  cx.textAlign = rtl ? "right" : "left";
  y += 38 + 30;

  for (const s of sections) {
    cx.fillStyle = s.color;
    cx.beginPath();
    cx.roundRect(M - 14, y, inner + 28, 52, 14);
    cx.fill();
    cx.fillStyle = "#ffffff";
    cx.font = FONT_BRANCH;
    cx.fillText(s.title, rtl ? W - M - 6 : M + 6, y + 38);
    y += 58 + 12;
    cx.fillStyle = "#17352d";
    cx.font = FONT_BODY;
    for (const lines of s.lines) {
      for (const line of lines) { cx.fillText(line, X, y + 30); y += 42; }
      y += 10;
    }
    y += 18;
  }

  if (exampleBlocks.length > 0) {
    cx.fillStyle = EXAMPLE_COLOR;
    cx.beginPath();
    cx.roundRect(M - 14, y, inner + 28, 52, 14);
    cx.fill();
    cx.fillStyle = "#ffffff";
    cx.font = FONT_BRANCH;
    cx.fillText(t(lang, "mmBranchExamples"), rtl ? W - M - 6 : M + 6, y + 38);
    y += 58 + 12;
    for (const b of exampleBlocks) {
      const boxTop = y;
      const bH = 20 + b.q.length * 42 + 6 + b.a.length * 40 + 4 + b.w.length * 40 + 20;
      cx.fillStyle = "#f7f5ef";
      cx.fillRect(M - 14, boxTop, inner + 28, bH);
      cx.strokeStyle = "#e2dbc9";
      cx.lineWidth = 2;
      cx.strokeRect(M - 14, boxTop, inner + 28, bH);
      let by = boxTop + 20;
      const BX = rtl ? W - M - 10 : M + 10;
      cx.fillStyle = "#17352d";
      cx.font = FONT_Q;
      for (const line of b.q) { cx.fillText(line, BX, by + 30); by += 42; }
      by += 6;
      cx.fillStyle = "#178a50";
      cx.font = FONT_BODY;
      for (const line of b.a) { cx.fillText(line, BX, by + 28); by += 40; }
      by += 4;
      cx.fillStyle = "#40544b";
      for (const line of b.w) { cx.fillText(line, BX, by + 28); by += 40; }
      y = boxTop + bH + 16;
      cx.font = FONT_Q;
    }
    y += 10;
  }

  cx.fillStyle = "#5d7169";
  cx.font = "600 22px Tajawal, sans-serif";
  cx.textAlign = "center";
  cx.fillText(t(lang, "mmSheetFooter"), W / 2, y + 36);
  return await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

export function MindMapScreen({ lang, theme, onToggleTheme, token, user, onClose, onPractice }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
  onPractice?: (bankId: string, topic: string) => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [grade, setGrade] = useState(user?.grade ?? "prim1");
  const [subject, setSubject] = useState<string>("arabic");
  const bankId = `${grade}-${subject}`;
  const [topic, setTopic] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [openExample, setOpenExample] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const topicsQ = useQuery({
    queryKey: ["bankTopics", bankId],
    queryFn: () => api.getBankTopics({ bankId }),
    enabled: topic === null,
  });
  const mapQ = useQuery({
    queryKey: ["mindMap", token, bankId, topic],
    queryFn: () => api.getMindMap({ token: token ?? "", bankId, topic: topic ?? "" }),
    enabled: topic !== null && Boolean(token),
  });
  const map = mapQ.data;
  const subtitle = map
    ? `${subjectName(subject, lang)} · ${gradeName(grade, lang)} · ${t(lang, "sumTopicQuestions", { n: map.questionCount })}`
    : "";

  const toggleBranch = (key: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const saveImage = async () => {
    if (!map || saving) return;
    setSaving(true);
    try {
      const blob = await renderMindMapPng({ lang, subtitle, map });
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "emtehanak-mind-map.png";
        a.click();
        URL.revokeObjectURL(url);
      }
    } finally {
      setSaving(false);
    }
  };

  const copyText = async () => {
    if (!map) return;
    const lines: string[] = [
      `${t(lang, "mmTitle")}: ${map.topic}`,
      subtitle,
      "",
    ];
    for (const b of map.branches) {
      lines.push(`◆ ${branchTitle(lang, b.key)}:`);
      for (const p of b.points) lines.push(`  - ${p}`);
      lines.push("");
    }
    if (map.examples.length > 0) {
      lines.push(`◆ ${t(lang, "mmBranchExamples")}:`);
      map.examples.forEach((ex, i) => {
        lines.push(
          `${i + 1}) ${ex.q}`,
          `${t(lang, "sumCorrectAnswer")}: ${ex.answer}`,
          `${t(lang, "sumExplanation")}: ${ex.why}`,
          "",
        );
      });
    }
    lines.push(t(lang, "mmSheetFooter"));
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(false);
    }
  };

  const softFor = (key: BranchKey) =>
    theme === "dark" ? BRANCH_STYLE[key].darkSoft : BRANCH_STYLE[key].soft;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Network className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "mmTitle")}</span>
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
            <p className="text-sm leading-relaxed text-ink">{t(lang, "mmDesc")}</p>
          </div>
          <SubjectPicker lang={lang} grade={grade} subject={subject}
            onChange={(g, s) => { setGrade(g); setSubject(s); }} />
          <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold">
            <ListTree className="h-5 w-5 text-accent" /> {t(lang, "mmPickTopic")}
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
            <p className="rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">{t(lang, "mmEmpty")}</p>
          )}
          <div className="flex flex-col gap-2">
            {(topicsQ.data?.topics ?? []).map((tp) => (
              <button key={tp.name} type="button"
                onClick={() => { setTopic(tp.name); setCollapsed(new Set()); setOpenExample(null); setCopied(false); }}
                disabled={!token}
                className="flex min-h-12 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-start shadow-sm transition active:scale-[0.99] disabled:opacity-60">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accentsoft text-accent">
                  <Network className="h-4.5 w-4.5" />
                </span>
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

      {topic !== null && mapQ.isPending && (
        <p className="py-10 text-center text-dim">{t(lang, "loadingQuestions")}</p>
      )}
      {topic !== null && mapQ.error && (
        <div className="py-8 text-center">
          <p className="mb-3" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>
          <button type="button" onClick={() => void mapQ.refetch()} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
            {t(lang, "retry")}
          </button>
        </div>
      )}

      {topic !== null && map && (
        <div>
          {map.branches.length === 0 && map.examples.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-center text-sm text-dim">{t(lang, "mmEmpty")}</p>
          ) : (
            <>
              {/* ===== centre node ===== */}
              <div className="flex flex-col items-center">
                <div className="w-full max-w-md rounded-[2rem] bg-accent px-5 py-5 text-center text-white shadow-md">
                  <span className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-white/20">
                    <Network className="h-6 w-6" />
                  </span>
                  <p className="text-xs font-bold text-white/80">{t(lang, "mmCenter")}</p>
                  <h2 className="mt-0.5 font-display text-2xl font-black leading-snug">{map.topic}</h2>
                  <p className="mt-1 text-sm font-semibold text-white/85">{subtitle}</p>
                </div>
                {/* spine connecting the centre to its branches */}
                <div aria-hidden className="flex flex-col items-center">
                  <span className="block h-7 w-1 rounded-full bg-accent/50" />
                  <span className="block h-3 w-3 rounded-full border-[3px] border-accent bg-bg" />
                  <span className="block h-4 w-1 rounded-full bg-accent/50" />
                </div>
                <p className="mb-4 px-2 text-center text-xs leading-relaxed text-dim">{t(lang, "mmHint")}</p>
              </div>

              {/* ===== branches ===== */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                {map.branches.map((branch) => {
                  const style = BRANCH_STYLE[branch.key];
                  const isCollapsed = collapsed.has(branch.key);
                  return (
                    <section key={branch.key}
                      className="overflow-hidden rounded-3xl border bg-surface shadow-sm"
                      style={{ borderColor: style.color }}>
                      <button type="button" onClick={() => toggleBranch(branch.key)}
                        aria-expanded={!isCollapsed}
                        className="flex min-h-13 w-full items-center gap-2.5 px-4 py-3 text-start"
                        style={{ background: softFor(branch.key) }}>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
                          style={{ background: style.color }}>
                          <BranchIcon branchKey={branch.key} className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-display text-base font-black text-ink">
                            {branchTitle(lang, branch.key)}
                          </span>
                          <span className="block text-xs font-semibold text-dim">
                            {t(lang, "mmPointsCount", { n: branch.points.length })}
                          </span>
                        </span>
                        <ChevronDown className={`h-5 w-5 shrink-0 text-dim transition-transform ${isCollapsed ? "-rotate-90" : ""}`} />
                      </button>
                      {!isCollapsed && (
                        <ul className="relative flex flex-col gap-2.5 px-4 py-3.5">
                          {/* tree line the points hang off */}
                          <span aria-hidden className="absolute bottom-5 top-5 w-0.5 rounded-full"
                            style={{ background: `${style.color}55`, insetInlineStart: "1.55rem" }} />
                          {branch.points.map((point, i) => (
                            <li key={i} className="relative flex gap-3 ps-8">
                              <span aria-hidden className="absolute top-2.5 h-3 w-3 shrink-0 rounded-full border-2 border-surface"
                                style={{ background: style.color, insetInlineStart: "0.28rem" }} />
                              <span className="min-w-0 flex-1 rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-sm leading-loose text-ink">
                                {point}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  );
                })}
              </div>

              {/* ===== examples branch ===== */}
              {map.examples.length > 0 && (
                <section className="mt-3.5 overflow-hidden rounded-3xl border bg-surface shadow-sm"
                  style={{ borderColor: EXAMPLE_COLOR }}>
                  <button type="button" onClick={() => toggleBranch("examples")}
                    aria-expanded={!collapsed.has("examples")}
                    className="flex min-h-13 w-full items-center gap-2.5 px-4 py-3 text-start"
                    style={{ background: theme === "dark" ? EXAMPLE_DARK_SOFT : EXAMPLE_SOFT }}>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
                      style={{ background: EXAMPLE_COLOR }}>
                      <Target className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-base font-black text-ink">
                        {t(lang, "mmBranchExamples")}
                      </span>
                      <span className="block text-xs font-semibold text-dim">
                        {t(lang, "mmPointsCount", { n: map.examples.length })}
                      </span>
                    </span>
                    <ChevronDown className={`h-5 w-5 shrink-0 text-dim transition-transform ${collapsed.has("examples") ? "-rotate-90" : ""}`} />
                  </button>
                  {!collapsed.has("examples") && (
                    <div className="flex flex-col gap-2.5 px-4 py-3.5">
                      {map.examples.map((ex, i) => {
                        const open = openExample === i;
                        return (
                          <article key={i} className="rounded-2xl border border-line bg-bg p-3.5">
                            <button type="button" onClick={() => setOpenExample(open ? null : i)}
                              aria-expanded={open}
                              className="flex w-full items-start gap-2 text-start">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black text-white"
                                style={{ background: EXAMPLE_COLOR }}>
                                {i + 1}
                              </span>
                              <span className="min-w-0 flex-1 font-bold leading-relaxed text-ink">{ex.q}</span>
                              <ChevronDown className={`mt-1 h-4.5 w-4.5 shrink-0 text-dim transition-transform ${open ? "rotate-180" : ""}`} />
                            </button>
                            <p className="mt-2 flex items-start gap-1.5 ps-8 text-sm font-bold" style={{ color: "var(--good)" }}>
                              <Check className="mt-0.5 h-4.5 w-4.5 shrink-0" />
                              <span>{t(lang, "sumCorrectAnswer")}: {ex.answer}</span>
                            </p>
                            {open && (
                              <p className="mt-1.5 ps-8 text-sm leading-loose text-dim">
                                <span className="font-bold text-ink">{t(lang, "sumExplanation")}:</span> {ex.why}
                              </p>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              <p className="mt-4 text-center text-xs font-semibold text-dim">{t(lang, "mmSheetFooter")}</p>
            </>
          )}

          {/* ===== actions ===== */}
          <div className="mt-4 flex flex-col gap-2.5">
            {onPractice && (
              <button type="button" onClick={() => onPractice(bankId, map.topic)}
                className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
                <Play className="h-5 w-5" /> {t(lang, "mmPractice")}
              </button>
            )}
            <button type="button" onClick={() => void saveImage()} disabled={saving || map.branches.length === 0}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-accent bg-accentsoft px-4 font-display text-base font-bold text-accent transition active:scale-[0.99] disabled:opacity-60">
              <ImageDown className="h-5 w-5" /> {saving ? t(lang, "mmSaving") : t(lang, "mmSaveImage")}
            </button>
            <div className="flex gap-2.5">
              <button type="button" onClick={() => void copyText()}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
                {copied ? <Check className="h-5 w-5" style={{ color: "var(--good)" }} /> : <Copy className="h-5 w-5" />}
                {copied ? t(lang, "mmCopied") : t(lang, "mmCopy")}
              </button>
              <button type="button" onClick={() => setTopic(null)}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
                {t(lang, "mmAnother")}
              </button>
            </div>
            {copied && (
              <p className="text-center text-sm font-bold" role="status" style={{ color: "var(--good)" }}>{t(lang, "mmCopied")}</p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
