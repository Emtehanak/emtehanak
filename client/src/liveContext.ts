// ============================================================================
// المعلومات الحية والتاريخية للمساعد — live retrieval for ANY question.
//
// Owner's request (2026-12-27): the assistant must answer ANY
// question — sports (any league in the world, e.g. the Egyptian
// Premier League table, any sport globally), general knowledge,
// cars, new scientific discoveries/inventions, everything — and any
// DATE in history too (league champion/table in 2010, a match result
// on a specific date, historical events in any year), not only the
// latest season.
//
// Before a factual/current/historical question is answered, this
// module fetches live context from free CORS APIs (all verified
// Access-Control-Allow-Origin: * at build time):
//   • Wikipedia search + intro extracts (Arabic and English),
//   • DuckDuckGo instant answers,
//   • for league tables/champions: the asked season's Wikipedia
//     league page, with the standings table parsed out of its HTML
//     (current season when no year is asked; the season that ended
//     in the asked year when one is — e.g. «بطل الدوري سنة ٢٠١٠»
//     reads the 2009–10 table, where Al Ahly (C) tops it).
// The dated snippets are injected into the Gemini / Pollinations
// prompt (localAi.ts) and the platform-server prompt
// (server/src/actions.ts carries the same retrieval server-side),
// with instructions to answer in Egyptian Arabic, say «حسب آخر
// تحديث <date>» for time-sensitive facts, distinguish the asked
// historical period from today, and — when a live source fails —
// answer best-known and say it may have changed, never deflect.
// Curriculum facts still override everything (they are injected
// separately and ranked highest in the system prompt).
// ============================================================================

export interface LiveSnippet {
  source: string;
  title: string;
  text: string;
}

export interface LiveContext {
  snippets: LiveSnippet[];
  /** Prompt-ready block (dated), or "" when nothing was retrieved. */
  promptText: string;
  /** The historical year the student asked about, if any. */
  askedYear: number | null;
  /** True when the answer can change over time (tables, latest…). */
  timeSensitive: boolean;
  /** Arabic date label for «حسب آخر تحديث …». */
  dateLabel: string;
}

const AR_DIGIT_MAP: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

export function latinDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => AR_DIGIT_MAP[d] ?? d);
}

/** A season written as 2010-11 / ٢٠١٠/٢٠١١, or a single year 1000–2099. */
export function extractAskedYear(question: string): { year: number | null; seasonStart: number | null } {
  const q = latinDigits(question);
  const season = /\b(19\d{2}|20\d{2})\s*[-/–—]\s*(\d{2,4})\b/.exec(q);
  if (season) {
    const start = Number(season[1]);
    return { year: start + 1, seasonStart: start };
  }
  const years = [...q.matchAll(/\b(1\d{3}|20\d{2})\b/g)].map((m) => Number(m[1]));
  // A year far in the future is a typo, not history; ignore it.
  const plausible = years.filter((y) => y <= new Date().getFullYear() + 1);
  return { year: plausible[0] ?? null, seasonStart: null };
}

// ---------- leagues & competitions (any league, any season) ----------

export interface LeagueDef {
  /** Normalized keyword fragments that name this competition. */
  keys: string[];
  /** English Wikipedia season-page base, e.g. "Egyptian Premier League". */
  wikiBase: string;
  /** "season" pages are «2026–27 X»; "year" pages are «2026 X» (F1). */
  pageKind: "season" | "year";
  arLabel: string;
}

export const LEAGUES: LeagueDef[] = [
  { keys: ["الدوري المصري", "دوري مصري", "egyptian premier", "دوري نايل", "الدوري الممتاز المصري"], wikiBase: "Egyptian Premier League", pageKind: "season", arLabel: "الدوري المصري الممتاز" },
  { keys: ["الدوري الانجليزي", "الدوري الإنجليزي", "premier league", "البريميرليج", "البريمير ليج"], wikiBase: "Premier League", pageKind: "season", arLabel: "الدوري الإنجليزي الممتاز" },
  { keys: ["الدوري الاسباني", "الدوري الإسباني", "la liga", "الليجا", "لاليجا"], wikiBase: "La Liga", pageKind: "season", arLabel: "الدوري الإسباني" },
  { keys: ["الدوري الايطالي", "الدوري الإيطالي", "serie a", "الكالتشيو"], wikiBase: "Serie A", pageKind: "season", arLabel: "الدوري الإيطالي" },
  { keys: ["الدوري الالماني", "الدوري الألماني", "bundesliga", "البوندسليجا"], wikiBase: "Bundesliga", pageKind: "season", arLabel: "الدوري الألماني" },
  { keys: ["الدوري الفرنسي", "ligue 1", "الليج 1"], wikiBase: "Ligue 1", pageKind: "season", arLabel: "الدوري الفرنسي" },
  { keys: ["الدوري السعودي", "دوري روشن", "saudi pro league"], wikiBase: "Saudi Pro League", pageKind: "season", arLabel: "الدوري السعودي" },
  { keys: ["دوري ابطال اوروبا", "دوري أبطال أوروبا", "champions league", "الشامبيونز"], wikiBase: "UEFA Champions League", pageKind: "season", arLabel: "دوري أبطال أوروبا" },
  { keys: ["الدوري الاوروبي", "الدوري الأوروبي", "europa league"], wikiBase: "UEFA Europa League", pageKind: "season", arLabel: "الدوري الأوروبي" },
  { keys: ["دوري ابطال افريقيا", "دوري أبطال أفريقيا", "caf champions"], wikiBase: "CAF Champions League", pageKind: "season", arLabel: "دوري أبطال أفريقيا" },
  { keys: ["الدوري المغربي", "botola"], wikiBase: "Botola", pageKind: "season", arLabel: "الدوري المغربي" },
  { keys: ["الدوري التونسي"], wikiBase: "Tunisian Ligue Professionnelle 1", pageKind: "season", arLabel: "الدوري التونسي" },
  { keys: ["الدوري الجزائري"], wikiBase: "Algerian Ligue Professionnelle 1", pageKind: "season", arLabel: "الدوري الجزائري" },
  { keys: ["الدوري التركي", "super lig", "سوبر ليج"], wikiBase: "Süper Lig", pageKind: "season", arLabel: "الدوري التركي" },
  { keys: ["الدوري الهولندي", "eredivisie"], wikiBase: "Eredivisie", pageKind: "season", arLabel: "الدوري الهولندي" },
  { keys: ["الدوري البرتغالي", "primeira liga"], wikiBase: "Primeira Liga", pageKind: "season", arLabel: "الدوري البرتغالي" },
  { keys: ["الدوري البرازيلي"], wikiBase: "Campeonato Brasileiro Série A", pageKind: "season", arLabel: "الدوري البرازيلي" },
  { keys: ["الدوري الامريكي", "الدوري الأمريكي", "mls", "major league soccer"], wikiBase: "Major League Soccer", pageKind: "year", arLabel: "الدوري الأمريكي لكرة القدم" },
  { keys: ["الفورمولا", "formula 1", "formula one", "f1"], wikiBase: "Formula One World Championship", pageKind: "year", arLabel: "بطولة العالم للفورمولا 1" },
  { keys: ["الدوري الامريكي لكره السله", "الدوري الأمريكي لكرة السلة", "nba"], wikiBase: "NBA season", pageKind: "season", arLabel: "الدوري الأمريكي لكرة السلة NBA" },
];

function normalizeLoose(s: string): string {
  return latinDigits(s)
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectLeague(question: string): LeagueDef | null {
  const q = normalizeLoose(question);
  for (const league of LEAGUES) {
    if (league.keys.some((k) => q.includes(normalizeLoose(k)))) return league;
  }
  return null;
}

/**
 * The Wikipedia season page for a league question. No year asked →
 * the current season (starting this calendar year from July, else
 * last year). A single year asked («سنة ٢٠١٠») → the season that
 * ENDED in that year (2009–10), which is what "champion/table in
 * 2010" means. An explicit «٢٠١٠-٢٠١١» is taken as written.
 */
export function leagueSeasonPage(
  league: LeagueDef,
  askedYear: number | null,
  seasonStart: number | null,
  now: Date = new Date(),
): { page: string; seasonLabel: string; historical: boolean } {
  if (league.pageKind === "year") {
    const year = askedYear ?? now.getFullYear();
    return {
      page: `${year} ${league.wikiBase}`,
      seasonLabel: String(year),
      historical: askedYear !== null && askedYear < now.getFullYear(),
    };
  }
  let start: number;
  let historical = false;
  if (seasonStart !== null) {
    start = seasonStart;
    historical = start < now.getFullYear() - 1 || (start === now.getFullYear() - 1 && now.getMonth() >= 6);
  } else if (askedYear !== null) {
    start = askedYear - 1;
    historical = askedYear <= now.getFullYear();
  } else {
    start = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  }
  const endShort = String((start + 1) % 100).padStart(2, "0");
  return {
    page: `${start}–${endShort} ${league.wikiBase}`,
    seasonLabel: `${start}–${endShort}`,
    historical,
  };
}

// ---------- when to retrieve ----------

const CREATIVE_OR_CHAT = /اكتب (لي )?(قصه|قصة|شعر|قصيدة|نكتة|اغنية|أغنية)|احكي لي نكتة|قول نكتة|write (me )?(a )?(story|poem|joke|song)|رأيك ايه|ايه رأيك|تحب ايه|what do you think|ازيك|عامل ايه|اخبارك|السلام عليكم|صباح الخير|مساء الخير|شكرا|مع السلامه/;
// SPEED (owner 2026-12-28: «خليه يجاوب اسرع بطئ موت»): retrieval now
// runs ONLY when the answer can actually be stale or dated — a
// league/competition, an asked year, standings/results/champions,
// latest news/discoveries, prices, today's facts, current office
// holders. Timeless questions («أنواع السيارات», «اشرح البناء
// الضوئي», «عاصمة أستراليا») are answered straight from the model
// with zero retrieval wait; before, every factual-shaped question
// paid 2–6s of Wikipedia/DDG round trips first.
const LIVE_NEEDED = /ترتيب|جدول الدوري|متصدر|بطل الدوري|كسب الدوري|فاز بالدوري|هداف|هبط|بطل كاس|بطل كأس|كاس العالم|كأس العالم|نتيجه المباراه|نتيجه مباراه|نتيجه الماتش|نتيجه ماتش|النتيجه كام|نتيجه مباراة|كسب كام|مباراه النهاردة|ماتش النهاردة|اخر اخبار|آخر أخبار|اخبار النهاردة|أحدث|احدث|جديد في العلم|اكتشاف جديد|اكتشافات جديده|اختراع جديد|اختراعات جديده|النهاردة|دلوقتي|حاليا|حاليًا|سعر|أسعار|اسعار|بكام|رئيس مصر|رئيس امريكا|رئيس أمريكا|رئيس فرنسا|رئيس روسيا|رئيس الوزراء|مين الرئيس|standings|league table|champion|world cup|match result|latest|breaking news|today|price|how much does|current president/;
const HISTORICAL_SHAPE = /سنة \d|عام \d|في \d{4}|تاريخ|حصل ايه سنة|معركة|حرب|ثورة|in \d{4}|history|happened in/;

export function needsLiveRetrieval(question: string): boolean {
  const q = normalizeLoose(question);
  if (q.length < 8) return false;
  if (CREATIVE_OR_CHAT.test(q)) return false;
  const { year } = extractAskedYear(question);
  if (year !== null) return true;
  if (detectLeague(question)) return true;
  if (LIVE_NEEDED.test(q)) return true;
  if (HISTORICAL_SHAPE.test(q)) return true;
  return false;
}

export function isTimeSensitive(question: string): boolean {
  const q = normalizeLoose(question);
  const { year } = extractAskedYear(question);
  if (year !== null && year < new Date().getFullYear()) return false;
  return /ترتيب|جدول|متصدر|النهاردة|اليوم|دلوقتي|حالي|أحدث|احدث|آخر|اخر|سعر|أسعار|نتيجة|مباراة|standings|latest|today|now|current|price|score/.test(q)
    || detectLeague(question) !== null;
}

const QUERY_FILLER = new Set((
  "ايه إيه مين من ما ماذا متى امتى أين اين فين كم كام هل ليه لماذا كيف ازاي كان كانت يكون هي هو ده دي " +
  "اللي الذي التي في على عن إلى الى من مع عند بعد قبل دلوقتي النهاردة اليوم حاليا حاليًا سنة عام " +
  "قولي قول لي عايز عاوز اريد محتاج اسأل سؤال لو سمحت يعني بتقول بيقول عمل ايه حصل " +
  "what who when where how why which is are was were the a an in of on at did does do tell me please"
).split(/\s+/).map((w) => normalizeLoose(w)));

/** Content words of a question (filler removed) for search + relevance. */
export function contentTokens(question: string): string[] {
  return normalizeLoose(question)
    .replace(/[؟?!.,،؛:«»"()]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !QUERY_FILLER.has(w));
}

/** Search queries for a question — content words only (a full
 *  natural question searches Wikipedia badly), and the asked
 *  year/date ALWAYS rides along. */
export function buildLiveQueries(question: string): { ar: string; en: string } {
  const { year } = extractAskedYear(question);
  const tokens = contentTokens(question);
  const clean = tokens.length > 0
    ? tokens.join(" ")
    : question.replace(/[؟?]/g, " ").replace(/\s+/g, " ").trim();
  const withYear = year !== null && !latinDigits(clean).includes(String(year))
    ? `${clean} ${year}`
    : clean;
  return { ar: withYear, en: withYear };
}

// ---------- fetching (free CORS APIs, hard timeouts, fail-soft) ----------

async function fetchJson(url: string, timeoutMs = 3500): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`http_${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#91;/g, "[")
    .replace(/&#93;/g, "]")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parses the standings table (Pos/Team/…/Pts, or Driver/…/Pts for
 * F1) out of a Wikipedia season page's HTML. Pure — unit-tested by
 * the scripted question set against the real fetched pages.
 */
export function parseLeagueTable(html: string, maxRows = 24): string | null {
  const tables = html.match(/<table[\s\S]*?<\/table>/g) ?? [];
  for (const table of tables) {
    const rowHtml = table.match(/<tr[\s\S]*?<\/tr>/g) ?? [];
    const rows = rowHtml.map((r) =>
      [...r.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => stripHtml(c[1] ?? "")),
    ).filter((r) => r.length > 0);
    const header = rows[0] ?? [];
    const isStandings = (header.includes("Pts") || header.includes("Points"))
      && (header.includes("Team") || header.includes("Driver") || header.includes("Constructor"));
    if (!isStandings) continue;
    const lines = rows.slice(0, maxRows + 1).map((r) => r.join(" | "));
    if (lines.length >= 3) return lines.join("\n");
  }
  return null;
}

async function fetchLeagueTableSnippet(question: string): Promise<LiveSnippet | null> {
  const league = detectLeague(question);
  if (!league) return null;
  const q = normalizeLoose(question);
  const wantsTable = /ترتيب|جدول|بطل|متصدر|هبط|صعد|standings|table|champion|winner|relegated|points|نقاط/.test(q)
    || extractAskedYear(question).year !== null;
  if (!wantsTable) return null;
  const { year, seasonStart } = extractAskedYear(question);
  const { page, seasonLabel, historical } = leagueSeasonPage(league, year, seasonStart);
  try {
    const [body, extractBody] = await Promise.all([
      fetchJson(`https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(page)}&prop=text&format=json&origin=*&disabletoc=1`, 6000) as Promise<{ parse?: { text?: { "*"?: string } } }>,
      fetchJson(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exintro=1&titles=${encodeURIComponent(page)}&format=json&origin=*`, 3500).catch(() => null) as Promise<{ query?: { pages?: Record<string, { extract?: string }> } } | null>,
    ]);
    const html = body.parse?.text?.["*"] ?? "";
    const table = parseLeagueTable(html);
    const intro = Object.values(extractBody?.query?.pages ?? {})[0]?.extract?.replace(/\s+/g, " ").trim().slice(0, 700) ?? "";
    if (!table && intro.length < 60) return null;
    return {
      source: "Wikipedia (EN)",
      title: `${league.arLabel} — ${historical ? `موسم ${seasonLabel} (تاريخي)` : `موسم ${seasonLabel} الحالي`} [${page}]`,
      text: [
        intro,
        table ? `جدول الترتيب (Pos | Team | Pld | W | D | L | GF | GA | GD | Pts):\n${table}` : "",
      ].filter(Boolean).join("\n"),
    };
  } catch {
    return null;
  }
}

async function fetchWikipediaSnippets(wiki: "ar" | "en", query: string): Promise<LiveSnippet[]> {
  try {
    const searchUrl = `https://${wiki}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=2&format=json&origin=*`;
    const searchBody = (await fetchJson(searchUrl)) as {
      query?: { search?: { title: string }[] };
    };
    const titles = (searchBody.query?.search ?? []).map((s) => s.title).slice(0, 2);
    if (titles.length === 0) return [];
    const extractUrl = `https://${wiki}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exintro=1&exlimit=max&titles=${encodeURIComponent(titles.join("|"))}&format=json&origin=*`;
    const extractBody = (await fetchJson(extractUrl)) as {
      query?: { pages?: Record<string, { title: string; extract?: string }> };
    };
    const pages = Object.values(extractBody.query?.pages ?? {});
    return pages
      .filter((p) => (p.extract ?? "").trim().length >= 60)
      .map((p) => ({
        source: wiki === "ar" ? "ويكيبيديا العربية" : "Wikipedia (EN)",
        title: p.title,
        text: (p.extract ?? "").replace(/\s+/g, " ").trim().slice(0, 550),
      }));
  } catch {
    return [];
  }
}

async function fetchDuckDuckGoSnippet(query: string): Promise<LiveSnippet | null> {
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const body = (await fetchJson(url, 3000)) as {
      AbstractText?: string; Heading?: string; Answer?: string;
    };
    const text = (body.Answer || body.AbstractText || "").trim();
    if (text.length < 30) return null;
    return { source: "DuckDuckGo", title: body.Heading || query, text: text.slice(0, 450) };
  } catch {
    return null;
  }
}

/**
 * Retrieves live/historical context for a question. Returns null
 * when the question needs no retrieval (chat, creative writing);
 * otherwise a context whose snippets may be empty (every source
 * failed) — the caller then answers best-known and says the fact
 * may have changed, never deflecting.
 */
export async function fetchLiveContext(
  question: string,
  lang: "ar" | "en",
): Promise<LiveContext | null> {
  if (!needsLiveRetrieval(question)) return null;
  const { year } = extractAskedYear(question);
  const queries = buildLiveQueries(question);
  const dateLabel = new Date().toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
    day: "numeric", month: "long", year: "numeric",
  });
  const [table, arSnips, enSnips, ddg] = await Promise.all([
    fetchLeagueTableSnippet(question),
    fetchWikipediaSnippets("ar", queries.ar),
    fetchWikipediaSnippets("en", queries.en),
    fetchDuckDuckGoSnippet(queries.en),
  ]);
  // Relevance filter: a search snippet only rides along when it
  // shares a content word with the question (kills the junk hits a
  // natural-language query drags in). The league table is exempt —
  // it was fetched for exactly this competition/season.
  const tokens = contentTokens(question).filter((w) => !/^\d+$/.test(w));
  const score = (sn: LiveSnippet): number => {
    const hay = normalizeLoose(`${sn.title} ${sn.text}`);
    const title = normalizeLoose(sn.title);
    return tokens.reduce((n, tok) => n + (hay.includes(tok) ? 1 : 0) + (title.includes(tok) ? 2 : 0), 0);
  };
  const relevant = (sn: LiveSnippet): boolean => tokens.length === 0 || score(sn) > 0;
  arSnips.sort((a, b) => score(b) - score(a));
  enSnips.sort((a, b) => score(b) - score(a));
  const snippets: LiveSnippet[] = [
    ...(table ? [table] : []),
    ...arSnips.filter(relevant).slice(0, 1),
    ...enSnips.filter(relevant).slice(0, 1),
    ...(ddg && relevant(ddg) ? [ddg] : []),
  ].slice(0, 4);
  const timeSensitive = isTimeSensitive(question);
  const promptText = snippets.length === 0 ? "" : [
    lang === "ar"
      ? `معلومات حية اتجابت دلوقتي من مصادر موثوقة (تاريخ الجلب: ${dateLabel})${year !== null ? ` — والسؤال عن سنة ${year}، فاستخدم بيانات الفترة دي بالذات وميّزها عن الوضع الحالي` : ""}:`
      : `Live information fetched just now from trusted sources (fetched: ${dateLabel})${year !== null ? ` — the question is about the year ${year}, so use that period's data and distinguish it from today` : ""}:`,
    ...snippets.map((s) => `[${s.source}: ${s.title}] ${s.text}`),
  ].join("\n");
  return { snippets, promptText, askedYear: year, timeSensitive, dateLabel };
}

/** Prompt instruction block that rides with the live snippets. */
export function liveInstruction(lang: "ar" | "en", ctx: LiveContext | null): string {
  if (lang === "ar") {
    if (!ctx) return "";
    if (ctx.snippets.length === 0) {
      return "ملحوظة: حاولت أجيب معلومات حية عن السؤال ده والمصادر مردّتش دلوقتي. جاوب بأحسن ما تعرف من معرفتك، وقول بصراحة إن المعلومة دي ممكن تكون اتغيرت — ومتتهربش من الإجابة أبدًا.";
    }
    return [
      "استخدم «المعلومات الحية» المرفقة كمصدرك الأساسي للإجابة عن السؤال ده، ورتّب منها الإجابة بنفسك. لو الإجابة فيها ترتيب دوري أو أي بيانات جدولية، اعرضها في جدول ماركداون كامل مرتب (لترتيب الدوري: | المركز | الفريق | لعب | فوز | تعادل | خسارة | له | عليه | الفرق | النقاط | وكل فريق في سطر لوحده) وممنوع تعرضها كسطور وصفية.",
      ctx.timeSensitive
        ? `ابدأ إجابتك بـ«حسب آخر تحديث (${ctx.dateLabel})» لأن المعلومة دي بتتغير مع الوقت.`
        : "",
      ctx.askedYear !== null
        ? `السؤال عن سنة ${ctx.askedYear}: جاوب ببيانات الفترة دي بالذات، ولو ذكرت الوضع الحالي ميّزه بوضوح عن بيانات ${ctx.askedYear}.`
        : "",
      "لو المعلومات المرفقة مش فيها الإجابة كاملة، كمّل من معرفتك وقول إن الجزء ده من معرفتك العامة وممكن يكون اتغير — ومتتهربش من الإجابة أبدًا ومتقولش «معرفش» وخلاص.",
    ].filter(Boolean).join("\n");
  }
  if (!ctx) return "";
  if (ctx.snippets.length === 0) {
    return "Note: live sources did not respond for this question. Answer with the best of your knowledge and say honestly that it may have changed — never deflect.";
  }
  return [
    "Use the attached live information as your primary source for this question and compose the answer from it yourself. If the answer contains league standings or any tabular data, present it as a complete ordered markdown table (standings: | Pos | Team | Pld | W | D | L | GF | GA | GD | Pts |, one team per row), never as descriptive lines.",
    ctx.timeSensitive ? `Open with "As of the latest update (${ctx.dateLabel})" because this fact changes over time.` : "",
    ctx.askedYear !== null
      ? `The question is about ${ctx.askedYear}: answer with that period's data, and clearly distinguish anything current from ${ctx.askedYear}.`
      : "",
    "If the attached information is incomplete, complete it from your knowledge and say that part is general knowledge and may have changed — never deflect and never just say you don't know.",
  ].filter(Boolean).join("\n");
}
