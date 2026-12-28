// organizeAnswer — the post-processing safety net for assistant
// answers (owner 2026-12-28: «أي حاجة إجابتها كبيرة أو يقدر ينظمها
// ينظمها… سألته أنواع السيارات كتبلي موضوع تعبير مفهمتش منه حاجة»,
// then: «نظّم كل إجابة حتى الصغيرة»).
//
// The system prompt now demands structure for EVERY answer (direct
// line first, table for types/comparisons/specs, headings + short
// bullets otherwise), but a model — especially the free endpoint —
// still sometimes returns one long essay wall. This pure function
// repairs that deterministically before display, in both editions
// (askAssistantSmart runs it on every engine's answer; the platform
// server carries the same logic for its stored answers):
//
//  • already structured (headings / lists / table) → kept, with any
//    over-long prose paragraph broken into short paragraphs;
//  • short answer (≤2 sentences) → kept clean as-is;
//  • enumeration prose («أولاً… ثانياً…» / inline «1- … 2- …») →
//    a numbered/bulleted list;
//  • any other wall → first sentence as the direct summary line,
//    the remaining sentences as short bullets (a «الاسم: شرح»
//    sentence gets its name bolded as the bullet's lead);
//  • creative writing the student asked for (قصة/شعر/موضوع تعبير)
//    is never bulletized — only paragraph breaks are added.
//
// It never invents, drops or rewords content: sentences are only
// re-homed into structure.

const CREATIVE_RE =
  /اكتب (لي )?(قصه|قصة|شعر|قصيدة|موضوع تعبير|تعبير|اغنية|أغنية|حكاية)|احكي لي (قصه|قصة|حكاية)|write (me )?(a )?(story|poem|essay|song)/i;

const STRUCTURE_LINE_RE = /^(#{1,4}\s|[-*•]\s|\d+[.)]\s|>\s?|\|)/;

function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  // Sentence terminators: . ؟ ? ! … — but not decimals (3.5) and not
  // the dot inside abbreviations like «د.» followed by a name is rare
  // enough in these answers; a split there only shortens a bullet.
  const parts = clean.match(/[^.!؟?…]+(?:[.!؟?…]+["»)]*)?/g) ?? [clean];
  return parts.map((s) => s.trim()).filter((s) => s.length > 1);
}

/** Breaks one over-long prose paragraph into 2-sentence paragraphs. */
function breakLongParagraph(paragraph: string): string {
  if (paragraph.length <= 420) return paragraph;
  const sentences = splitSentences(paragraph);
  if (sentences.length <= 2) return paragraph;
  const chunks: string[] = [];
  for (let i = 0; i < sentences.length; i += 2) {
    chunks.push(sentences.slice(i, i + 2).join(" "));
  }
  return chunks.join("\n\n");
}

const ORDINALS = [
  "أولاً", "اولا", "ثانياً", "ثانيا", "ثالثاً", "ثالثا", "رابعاً", "رابعا",
  "خامساً", "خامسا", "سادساً", "سادسا", "أخيراً", "اخيرا",
];

/** «الاسم: الشرح» → «**الاسم:** الشرح» when the name is short. */
function boldLead(sentence: string): string {
  const m = /^([^:：.!؟]{2,42})[:：]\s+(.+)$/.exec(sentence);
  if (!m) return sentence;
  const lead = (m[1] ?? "").trim();
  if (lead.split(/\s+/).length > 5 || lead.includes("**")) return sentence;
  return `**${lead}:** ${m[2] ?? ""}`;
}

export function organizeAnswer(text: string, question: string): string {
  const raw = text.replace(/\r\n?/g, "\n").trim();
  if (!raw) return raw;

  const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
  const structuredLines = lines.filter((l) => STRUCTURE_LINE_RE.test(l)).length;
  const hasTable = lines.some((l) => l.includes("|")) &&
    lines.some((l) => /^[\s|:\-]+$/.test(l) && l.includes("-"));

  // Already organized: keep the model's structure; only break any
  // remaining essay-length prose paragraph into short paragraphs.
  if (hasTable || structuredLines >= 2) {
    return raw
      .split(/\n{2,}/)
      .map((block) => {
        const blockLines = block.split("\n").map((l) => l.trim()).filter(Boolean);
        if (blockLines.some((l) => STRUCTURE_LINE_RE.test(l))) return block.trim();
        return breakLongParagraph(block.replace(/\n/g, " ").trim());
      })
      .join("\n\n");
  }

  const prose = lines.join(" ");
  const sentences = splitSentences(prose);

  // Creative writing stays prose — just readable paragraphs.
  if (CREATIVE_RE.test(question)) return breakLongParagraph(prose);

  // A clean short answer stays exactly as it is (direct, no clutter).
  if (sentences.length <= 2 && prose.length <= 340) return prose;

  // Inline enumeration: «أولاً … ثانياً …» or «1- … 2- …».
  const ordinalHits = ORDINALS.filter((o) => prose.includes(o)).length;
  if (ordinalHits >= 2) {
    const pattern = new RegExp(`(?=(?:${ORDINALS.join("|")})[\\s:：])`);
    const parts = prose.split(pattern).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 3) {
      const [head, ...rest] = parts;
      const headIsItem = ORDINALS.some((o) => (head ?? "").startsWith(o));
      const items = headIsItem ? parts : rest;
      const intro = headIsItem ? "" : `${head}\n\n`;
      return intro + items.map((item) => `- ${boldLead(item.replace(/[.。]+$/, ""))}`).join("\n");
    }
  }
  const numbered = prose.split(/(?=\b\d{1,2}\s*[-–).]\s)/).map((p) => p.trim()).filter(Boolean);
  if (numbered.length >= 4 && /^\d{1,2}\s*[-–).]\s/.test(numbered[1] ?? "")) {
    const [head, ...rest] = numbered;
    return `${head}\n\n` + rest
      .map((item, i) => `${i + 1}. ${boldLead(item.replace(/^\d{1,2}\s*[-–).]\s*/, "").replace(/[.。]+$/, ""))}`)
      .join("\n");
  }

  // The wall-of-text repair: summary line + one bullet per point.
  // Very short sentences merge into the previous bullet so the list
  // reads as points, not fragments.
  const [summary, ...rest] = sentences;
  const bullets: string[] = [];
  for (const sentence of rest) {
    const prev = bullets[bullets.length - 1];
    if (prev !== undefined && (sentence.length < 42 || prev.length < 42)) {
      bullets[bullets.length - 1] = `${prev} ${sentence}`;
    } else {
      bullets.push(sentence);
    }
  }
  // Cap the list: fold the tail into the last bullet rather than
  // dropping anything.
  const MAX_BULLETS = 10;
  const shown = bullets.length > MAX_BULLETS
    ? [...bullets.slice(0, MAX_BULLETS - 1), bullets.slice(MAX_BULLETS - 1).join(" ")]
    : bullets;
  if (shown.length === 0) return breakLongParagraph(prose);
  return `${summary}\n\n${shown.map((b) => `- ${boldLead(b.replace(/[.。]+$/, ""))}`).join("\n")}`;
}
