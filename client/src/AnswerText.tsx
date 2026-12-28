// AnswerText — renders an assistant answer as organized, readable
// formatting instead of raw text (owner 2026-12-28: «الاجابات غير
// مرتبة» — the league-table answer showed literal ** markdown, the
// numbers/RTL order were jumbled, and every team was a wrapped
// paragraph).
//
// A small, dependency-free markdown renderer covering exactly what
// the assistant is instructed to emit: headings, bold/italic, inline
// code, links, bullet/numbered lists, blockquotes, code fences and
// PIPE TABLES (league standings, comparisons, specs). Tables render
// as a real RTL table with a sticky header and horizontal scroll on
// phones, numeric cells isolated LTR so «+21» and scores never flip.
//
// Bidi correctness: Latin runs (Championship play-offs, car names)
// and signed/compound numbers inside Arabic prose are wrapped in
// <bdi dir="ltr"> so the browser's bidi algorithm can't reorder
// them, and Arabic-Indic digits are normalized to Western digits
// (0-9), which read unambiguously inside tables and scores.
//
// Safety net: if the model still answers standings as numbered
// prose lines («1. **بيراميدز** – 12 مباراة – 11 فوز – … – 34
// نقطة»), consecutive lines of that shape are converted into the
// same clean standings table, so old-style answers are fixed too.

import { useEffect, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
function westernDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}

/** Wraps Latin runs and signed/compound numbers in LTR isolates. */
function bidiWrap(text: string, keyBase: string): ReactNode[] {
  const re = /([A-Za-z][A-Za-z0-9]*(?:[ .\-/&'][A-Za-z0-9]+)*|[+-]\d[\d.,]*%?|\d[\d.,:/-]*\d%?|\d+%)/g;
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(
      <bdi key={`${keyBase}-${k++}`} dir="ltr" className="bidi-iso">
        {m[0]}
      </bdi>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Inline markdown: **bold**, *italic*, `code`, [label](url). */
function inline(text: string, keyBase: string): ReactNode[] {
  const re = /\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\n]+)\*|`([^`]+)`|\[([^\]]+)\]\((https?:[^)\s]+)\)/g;
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(...bidiWrap(text.slice(last, m.index), `${keyBase}-p${k}`));
    const key = `${keyBase}-${k++}`;
    if (m[1] !== undefined || m[2] !== undefined) {
      out.push(<strong key={key} className="font-black text-ink">{inline(m[1] ?? m[2] ?? "", key)}</strong>);
    } else if (m[3] !== undefined) {
      out.push(<em key={key}>{inline(m[3], key)}</em>);
    } else if (m[4] !== undefined) {
      out.push(
        <code key={key} dir="ltr" className="bidi-iso rounded-md bg-surface2 px-1.5 py-0.5 font-mono text-[0.92em]">
          {m[4]}
        </code>,
      );
    } else if (m[5] !== undefined && m[6] !== undefined) {
      out.push(
        <a key={key} href={m[6]} target="_blank" rel="noreferrer" className="font-bold text-accent underline underline-offset-2">
          {inline(m[5], key)}
        </a>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(...bidiWrap(text.slice(last), `${keyBase}-t`));
  return out;
}

const NUMERIC_CELL = /^[+-]?[\d.,:/%()\- ]+$/;

function AnswerTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  const rtl = /[؀-ۿ]/.test(headers.join(" "));
  return (
    <div
      dir={rtl ? "rtl" : "ltr"}
      className="answer-table-scroll my-2 overflow-x-auto rounded-2xl border border-line bg-surface"
    >
      <table className="w-full border-collapse text-[13px] leading-snug" style={headers.length > 4 ? { minWidth: "34rem" } : undefined}>
        <thead className="sticky top-0 z-10">
          <tr style={{ background: "var(--accent-soft)" }}>
            {headers.map((h, i) => (
              <th
                key={i}
                className={`whitespace-nowrap px-2.5 py-2 font-black text-accent ${i <= 1 && rtl ? "text-start" : "text-center"}`}
              >
                {inline(h, `th${i}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} style={r % 2 === 1 ? { background: "color-mix(in srgb, var(--surface-2) 45%, transparent)" } : undefined}>
              {headers.map((_, c) => {
                const cell = (row[c] ?? "").trim();
                const numeric = NUMERIC_CELL.test(cell.replace(/\*\*/g, ""));
                const isLast = c === headers.length - 1;
                return (
                  <td
                    key={c}
                    dir={numeric ? "ltr" : undefined}
                    className={`border-t border-line px-2.5 py-1.5 align-top ${
                      numeric
                        ? "bidi-iso whitespace-nowrap text-center tabular-nums"
                        : cell.length > 28 && headers.length > 4
                          ? "min-w-[9.5rem] max-w-[14rem] text-start leading-relaxed"
                          : `break-words text-start leading-relaxed ${c === 0 && rtl ? "font-bold" : ""}`
                    } ${isLast && headers.length > 4 ? "font-black text-accent" : ""}`}
                  >
                    {inline(cell, `td${r}-${c}`)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---- standings-prose safety net -------------------------------------

interface StandingRow {
  pos: string;
  team: string;
  cells: string[];
}

function parseStandingLine(raw: string): StandingRow | null {
  const line = westernDigits(raw).replace(/\*\*/g, "").trim();
  const head = /^(\d+)[.)]\s*(.+?)\s*[–—-]\s*(.+)$/.exec(line);
  if (!head) return null;
  const [, pos = "", teamRaw = "", rest = ""] = head;
  if (!/مباراة|نقطة|نقاط/.test(rest)) return null;
  const grab = (re: RegExp): string => {
    const m = re.exec(rest);
    return m?.[1] ?? "—";
  };
  const gd = /فارق\s*([+-]?\d+)/.exec(rest)?.[1] ?? /([+-]\d+)\s*فارق/.exec(rest)?.[1] ?? "—";
  const team = teamRaw.replace(/\s*\(([^)]*)\)\s*$/, (whole, inner: string) =>
    /[؀-ۿ]/.test(inner) ? "" : whole,
  ).trim();
  return {
    pos,
    team,
    cells: [
      // «12 مباراة» or a bare leading «12 –» (the screenshot's row 4).
      /(\d+)\s*مباراة/.exec(rest)?.[1] ?? /^(\d+)\s*[–—-]/.exec(rest.trim())?.[1] ?? "—",
      grab(/(\d+)\s*فوز/),
      grab(/(\d+)\s*تعادل/),
      grab(/(\d+)\s*(?:خسارة|خسر)/),
      grab(/(\d+)\s*(?:هدف|أهداف)(?!\s*في)/),
      grab(/(\d+)\s*(?:أهداف|هدف)?\s*(?:في المرمى|عليه)/),
      gd === "—" || /^[+-]/.test(gd) ? gd : `+${gd}`,
      grab(/(\d+)\s*(?:نقطة|نقاط)/),
    ],
  };
}

const STANDINGS_HEADERS = ["المركز", "الفريق", "لعب", "فوز", "تعادل", "خسارة", "له", "عليه", "الفرق", "النقاط"];

// ---- block parser ----------------------------------------------------

function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

const isTableSep = (line: string): boolean =>
  /^[\s|:\-]+$/.test(line) && line.includes("-") && line.includes("|");

export function AnswerText({ text }: { text: string }) {
  const lines = westernDigits(text).replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = (lines[i] ?? "").trim();
    if (!line) {
      i++;
      continue;
    }

    // Code fence
    if (line.startsWith("```")) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        buf.push(lines[i] ?? "");
        i++;
      }
      i++;
      blocks.push(
        <pre key={key++} dir="ltr" className="my-2 overflow-x-auto rounded-2xl bg-surface2 p-3 text-left font-mono text-xs leading-relaxed">
          {buf.join("\n")}
        </pre>,
      );
      continue;
    }

    // Pipe table
    if (line.includes("|") && i + 1 < lines.length && isTableSep((lines[i + 1] ?? "").trim())) {
      const headers = splitRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && (lines[i] ?? "").includes("|") && (lines[i] ?? "").trim()) {
        rows.push(splitRow(lines[i] ?? ""));
        i++;
      }
      blocks.push(<AnswerTable key={key++} headers={headers} rows={rows} />);
      continue;
    }

    // Standings written as numbered prose → real table
    if (parseStandingLine(line)) {
      const standings: StandingRow[] = [];
      while (i < lines.length) {
        const parsed = parseStandingLine((lines[i] ?? "").trim());
        if (!parsed) break;
        standings.push(parsed);
        i++;
      }
      if (standings.length >= 2) {
        blocks.push(
          <AnswerTable
            key={key++}
            headers={STANDINGS_HEADERS}
            rows={standings.map((s) => [s.pos, s.team, ...s.cells])}
          />,
        );
        continue;
      }
      // A single such line falls through as a normal list item below.
      i -= standings.length;
    }

    // Heading
    const heading = /^(#{1,4})\s+(.+)$/.exec(line);
    if (heading) {
      const level = (heading[1] ?? "#").length;
      blocks.push(
        <p
          key={key++}
          className={`mt-3 font-black text-accent first:mt-0 ${level <= 2 ? "text-[15px]" : "text-sm"}`}
        >
          {inline(heading[2] ?? "", `h${key}`)}
        </p>,
      );
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      blocks.push(<hr key={key++} className="my-3 border-line" />);
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith(">")) {
      const buf: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
        buf.push((lines[i] ?? "").trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push(
        <blockquote key={key++} className="my-2 rounded-2xl bg-surface2 px-3.5 py-2.5">
          {inline(buf.join(" "), `q${key}`)}
        </blockquote>,
      );
      continue;
    }

    // Bullet list
    if (/^[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test((lines[i] ?? "").trim())) {
        items.push((lines[i] ?? "").trim().replace(/^[-*•]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={key++} className="my-1.5 flex flex-col gap-1.5">
          {items.map((item, n) => (
            <li key={n} className="flex items-start gap-2">
              <span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              <span className="min-w-0">{inline(item, `li${key}-${n}`)}</span>
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Numbered list (keeps the model's own numbers)
    if (/^\d+[.)]\s+/.test(line)) {
      const items: { n: string; body: string }[] = [];
      while (i < lines.length) {
        const m = /^(\d+)[.)]\s+(.+)$/.exec((lines[i] ?? "").trim());
        if (!m) break;
        items.push({ n: m[1] ?? "", body: m[2] ?? "" });
        i++;
      }
      blocks.push(
        <ol key={key++} className="my-1.5 flex flex-col gap-1.5">
          {items.map((item, n) => (
            <li key={n} className="flex items-start gap-2">
              <span
                dir="ltr"
                className="bidi-iso mt-0.5 flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft px-1 text-[11px] font-black text-accent"
              >
                {item.n}
              </span>
              <span className="min-w-0">{inline(item.body, `ol${key}-${n}`)}</span>
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph: join wrapped lines until a blank line or a new block.
    const buf: string[] = [line];
    i++;
    while (i < lines.length) {
      const next = (lines[i] ?? "").trim();
      if (
        !next ||
        next.startsWith("#") ||
        next.startsWith(">") ||
        next.startsWith("```") ||
        /^[-*•]\s+/.test(next) ||
        /^\d+[.)]\s+/.test(next) ||
        (next.includes("|") && i + 1 < lines.length && isTableSep((lines[i + 1] ?? "").trim()))
      ) {
        break;
      }
      buf.push(next);
      i++;
    }
    const paragraph = buf.join(" ");
    if (paragraph.length > 520) {
      // Last-resort readability: an essay-length paragraph (old
      // answers, any engine) renders as short 2-sentence paragraphs
      // instead of one wall. organizeAnswer normally prevents this.
      const sentences = paragraph.match(/[^.!؟?…]+(?:[.!؟?…]+["»)]*)?/g) ?? [paragraph];
      const chunks: string[] = [];
      for (let n = 0; n < sentences.length; n += 2) {
        chunks.push(sentences.slice(n, n + 2).join(" ").trim());
      }
      for (const chunk of chunks.filter(Boolean)) {
        blocks.push(
          <p key={key++} className="my-1.5 first:mt-0 last:mb-0">
            {inline(chunk, `p${key}`)}
          </p>,
        );
      }
    } else {
      blocks.push(
        <p key={key++} className="my-1.5 first:mt-0 last:mb-0">
          {inline(paragraph, `p${key}`)}
        </p>,
      );
    }
  }

  return <div className="answer-md leading-[1.9]">{blocks}</div>;
}

/**
 * The pending-answer surface shared by the assistant screen and the
 * floating robot: while tokens stream in, the organized answer
 * renders live in its bubble with a pulsing cursor; before the first
 * token (or on the non-streaming server engine) a staged status
 * line shows immediately and changes after a few seconds, so the
 * wait never looks frozen (owner: «بطئ موت في الاجابة»).
 */
export function PendingAnswer({ partial, thinkingLabel, stillLabel, bubbleClassName }: {
  partial: string;
  thinkingLabel: string;
  stillLabel: string;
  bubbleClassName?: string;
}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, []);
  if (partial) {
    return (
      <div
        role="status"
        aria-label={thinkingLabel}
        className={`${bubbleClassName ?? "w-full max-w-[97%]"} rounded-3xl px-4 py-3 text-sm leading-loose shadow-sm`}
        style={{ background: "var(--surface)", color: "var(--ink)", border: "1px solid var(--border)", borderStartStartRadius: 8 }}
      >
        <AnswerText text={partial} />
        <span aria-hidden className="mt-1 inline-block h-2 w-2 animate-pulse rounded-full bg-accent" />
      </div>
    );
  }
  return (
    <p className="flex items-center gap-2 px-1 text-sm font-bold text-dim" role="status">
      <Loader2 className="h-4.5 w-4.5 animate-spin text-accent" />
      {slow ? stillLabel : thinkingLabel}
    </p>
  );
}
