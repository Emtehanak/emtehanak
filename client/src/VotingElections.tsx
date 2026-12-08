// محاكاة التصويت والانتخابات — the voting & elections simulation.
// (Batch queue #14 of 14, 2026-12-08; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Neutral civics with fictional candidates and parties only, driven
// by the pure model in votingModel.ts: (1) the same 100 ballots
// counted five ways — plurality, two-round runoff, instant runoff
// (ranked choice), Borda points and approval voting — across four
// scenarios (close race, vote splitting, consensus, polarised camps)
// with the Condorcet head-to-head winner named; (2) district
// representation — 12 equal districts under first-past-the-post vs
// national proportional representation by D'Hondt, with vote/seat
// shares, the Gallagher disproportionality index and wasted votes;
// (3) the boundary lab — one fixed 5×5 precinct map, three equal
// contiguous district plans, packing vs cracking and the efficiency
// gap; (4) threshold & coalition — a 0–10% threshold reallocating
// 100 D'Hondt seats, wasted votes below it, and building a majority
// coalition judged by seats, party count and policy span. Six learn
// cards, six challenges and an 8-question final quiz paying real
// account points through recordChallengeResult (kind "voting",
// 2 points per correct answer). Progress persists on the device;
// finishing all six challenges earns the «حارس صندوق الاقتراع»
// badge. No system is presented as "the best": every rule trades
// majority, broad support, local representation and proportionality
// differently, and the screen says so.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BarChart3, BookOpen, Check, ChevronLeft, ChevronRight, Flag,
  GraduationCap, Landmark, Lightbulb, Map as MapIcon, Moon, RotateCcw,
  Scale, ShieldCheck, Sun, Trophy, Users, Vote, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
  CANDIDATES, COUNTING_SCENARIOS, COUNTING_SYSTEMS, COALITION_PARTIES,
  DISTRICT_SCENARIOS,
  PARTIES, PRECINCT_SUN, BOUNDARY_PLANS, boundaryOutcome, condorcetWinner,
  countElection, districtOutcome, evaluateCoalition, thresholdOutcome,
  type BoundaryPlanId, type CandidateId, type CoalitionPartyId,
  type CountingScenarioId, type CountingSystem, type DistrictScenarioId,
  type DistrictSystem, type PartyId,
} from "./votingModel";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = Math.round(n).toLocaleString("en-US");
  return lang === "ar" ? arDigits(s) : s;
};
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);
const fmtDec = (lang: Lang, n: number, digits = 1) => {
  const s = n.toFixed(digits);
  return lang === "ar" ? arDigits(s).replace(".", "٫").replace("-", "−") : s;
};
const fmtPct = (lang: Lang, pct: number, digits = 0) =>
  lang === "ar" ? `${fmtDec(lang, pct, digits)}٪` : `${pct.toFixed(digits)}%`;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i] as T;
    a[i] = a[j] as T;
    a[j] = tmp;
  }
  return a;
}

// ------------------------------------------------------------------
// Fictional candidates and parties.
// ------------------------------------------------------------------
const CANDIDATE_INFO: Record<CandidateId, { ar: string; en: string; color: string }> = {
  layla: { ar: "ليلى", en: "Layla", color: "#0f766e" },
  omar: { ar: "عمر", en: "Omar", color: "#b45309" },
  sara: { ar: "سارة", en: "Sara", color: "#be185d" },
  karim: { ar: "كريم", en: "Karim", color: "#2563eb" },
};
const candidateName = (lang: Lang, id: CandidateId) =>
  L(lang, CANDIDATE_INFO[id].ar, CANDIDATE_INFO[id].en);

const PARTY_INFO: Record<PartyId, { ar: string; en: string; color: string }> = {
  sun: { ar: "حزب الشمس", en: "Sun Party", color: "#d97706" },
  river: { ar: "حزب النهر", en: "River Party", color: "#0284c7" },
  palm: { ar: "حزب النخلة", en: "Palm Party", color: "#15803d" },
};
const partyName = (lang: Lang, id: PartyId) =>
  L(lang, PARTY_INFO[id].ar, PARTY_INFO[id].en);

const COALITION_INFO: Record<CoalitionPartyId, { ar: string; en: string; color: string }> = {
  sun: { ar: "حزب الشمس", en: "Sun Party", color: "#d97706" },
  bridge: { ar: "حزب الجسر", en: "Bridge Party", color: "#7c3aed" },
  river: { ar: "حزب النهر", en: "River Party", color: "#0284c7" },
  palm: { ar: "حزب النخلة", en: "Palm Party", color: "#15803d" },
  oasis: { ar: "حزب الواحة", en: "Oasis Party", color: "#0f766e" },
  lantern: { ar: "حزب الفانوس", en: "Lantern Party", color: "#ca8a04" },
  compass: { ar: "حزب البوصلة", en: "Compass Party", color: "#64748b" },
};

// ------------------------------------------------------------------
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface VotingStore {
  systemsViewed: string[];
  spoilerSystems: string[];
  districtTasks: string[];
  boundaryPlans: string[];
  coalitionDone: boolean;
  cardsRead: number[];
  quizBest: number;
}
const STORE_KEY = "emtehanak-voting-v1";
const EMPTY_STORE: VotingStore = {
  systemsViewed: [], spoilerSystems: [], districtTasks: [],
  boundaryPlans: [], coalitionDone: false, cardsRead: [], quizBest: 0,
};
function loadStore(): VotingStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<VotingStore>;
    const nums = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
    const strs = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    return {
      systemsViewed: strs(p.systemsViewed),
      spoilerSystems: strs(p.spoilerSystems),
      districtTasks: strs(p.districtTasks),
      boundaryPlans: strs(p.boundaryPlans),
      coalitionDone: p.coalitionDone === true,
      cardsRead: nums(p.cardsRead),
      quizBest: typeof p.quizBest === "number" && Number.isFinite(p.quizBest)
        ? p.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}
function saveStore(s: VotingStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

const spoilerDiscovered = (s: VotingStore) =>
  s.spoilerSystems.includes("plurality") &&
  (s.spoilerSystems.includes("runoff") || s.spoilerSystems.includes("irv"));

interface ChallengeDef {
  id: string; ar: string; en: string;
  done: (s: VotingStore) => boolean;
  progress: (s: VotingStore) => string;
}
const CHALLENGES: ChallengeDef[] = [
  {
    id: "counting",
    ar: "جرّب أنظمة عدّ الأصوات الخمسة، وفي سيناريو «تقسيم الأصوات» قارن الفائز بالأغلبية النسبية بالفائز في الإعادة أو التصويت التفضيلي",
    en: "Try all five vote-counting systems, and in the vote-splitting scenario compare the plurality winner with the runoff or ranked-choice winner",
    done: (s) =>
      COUNTING_SYSTEMS.every((x) => s.systemsViewed.includes(x)) && spoilerDiscovered(s),
    progress: (s) =>
      `${COUNTING_SYSTEMS.filter((x) => s.systemsViewed.includes(x)).length + (spoilerDiscovered(s) ? 1 : 0)}/6`,
  },
  {
    id: "districts",
    ar: "في سيناريو «أغلبية مصنوعة» قارن مقاعد الدوائر الفردية بمقاعد التمثيل النسبي على الأصوات نفسها",
    en: "In the manufactured-majority scenario, compare single-member district seats with proportional seats on the same votes",
    done: (s) =>
      s.districtTasks.includes("manufactured-fptp") &&
      s.districtTasks.includes("manufactured-pr"),
    progress: (s) =>
      `${["manufactured-fptp", "manufactured-pr"].filter((x) => s.districtTasks.includes(x)).length}/2`,
  },
  {
    id: "boundaries",
    ar: "على خريطة الناخبين نفسها، جرّب خطة الصفوف وخطة الأعمدة وشاهد أغلبية المقاعد تنقلب",
    en: "On the same voter map, try the rows plan and the columns plan and watch the seat majority flip",
    done: (s) => s.boundaryPlans.includes("rows") && s.boundaryPlans.includes("columns"),
    progress: (s) =>
      `${["rows", "columns"].filter((x) => s.boundaryPlans.includes(x)).length}/2`,
  },
  {
    id: "coalition",
    ar: "كوّن ائتلاف أغلبية (٥١ مقعدًا فأكثر) من ثلاثة أحزاب على الأكثر وبمدى سياسي لا يزيد عن ٤",
    en: "Build a majority coalition (51+ seats) from at most three parties with a policy span of 4 or less",
    done: (s) => s.coalitionDone,
    progress: (s) => (s.coalitionDone ? "1/1" : "0/1"),
  },
  {
    id: "learn",
    ar: "اقرأ بطاقات التعلّم الست كلها",
    en: "Read all six learn cards",
    done: (s) => s.cardsRead.length >= 6,
    progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
  },
  {
    id: "quiz",
    ar: "هات ٦ من ٨ أو أكثر في الاختبار الختامي",
    en: "Score 6 of 8 or more in the final quiz",
    done: (s) => s.quizBest >= 6,
    progress: (s) => `${Math.min(s.quizBest, 8)}/8`,
  },
];

// ------------------------------------------------------------------
// Shared small pieces.
// ------------------------------------------------------------------
function StationShell({ icon, title, children }: {
  icon: React.ReactNode; title: string; children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <span className="text-accent">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function ChoiceGrid<T extends string>({ lang, value, options, onChange, label }: {
  lang: Lang;
  value: T;
  options: { id: T; ar: string; en: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className="min-h-11 flex-1 basis-[30%] rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
          style={{
            borderColor: value === o.id ? "var(--accent)" : "var(--border)",
            background: value === o.id ? "var(--accent-soft)" : "var(--bg)",
          }}>
          {L(lang, o.ar, o.en)}
        </button>
      ))}
    </div>
  );
}

function Readout({ label, value, tone }: {
  label: string; value: string; tone?: "good" | "bad" | "gold";
}) {
  return (
    <div className="rounded-2xl border border-line bg-bg px-3 py-2.5">
      <p className="text-[11px] font-bold leading-snug text-dim">{label}</p>
      <p className="mt-0.5 font-display text-base font-black leading-snug"
        style={{
          color: tone === "good" ? "var(--good)"
            : tone === "bad" ? "var(--bad)"
            : tone === "gold" ? "var(--gold)" : "var(--text)",
        }}>
        {value}
      </p>
    </div>
  );
}

function TaskList({ lang, rows, doneIds }: {
  lang: Lang;
  rows: { id: string; ar: string; en: string }[];
  doneIds: string[];
}) {
  return (
    <ul className="mt-3 flex flex-col gap-1.5">
      {rows.map((r) => {
        const done = doneIds.includes(r.id);
        return (
          <li key={r.id} className="flex items-center gap-2 text-sm font-bold"
            style={{ color: done ? "var(--good)" : "var(--dim)" }}>
            {done ? <Check className="h-4 w-4 shrink-0" /> : <Flag className="h-4 w-4 shrink-0" />}
            <span>{L(lang, r.ar, r.en)}</span>
          </li>
        );
      })}
    </ul>
  );
}

// ------------------------------------------------------------------
// Station 1 — counting the same ballots five ways.
// ------------------------------------------------------------------
const SCENARIO_INFO: Record<CountingScenarioId, {
  ar: string; en: string; descAr: string; descEn: string;
}> = {
  close: {
    ar: "سباق متقارب", en: "Close race",
    descAr: "ليلى تتقدم في الاختيار الأول بفارق صوتين، لكن عمر هو الاختيار الثاني عند أغلب الناخبين، وسارة تتقوى بتحويلات الأصوات.",
    descEn: "Layla leads on first choices by two votes, but Omar is most voters' second choice and Sara is strengthened by transfers.",
  },
  spoiler: {
    ar: "تقسيم الأصوات", en: "Vote splitting",
    descAr: "أنصار سارة يفضلون عمر على ليلى، لكن انقسام أصواتهم بين عمر وسارة يجعل ليلى تفوز بـ٤٠٪ فقط رغم أنها تخسر المواجهة المباشرة مع عمر ٤٠–٦٠.",
    descEn: "Sara's supporters prefer Omar to Layla, but splitting their votes between Omar and Sara lets Layla win with 40% even though she loses the head-to-head with Omar 40–60.",
  },
  consensus: {
    ar: "مرشحة إجماع", en: "Consensus favourite",
    descAr: "ليلى ليست الأولى فقط؛ كل الناخبين يقبلونها، فتفوز بكل أنظمة العد.",
    descEn: "Layla is not only first; every voter approves of her, so she wins under every counting system.",
  },
  polarized: {
    ar: "معسكران وكريم الوسط", en: "Two camps, Karim in the middle",
    descAr: "معسكرا ليلى وعمر متقاربان، وكريم اختيار ثانٍ عند أغلب الجميع لكنه أول عند قلة — فهل يفوز صاحب القاعدة أم صاحب القبول الواسع؟",
    descEn: "Layla's and Omar's camps are nearly tied, while Karim is almost everyone's second choice but few voters' first — should the base or broad acceptability win?",
  },
};

const SYSTEM_INFO: Record<CountingSystem, {
  ar: string; en: string; descAr: string; descEn: string;
  unitAr: string; unitEn: string;
}> = {
  plurality: {
    ar: "الأغلبية النسبية", en: "Plurality",
    descAr: "يفوز صاحب أكبر عدد من الاختيارات الأولى، حتى لو كان أقل من نصف الأصوات. بسيط وسريع، لكن تقسيم الأصوات بين مرشحين متقاربين قد يغيّر النتيجة.",
    descEn: "The most first choices wins, even below half the votes. Simple and fast, but splitting votes between similar candidates can change the result.",
    unitAr: "صوتًا أول", unitEn: "first-choice votes",
  },
  runoff: {
    ar: "جولة إعادة", en: "Two-round runoff",
    descAr: "أعلى مرشحين في الاختيار الأول يتواجهان في جولة ثانية. هنا نفترض أن الناخبين أنفسهم حضروا ولم يغيّروا ترتيبهم؛ في الواقع قد تتغير المشاركة والحملات بين الجولتين.",
    descEn: "The top two on first choices meet in a second round. Here the same voters turn out with the same rankings; in real life turnout and campaigning can change between rounds.",
    unitAr: "صوتًا في الإعادة", unitEn: "runoff votes",
  },
  irv: {
    ar: "التصويت التفضيلي", en: "Ranked choice (IRV)",
    descAr: "يُستبعد صاحب أقل الأصوات مرة بعد مرة، وتنتقل بطاقاته إلى الاختيار التالي المتبقي فيها، حتى يحصل مرشح على أكثر من نصف البطاقات المستمرة أو يبقى وحده.",
    descEn: "The lowest candidate is eliminated again and again, and their ballots transfer to the next ranked candidate still standing, until someone holds over half the continuing ballots or stands alone.",
    unitAr: "صوتًا بعد التحويل", unitEn: "votes after transfers",
  },
  borda: {
    ar: "نقاط بوردا", en: "Borda count",
    descAr: "كل بطاقة تعطي ٣ نقاط للأول و٢ للثاني و١ للثالث وصفرًا للأخير. يكافئ القبول الواسع والاختيارات الثانية، لا القاعدة الأولى فقط.",
    descEn: "Each ballot gives 3 points to its first rank, 2 to the second, 1 to the third and 0 to the last. It rewards broad acceptability and second choices, not only first-choice bases.",
    unitAr: "نقطة بوردا", unitEn: "Borda points",
  },
  approval: {
    ar: "التصويت بالقبول", en: "Approval voting",
    descAr: "يستطيع الناخب قبول أكثر من مرشح في البطاقة نفسها، ويفوز صاحب أكبر عدد من القبول. لا يرتب الناخب المقبولين فيما بينهم.",
    descEn: "A voter may approve several candidates on the same ballot, and the most-approved wins. Voters do not rank the candidates they approve.",
    unitAr: "قبولًا", unitEn: "approvals",
  },
};

function CountingStation({ lang, systemsViewed, spoilerDone, onView }: {
  lang: Lang;
  systemsViewed: string[];
  spoilerDone: boolean;
  onView: (system: CountingSystem, scenario: CountingScenarioId) => void;
}) {
  const [scenario, setScenario] = useState<CountingScenarioId>("close");
  const [system, setSystem] = useState<CountingSystem>("plurality");
  const profiles = COUNTING_SCENARIOS[scenario];
  const result = useMemo(() => countElection(profiles, system), [profiles, system]);
  const allResults = useMemo(
    () => COUNTING_SYSTEMS.map((s) => countElection(profiles, s)),
    [profiles],
  );
  const condorcet = useMemo(() => condorcetWinner(profiles), [profiles]);
  const maxScore = Math.max(1, ...CANDIDATES.map((c) => result.scores[c]));
  const sorted = [...CANDIDATES].sort((a, b) => result.scores[b] - result.scores[a]);

  const pickScenario = (next: CountingScenarioId) => {
    setScenario(next);
    onView(system, next);
  };
  const pickSystem = (next: CountingSystem) => {
    setSystem(next);
    onView(next, scenario);
  };

  return (
    <StationShell icon={<Vote className="h-5 w-5" />}
      title={L(lang, "محطة عدّ الأصوات: البطاقات نفسها، خمس نتائج ممكنة",
        "Counting station: the same ballots, five possible results")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "مئة ناخب في مدينة خيالية رتّبوا أربعة مرشحين. غيّر السيناريو ونظام العد، وشاهد كيف قد يتغير الفائز دون أن تتغير بطاقة واحدة.",
          "One hundred voters in a fictional city ranked four candidates. Change the scenario and the counting system, and watch the winner change without a single ballot changing.")}
      </p>
      <ChoiceGrid lang={lang} value={scenario}
        label={L(lang, "سيناريو التصويت", "Voting scenario")}
        options={(Object.keys(SCENARIO_INFO) as CountingScenarioId[]).map((id) => ({
          id, ar: SCENARIO_INFO[id].ar, en: SCENARIO_INFO[id].en,
        }))}
        onChange={pickScenario} />
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang, SCENARIO_INFO[scenario].descAr, SCENARIO_INFO[scenario].descEn)}
      </p>

      <div className="mt-3 flex flex-col gap-1.5" aria-label={L(lang, "بطاقات الناخبين", "Ballot profiles")}>
        {profiles.map((p, i) => (
          <div key={i} className="rounded-2xl border border-line bg-bg px-3 py-2">
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-bold text-ink">
              <span className="font-display text-accent">
                {fmtNum(lang, p.count)} {L(lang, "ناخبًا:", "voters:")}
              </span>
              {p.ranking.map((c, j) => (
                <span key={c} className="flex items-center gap-1.5">
                  {j > 0 && <span className="text-dim" aria-hidden="true">›</span>}
                  <span className="rounded-full px-2 py-0.5 text-xs font-black text-white"
                    style={{ background: CANDIDATE_INFO[c].color }}>
                    {candidateName(lang, c)}
                  </span>
                </span>
              ))}
            </p>
            <p className="mt-1 text-xs font-bold text-dim">
              {L(lang, "يقبلون أيضًا:", "They approve:")}{" "}
              {p.approvals.map((c) => candidateName(lang, c)).join(lang === "ar" ? "، " : ", ")}
            </p>
          </div>
        ))}
      </div>

      <ChoiceGrid lang={lang} value={system}
        label={L(lang, "نظام عدّ الأصوات", "Vote-counting system")}
        options={COUNTING_SYSTEMS.map((id) => ({
          id, ar: SYSTEM_INFO[id].ar, en: SYSTEM_INFO[id].en,
        }))}
        onChange={pickSystem} />
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang, SYSTEM_INFO[system].descAr, SYSTEM_INFO[system].descEn)}
      </p>

      <div className="mt-3 flex flex-col gap-2.5">
        {sorted.map((c) => {
          const score = result.scores[c];
          const isWinner = c === result.winner;
          return (
            <div key={c}>
              <p className="flex items-baseline justify-between gap-2 text-sm font-bold text-ink">
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-3 shrink-0 rounded-full"
                    style={{ background: CANDIDATE_INFO[c].color }} />
                  {candidateName(lang, c)}
                  {isWinner && (
                    <span className="rounded-full px-2 py-0.5 text-[11px] font-black text-ink"
                      style={{ background: "var(--gold-soft)" }}>
                      {L(lang, "الفائز", "Winner")}
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-display" dir="auto">
                  {fmtNum(lang, score)} {L(lang, SYSTEM_INFO[system].unitAr, SYSTEM_INFO[system].unitEn)}
                  {system !== "borda" && ` · ${fmtPct(lang, (score / result.totalBallots) * 100)}`}
                </span>
              </p>
              <div className="mt-1 h-3 rounded-full" style={{ background: "var(--surface-2)" }}>
                <div className="h-3 rounded-full transition-all duration-300"
                  style={{
                    width: `${(score / maxScore) * 100}%`,
                    background: CANDIDATE_INFO[c].color,
                  }} />
              </div>
            </div>
          );
        })}
      </div>

      {(system === "runoff" || system === "irv") && (
        <div className="mt-3 rounded-2xl border border-line bg-bg px-3 py-2.5">
          <p className="font-display text-sm font-bold text-ink">
            {system === "runoff"
              ? L(lang, "الجولة الأولى ثم الإعادة", "First round, then the runoff")
              : L(lang, "جولات الاستبعاد والتحويل", "Elimination and transfer rounds")}
          </p>
          <ul className="mt-1.5 flex flex-col gap-1 text-sm font-bold text-dim">
            {result.rounds.map((round, i) => (
              <li key={i}>
                {L(lang, `الجولة ${fmtNum(lang, i + 1)}:`, `Round ${i + 1}:`)}{" "}
                {CANDIDATES.filter((c) => round.counts[c] > 0)
                  .map((c) => `${candidateName(lang, c)} ${fmtNum(lang, round.counts[c])}`)
                  .join(lang === "ar" ? "، " : ", ")}
                {round.eliminated && (
                  <span style={{ color: "var(--bad)" }}>
                    {" "}— {L(lang,
                      `يخرج اسم ${candidateName(lang, round.eliminated)} من الجولة وتنتقل البطاقات`,
                      `${candidateName(lang, round.eliminated)} is eliminated and their ballots transfer`)}
                  </span>
                )}
                {round.exhausted > 0 && (
                  <span>
                    {" "}({fmtNum(lang, round.exhausted)}{" "}
                    {L(lang, "بطاقة بلا اختيار متبقٍّ", "ballots with no ranked candidate left")})
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-3 text-sm font-bold leading-relaxed text-ink" role="status">
        {condorcet
          ? L(lang,
              `في المواجهات المباشرة واحدًا ضد واحد، ${candidateName(lang, condorcet)} في المقدمة أمام كل منافس على حدة (كوندورسيه) — ومع ذلك قد لا يختار كل نظام عدٍّ الاسم نفسه.`,
              `Head to head, ${candidateName(lang, condorcet)} beats every rival one on one (the Condorcet winner) — yet not every counting system selects them.`)
          : L(lang,
              "لا يوجد مرشح يهزم كل منافسيه في المواجهات المباشرة في هذا السيناريو.",
              "No candidate beats every rival head to head in this scenario.")}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {allResults.map((r) => (
          <button key={r.system} type="button" onClick={() => pickSystem(r.system)}
            aria-pressed={system === r.system}
            className="min-h-12 rounded-2xl border-2 px-2.5 py-2 text-start"
            style={{
              borderColor: system === r.system ? "var(--accent)" : "var(--border)",
              background: "var(--bg)",
            }}>
            <span className="block text-[11px] font-bold text-dim">
              {L(lang, SYSTEM_INFO[r.system].ar, SYSTEM_INFO[r.system].en)}
            </span>
            <span className="mt-0.5 flex items-center gap-1.5 font-display text-sm font-black text-ink">
              <span className="h-2.5 w-2.5 rounded-full"
                style={{ background: CANDIDATE_INFO[r.winner].color }} />
              {candidateName(lang, r.winner)}
            </span>
          </button>
        ))}
      </div>

      <TaskList lang={lang}
        rows={[
          ...COUNTING_SYSTEMS.map((id) => ({
            id, ar: `جرّب ${SYSTEM_INFO[id].ar}`, en: `Try ${SYSTEM_INFO[id].en}`,
          })),
          {
            id: "__spoiler",
            ar: "اكتشف انقلاب الفائز في سيناريو تقسيم الأصوات",
            en: "Discover the winner flipping in the vote-splitting scenario",
          },
        ]}
        doneIds={[...systemsViewed, ...(spoilerDone ? ["__spoiler"] : [])]} />
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2 — districts vs proportional representation.
// ------------------------------------------------------------------
const DISTRICT_SCENARIO_INFO: Record<DistrictScenarioId, {
  ar: string; en: string; descAr: string; descEn: string;
}> = {
  uniform: {
    ar: "انتشار متساوٍ", en: "Evenly spread",
    descAr: "حزب الشمس يتقدم بنحو ٤٥٪ في كل دائرة تقريبًا، والنهر بنحو ٣٥٪، والنخلة بنحو ٢٠٪ في كل مكان.",
    descEn: "The Sun Party leads with about 45% in nearly every district, River has about 35% and Palm about 20% everywhere.",
  },
  concentrated: {
    ar: "تركز جغرافي", en: "Geographically concentrated",
    descAr: "لكل حزب منطقة قوية: الشمس في خمس دوائر، والنهر في أربع، والنخلة في ثلاث.",
    descEn: "Each party has a home region: Sun in five districts, River in four and Palm in three.",
  },
  manufactured: {
    ar: "أغلبية مصنوعة", en: "Manufactured majority",
    descAr: "حزب النهر يكسب أصواتًا أكثر على مستوى البلد، لكن أصواته مكدسة في ثلاث دوائر بفوارق ضخمة، بينما يكسب الشمس ثماني دوائر بفوارق صغيرة.",
    descEn: "The River Party wins more votes nationally, but its support is packed into three landslide districts while Sun wins eight districts narrowly.",
  },
};

function DistrictStation({ lang, tasks, onTask }: {
  lang: Lang; tasks: string[]; onTask: (id: string) => void;
}) {
  const [scenario, setScenario] = useState<DistrictScenarioId>("uniform");
  const [system, setSystem] = useState<DistrictSystem>("fptp");
  const outcome = useMemo(() => districtOutcome(scenario, system), [scenario, system]);
  const districts = DISTRICT_SCENARIOS[scenario];

  const pickScenario = (next: DistrictScenarioId) => {
    setScenario(next);
    if (next === "manufactured") onTask(`manufactured-${system}`);
  };
  const pickSystem = (next: DistrictSystem) => {
    setSystem(next);
    if (scenario === "manufactured") onTask(`manufactured-${next}`);
  };

  const seatDots = PARTIES.flatMap((party) =>
    Array.from({ length: outcome.seats[party] }, () => party),
  );

  return (
    <StationShell icon={<Landmark className="h-5 w-5" />}
      title={L(lang, "محطة الدوائر والتمثيل: أين تسكن الأصوات؟",
        "Districts & representation: where do the votes live?")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "اثنتا عشرة دائرة متساوية، في كل واحدة ١٠٠ ناخب وثلاثة أحزاب خيالية. قارن نظام الدائرة الفردية (الفائز الأول يأخذ مقعد الدائرة) بالتمثيل النسبي الوطني بطريقة دونت، على الأصوات نفسها تمامًا.",
          "Twelve equal districts, 100 voters each, three fictional parties. Compare single-member districts (the plurality winner takes the district seat) with national proportional representation by D'Hondt, on exactly the same votes.")}
      </p>
      <ChoiceGrid lang={lang} value={scenario}
        label={L(lang, "سيناريو توزيع الأصوات", "Vote distribution scenario")}
        options={(Object.keys(DISTRICT_SCENARIO_INFO) as DistrictScenarioId[]).map((id) => ({
          id, ar: DISTRICT_SCENARIO_INFO[id].ar, en: DISTRICT_SCENARIO_INFO[id].en,
        }))}
        onChange={pickScenario} />
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang, DISTRICT_SCENARIO_INFO[scenario].descAr, DISTRICT_SCENARIO_INFO[scenario].descEn)}
      </p>
      <ChoiceGrid lang={lang} value={system}
        label={L(lang, "نظام التمثيل", "Representation system")}
        options={[
          { id: "fptp" as DistrictSystem, ar: "دوائر فردية", en: "Single-member districts" },
          { id: "pr" as DistrictSystem, ar: "تمثيل نسبي (دونت)", en: "Proportional (D'Hondt)" },
        ]}
        onChange={pickSystem} />

      <div className="mt-3 rounded-2xl border border-line bg-bg px-3 py-3">
        <p className="flex items-baseline justify-between gap-2 font-display text-sm font-bold text-ink">
          <span>{L(lang, "مقاعد البرلمان", "Parliament seats")}</span>
          <span className="text-dim">
            {L(lang,
              `الأغلبية ${fmtNum(lang, outcome.majoritySeats)} من ${fmtNum(lang, outcome.totalSeats)}`,
              `Majority ${outcome.majoritySeats} of ${outcome.totalSeats}`)}
          </span>
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5" aria-hidden="true">
          {seatDots.map((party, i) => (
            <span key={i} className="h-5 w-5 rounded-full border-2 border-white shadow-sm"
              style={{ background: PARTY_INFO[party].color }} />
          ))}
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {PARTIES.map((party) => (
            <div key={party}>
              <p className="flex items-baseline justify-between gap-2 text-sm font-bold text-ink">
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-full" style={{ background: PARTY_INFO[party].color }} />
                  {partyName(lang, party)}
                </span>
                <span dir="auto">
                  {L(lang, "أصوات", "Votes")} {fmtPct(lang, outcome.votePct[party], 1)}
                  {" · "}
                  {L(lang, "مقاعد", "Seats")} {fmtNum(lang, outcome.seats[party])}
                  {" ("}{fmtPct(lang, outcome.seatPct[party], 1)}{")"}
                </span>
              </p>
              <div className="relative mt-1 h-3 rounded-full" style={{ background: "var(--surface-2)" }}>
                <div className="absolute inset-y-0 rounded-full opacity-35"
                  style={{
                    insetInlineStart: 0,
                    width: `${outcome.votePct[party]}%`,
                    background: PARTY_INFO[party].color,
                  }} />
                <div className="absolute inset-y-0 rounded-full transition-all duration-300"
                  style={{
                    insetInlineStart: 0,
                    width: `${outcome.seatPct[party]}%`,
                    background: PARTY_INFO[party].color,
                  }} />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs font-bold text-dim">
          {L(lang,
            "الشريط الفاتح: نسبة الأصوات. الشريط الغامق: نسبة المقاعد.",
            "Light bar: vote share. Dark bar: seat share.")}
        </p>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Readout
          label={L(lang, "مؤشر غالاغر لعدم التناسب (الأقل أقرب للتناسب)",
            "Gallagher disproportionality (lower is closer to proportional)")}
          value={fmtDec(lang, outcome.gallagher, 1)}
          tone={outcome.gallagher <= 6 ? "good" : outcome.gallagher >= 20 ? "bad" : "gold"} />
        <Readout
          label={system === "fptp"
            ? L(lang, "أصوات ضائعة (لخاسرين أو فوق حاجة الفائز)",
                "Wasted votes (for losers or above the winner's need)")
            : L(lang, "أصوات لأحزاب بلا مقعد", "Votes for parties with no seat")}
          value={`${fmtNum(lang, outcome.wastedVotes)} / ${fmtNum(lang, outcome.totalVotes)}`} />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2"
        aria-label={L(lang, "خريطة الدوائر الاثنتي عشرة", "Map of the twelve districts")}>
        {districts.map((row, i) => {
          const winner = outcome.districtWinners[i] ?? "sun";
          const winnerVotes = row[PARTIES.indexOf(winner)] ?? 0;
          return (
            <div key={i} className="rounded-2xl border border-line bg-bg px-2 py-2">
              <p className="flex items-baseline justify-between text-[11px] font-black text-dim">
                <span>{L(lang, `دائرة ${fmtNum(lang, i + 1)}`, `District ${i + 1}`)}</span>
                <span style={{ color: PARTY_INFO[winner].color }}>
                  {fmtNum(lang, winnerVotes)}
                </span>
              </p>
              <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full" aria-hidden="true">
                {PARTIES.map((party, j) => (
                  <span key={party}
                    style={{
                      width: `${row[j] ?? 0}%`,
                      background: PARTY_INFO[party].color,
                    }} />
                ))}
              </div>
              <p className="mt-1 truncate text-[11px] font-bold text-ink">
                {partyName(lang, winner)}
              </p>
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-sm font-bold leading-relaxed text-ink" role="status">
        {scenario === "uniform" && system === "fptp" && L(lang,
          "حزب الشمس أخذ المقاعد الاثني عشر كلها بنحو ٤٥٪ من الأصوات فقط، لأن تقدمه الصغير تكرر في كل دائرة.",
          "The Sun Party took all twelve seats with only about 45% of the vote, because its small lead repeated in every district.")}
        {scenario === "uniform" && system === "pr" && L(lang,
          "بالتمثيل النسبي صارت المقاعد ٦–٤–٢، قريبة من نسب الأصوات، لكن لا حزب يملك أغلبية وحده.",
          "Under proportional representation the seats became 6–4–2, close to the vote shares, but no party holds a majority alone.")}
        {scenario === "concentrated" && L(lang,
          "حين تتركز أصوات كل حزب في مناطق، تقترب مقاعد الدوائر الفردية من نسب الأصوات — الجغرافيا جزء من النتيجة.",
          "When each party's votes are concentrated in regions, single-member district seats come close to the vote shares — geography is part of the result.")}
        {scenario === "manufactured" && system === "fptp" && L(lang,
          "حزب النهر فاز بالأصوات على مستوى البلد، لكن الشمس أخذ ٨ مقاعد من ١٢: أغلبية مقاعد مصنوعة من توزيع الأصوات على الدوائر.",
          "The River Party won the national vote, yet Sun took 8 of 12 seats: a seat majority manufactured by how votes are distributed across districts.")}
        {scenario === "manufactured" && system === "pr" && L(lang,
          "بالتمثيل النسبي اختفت الأغلبية المصنوعة وصارت المقاعد قريبة من الأصوات، وسيحتاج أي حكم إلى ائتلاف.",
          "Under proportional representation the manufactured majority vanished and seats track votes, so governing would need a coalition.")}
      </p>

      <TaskList lang={lang}
        rows={[
          {
            id: "manufactured-fptp",
            ar: "شاهد الأغلبية المصنوعة في الدوائر الفردية",
            en: "See the manufactured majority in single-member districts",
          },
          {
            id: "manufactured-pr",
            ar: "قارنها بالتمثيل النسبي على الأصوات نفسها",
            en: "Compare it with proportional representation on the same votes",
          },
        ]}
        doneIds={tasks} />
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3 — drawing district boundaries.
// ------------------------------------------------------------------
const PLAN_INFO: Record<BoundaryPlanId, {
  ar: string; en: string; descAr: string; descEn: string;
}> = {
  rows: {
    ar: "خطة الصفوف", en: "Rows plan",
    descAr: "دوائر أفقية تقسم عمود تركز النهر على الدوائر الخمس كلها (تفتيت): النهر يفوز بكل مقعد ٢٧٠–٢٣٠.",
    descEn: "Horizontal districts split the River concentration column across all five districts (cracking): River wins every seat 270–230.",
  },
  columns: {
    ar: "خطة الأعمدة", en: "Columns plan",
    descAr: "دوائر رأسية تكدّس ناخبي النهر في دائرة واحدة يفوز بها باكتساح، ويكسب الشمس الدوائر الأربع الباقية بفوارق صغيرة (حشد).",
    descEn: "Vertical districts pack River voters into one landslide district, and Sun wins the other four narrowly (packing).",
  },
  split: {
    ar: "خطة التقسيم", en: "Split plan",
    descAr: "عمود تركز النهر موزع على دائرتين، والشمس يكسب ثلاث دوائر: أغلبية مقاعد ٣–٢ أقرب إلى نسبة الأصوات.",
    descEn: "The River concentration column is split between two districts and Sun wins three: a 3–2 seat majority closer to the vote share.",
  },
};
const DISTRICT_COLORS = ["#0f766e", "#b45309", "#be185d", "#2563eb", "#7c3aed"];

function BoundaryStation({ lang, plans, onPlan }: {
  lang: Lang; plans: string[]; onPlan: (plan: BoundaryPlanId) => void;
}) {
  const [plan, setPlan] = useState<BoundaryPlanId>("rows");
  const outcome = useMemo(() => boundaryOutcome(plan), [plan]);
  const assignment = BOUNDARY_PLANS[plan];
  const favoured = outcome.efficiencyGap > 0.005
    ? "river" : outcome.efficiencyGap < -0.005 ? "sun" : null;

  const pick = (next: BoundaryPlanId) => {
    setPlan(next);
    onPlan(next);
  };

  return (
    <StationShell icon={<MapIcon className="h-5 w-5" />}
      title={L(lang, "محطة رسم الحدود: الناخبون أنفسهم، خرائط مختلفة",
        "Boundary station: the same voters, different maps")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "خريطة من ٢٥ منطقة صغيرة، في كل واحدة ١٠٠ ناخب: حزب النهر عنده ٥٤٪ من الأصوات وحزب الشمس ٤٦٪، وناخبو النهر متركزون في العمود الأيسر. كل خطة تقسم الخريطة إلى خمس دوائر متصلة متساوية السكان (٥٠٠ ناخب). غيّر الخطة فقط.",
          "A map of 25 precincts, 100 voters each: the River Party holds 54% of the vote and Sun 46%, with River voters concentrated in the left column. Every plan divides the map into five contiguous, equal-population districts (500 voters). Change only the plan.")}
      </p>
      <ChoiceGrid lang={lang} value={plan}
        label={L(lang, "خطة تقسيم الدوائر", "District boundary plan")}
        options={(Object.keys(PLAN_INFO) as BoundaryPlanId[]).map((id) => ({
          id, ar: PLAN_INFO[id].ar, en: PLAN_INFO[id].en,
        }))}
        onChange={pick} />
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang, PLAN_INFO[plan].descAr, PLAN_INFO[plan].descEn)}
      </p>

      <div className="mx-auto mt-3 grid max-w-sm grid-cols-5 gap-1" dir="ltr"
        aria-label={L(lang, "خريطة المناطق الصغيرة والدوائر", "Precinct and district map")}>
        {PRECINCT_SUN.map((row, r) =>
          row.map((sunVotes, c) => {
            const district = assignment[r]?.[c] ?? 0;
            const riverStrong = sunVotes < 50;
            return (
              <div key={`${r}-${c}`}
                className="flex aspect-square flex-col items-center justify-center rounded-lg border-2"
                style={{
                  borderColor: DISTRICT_COLORS[district],
                  background: riverStrong
                    ? "rgba(2, 132, 199, 0.20)"
                    : "rgba(217, 119, 6, 0.18)",
                }}>
                <span className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black text-white"
                  style={{ background: DISTRICT_COLORS[district] }}>
                  {fmtNum(lang, district + 1)}
                </span>
                <span className="mt-0.5 text-[10px] font-black text-ink" dir="auto">
                  {L(lang, "شمس", "Sun")} {fmtPct(lang, sunVotes)}
                </span>
              </div>
            );
          }),
        )}
      </div>
      <p className="mt-2 text-center text-xs font-bold text-dim">
        {L(lang,
          "الرقم داخل كل منطقة هو رقم دائرتها، والنسبة هي أصوات حزب الشمس فيها.",
          "The number in each precinct is its district; the percentage is the Sun Party vote there.")}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Readout
          label={L(lang, "الأصوات الكلية (لا تتغير)", "Total votes (unchanged)")}
          value={`${L(lang, "نهر", "River")} ${fmtPct(lang, (outcome.voteTotals.river / outcome.totalVotes) * 100)} · ${L(lang, "شمس", "Sun")} ${fmtPct(lang, (outcome.voteTotals.sun / outcome.totalVotes) * 100)}`} />
        <Readout
          label={L(lang, "المقاعد في هذه الخطة", "Seats under this plan")}
          value={`${L(lang, "نهر", "River")} ${fmtNum(lang, outcome.seats.river)} · ${L(lang, "شمس", "Sun")} ${fmtNum(lang, outcome.seats.sun)}`}
          tone="gold" />
        <Readout
          label={L(lang, "أصوات ضائعة: شمس / نهر", "Wasted votes: Sun / River")}
          value={`${fmtNum(lang, outcome.wasted.sun)} / ${fmtNum(lang, outcome.wasted.river)}`} />
        <Readout
          label={L(lang, "فجوة الكفاءة", "Efficiency gap")}
          value={`${fmtPct(lang, Math.abs(outcome.efficiencyGap) * 100, 1)}${favoured
            ? ` ${L(lang, "لصالح", "favouring")} ${favoured === "river"
                ? L(lang, "النهر", "River") : L(lang, "الشمس", "Sun")}`
            : ""}`} />
      </div>

      <ul className="mt-3 flex flex-col gap-1.5">
        {outcome.districts.map((d, i) => (
          <li key={i} className="flex items-center gap-2 text-sm font-bold text-ink">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black text-white"
              style={{ background: DISTRICT_COLORS[i] }}>
              {fmtNum(lang, i + 1)}
            </span>
            <span className="flex-1">
              {L(lang, "شمس", "Sun")} {fmtNum(lang, d.sun)} · {L(lang, "نهر", "River")} {fmtNum(lang, d.river)}
            </span>
            <span style={{ color: d.winner === "sun" ? PARTY_INFO.sun.color : PARTY_INFO.river.color }}>
              {d.winner === "sun" ? partyName(lang, "sun") : partyName(lang, "river")}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-sm leading-relaxed text-dim">
        {L(lang,
          "الحشد يكدّس أنصار طرف في دوائر قليلة يفوز بها بفوارق ضخمة، والتفتيت يوزعهم بحيث يخسرون بفوارق صغيرة في دوائر كثيرة. الأثر وحده لا يثبت نية رسام الخريطة؛ المعايير المحايدة هي تساوي السكان والاتصال الجغرافي واحترام المجتمعات المحلية قدر الإمكان.",
          "Packing concentrates one side's supporters into a few landslide districts; cracking spreads them so they lose narrowly in many districts. The effect alone does not prove the map-drawer's intent; the neutral criteria are equal population, geographic contiguity and respecting local communities where possible.")}
      </p>

      <TaskList lang={lang}
        rows={[
          { id: "rows", ar: "جرّب خطة الصفوف", en: "Try the rows plan" },
          { id: "columns", ar: "جرّب خطة الأعمدة", en: "Try the columns plan" },
          { id: "split", ar: "جرّب خطة التقسيم", en: "Try the split plan" },
        ]}
        doneIds={plans} />
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 4 — threshold and coalition.
// ------------------------------------------------------------------
function CoalitionStation({ lang, done, onDone }: {
  lang: Lang; done: boolean; onDone: () => void;
}) {
  const [threshold, setThreshold] = useState(5);
  const [selected, setSelected] = useState<CoalitionPartyId[]>([]);
  const outcome = useMemo(() => thresholdOutcome(threshold), [threshold]);
  const evaluation = useMemo(
    () => evaluateCoalition(selected, outcome),
    [selected, outcome],
  );
  const qualifies =
    evaluation.hasMajority && evaluation.partyCount <= 3 && evaluation.span <= 4;

  useEffect(() => {
    if (qualifies && !done) onDone();
  }, [qualifies, done, onDone]);

  const toggle = (id: CoalitionPartyId) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <StationShell icon={<Users className="h-5 w-5" />}
      title={L(lang, "محطة العتبة والائتلاف: من يحكم بعد الفرز؟",
        "Threshold & coalition: who governs after the count?")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "سبعة أحزاب خيالية تقاسمت الأصوات، و١٠٠ مقعد توزع بطريقة دونت على الأحزاب التي تجتاز عتبة الحسم فقط. حرّك العتبة، ثم اضغط على الأحزاب لبناء ائتلاف أغلبية.",
          "Seven fictional parties shared the vote, and 100 seats are allocated by D'Hondt only among parties clearing the threshold. Move the threshold, then tap parties to build a majority coalition.")}
      </p>

      <label className="mt-3 block">
        <span className="flex items-baseline justify-between gap-2 text-sm font-bold text-ink">
          <span>{L(lang, "عتبة الحسم", "Electoral threshold")}</span>
          <span className="font-display text-accent" dir="auto">{fmtPct(lang, threshold)}</span>
        </span>
        <input type="range" min={0} max={10} step={1} value={threshold}
          aria-label={L(lang, "عتبة الحسم", "Electoral threshold")}
          onChange={(e) => setThreshold(Number(e.target.value))}
          className="mt-1.5 h-8 w-full accent-[var(--accent)]" />
        <span className="flex justify-between text-[11px] font-bold text-dim" dir="ltr">
          <span>{fmtPct(lang, 0)}</span>
          <span>{fmtPct(lang, 10)}</span>
        </span>
      </label>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <Readout
          label={L(lang, "أصوات تحت العتبة لا تنتخب أحدًا",
            "Votes below the threshold electing nobody")}
          value={fmtPct(lang, outcome.wastedVotePct)}
          tone={outcome.wastedVotePct >= 10 ? "bad" : outcome.wastedVotePct > 0 ? "gold" : "good"} />
        <Readout
          label={L(lang, "أحزاب داخل البرلمان", "Parties in parliament")}
          value={fmtNum(lang, outcome.eligible.length)} />
      </div>

      <div className="mt-3 flex flex-col gap-2">
        {COALITION_PARTIES.map((party) => {
          const seats = outcome.seats[party.id];
          const isSelected = selected.includes(party.id);
          const info = COALITION_INFO[party.id];
          return (
            <button key={party.id} type="button" disabled={seats === 0}
              aria-pressed={isSelected}
              onClick={() => toggle(party.id)}
              className="flex min-h-12 items-center gap-2.5 rounded-2xl border-2 px-3 py-2 text-start disabled:opacity-45"
              style={{
                borderColor: isSelected ? "var(--accent)" : "var(--border)",
                background: isSelected ? "var(--accent-soft)" : "var(--bg)",
              }}>
              <span className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: info.color }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-sm font-bold text-ink">
                  {L(lang, info.ar, info.en)}
                </span>
                <span className="block text-[11px] font-bold text-dim">
                  {L(lang, "أصوات", "Votes")} {fmtPct(lang, party.votePct)}
                  {" · "}
                  {L(lang, "موضع سياسي", "Policy position")} {fmtNum(lang, party.position)}/{fmtNum(lang, 10)}
                  {seats === 0 && ` · ${L(lang, "تحت العتبة", "below threshold")}`}
                </span>
              </span>
              <span className="shrink-0 font-display text-base font-black text-ink">
                {fmtNum(lang, seats)} {L(lang, "مقعدًا", "seats")}
              </span>
              {isSelected && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} />}
            </button>
          );
        })}
      </div>

      <div className="mt-3 rounded-2xl border border-line bg-bg px-3 py-3" role="status">
        <p className="flex items-baseline justify-between gap-2 font-display text-sm font-bold text-ink">
          <span>{L(lang, "ائتلافك", "Your coalition")}</span>
          <span dir="auto">
            {fmtNum(lang, evaluation.seats)} / {fmtNum(lang, outcome.majoritySeats)}{" "}
            {L(lang, "مقعدًا للأغلبية", "seats for a majority")}
          </span>
        </p>
        <div className="relative mt-2 h-3 rounded-full" style={{ background: "var(--surface-2)" }}>
          <div className="h-3 rounded-full transition-all duration-300"
            style={{
              width: `${Math.min(100, evaluation.seats)}%`,
              background: evaluation.hasMajority ? "var(--good)" : "var(--gold)",
            }} />
          <span className="absolute inset-y-[-3px] w-0.5 bg-ink" aria-hidden="true"
            style={{ insetInlineStart: "51%" }} />
        </div>
        <p className="mt-2 text-sm font-bold leading-relaxed text-dim">
          {selected.length === 0
            ? L(lang, "اضغط على حزب أو أكثر لبدء الائتلاف.",
                "Tap one or more parties to start the coalition.")
            : evaluation.hasMajority
              ? L(lang,
                  `أغلبية بفائض ${fmtNum(lang, evaluation.surplus)} مقعدًا، من ${fmtNum(lang, evaluation.partyCount)} حزبًا وبمدى سياسي ${fmtNum(lang, evaluation.span)}.`,
                  `A majority with ${evaluation.surplus} seats to spare, from ${evaluation.partyCount} parties with a policy span of ${evaluation.span}.`)
              : L(lang,
                  `ينقصك ${fmtNum(lang, Math.abs(evaluation.surplus))} مقعدًا عن الأغلبية؛ المدى السياسي الحالي ${fmtNum(lang, evaluation.span)}.`,
                  `You are ${Math.abs(evaluation.surplus)} seats short of a majority; the current policy span is ${evaluation.span}.`)}
        </p>
        {qualifies && (
          <p className="pop-in mt-2 flex items-center gap-1.5 font-display text-sm font-black"
            style={{ color: "var(--good)" }}>
            <Check className="h-4 w-4" />
            {L(lang, "ائتلاف أغلبية متماسك — التحدي اكتمل!",
              "A cohesive majority coalition — challenge complete!")}
          </p>
        )}
        {selected.length > 0 && (
          <button type="button" onClick={() => setSelected([])}
            className="mt-2 flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 font-display text-sm font-bold text-ink">
            <RotateCcw className="h-4 w-4" />
            {L(lang, "ابدأ ائتلافًا جديدًا", "Start a new coalition")}
          </button>
        )}
      </div>

      <p className="mt-3 text-sm leading-relaxed text-dim">
        {L(lang,
          "العتبة الأعلى تقلل تفتت البرلمان لكنها تهدر أصواتًا أكثر، والعتبة الأدنى تمثل أحزابًا صغيرة أكثر لكنها قد تصعّب تشكيل حكومة. الائتلاف الأوسع أثبت عدديًا، والأضيق مدى أسهل اتفاقًا على السياسات عادة.",
          "A higher threshold reduces parliamentary fragmentation but wastes more votes; a lower one represents more small parties but can make forming a government harder. A broader coalition is numerically safer, while a narrower policy span is usually easier to agree on policy.")}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS = [
  {
    ar: "الأصوات نفسها، قواعد مختلفة", en: "Same votes, different rules",
    bodyAr: "لا يوجد نظام عد محايد تمامًا: الأغلبية النسبية تسأل «من الأول عند أكبر عدد؟»، والإعادة تسأل «من يفوز في مواجهة أخيرة؟»، والتصويت التفضيلي ينقل بطاقات المستبعدين، وبوردا يكافئ الترتيب الكامل، والقبول يكافئ من يقبله أكبر عدد. لذلك قد يفوز أشخاص مختلفون بالبطاقات نفسها دون أي خطأ في الفرز. اختيار النظام قرار عن القيم: أغلبية حاسمة، أم قبول واسع، أم بساطة؟",
    bodyEn: "No counting system is perfectly neutral: plurality asks who is first for the most voters, a runoff asks who wins a final head-to-head, ranked choice transfers eliminated ballots, Borda rewards the full ranking, and approval rewards whoever the most voters accept. Different winners from the same ballots need no counting error. Choosing a system is a values decision: a decisive majority, broad acceptability, or simplicity?",
  },
  {
    ar: "الإعادة والتصويت التفضيلي", en: "Runoffs and ranked choice",
    bodyAr: "جولة الإعادة تمنح الناخبين فرصة جديدة بين أعلى مرشحين، لكن المشاركة قد تنخفض أو تتغير والحملات قد تتبدل بين الجولتين. التصويت التفضيلي يحاكي جولات استبعاد متتابعة من بطاقة واحدة مرتّبة، فيوفر جولة ثانية لكنه يفترض أن ترتيب الناخب ثابت. في الحالتين، أصوات المرشحين المستبعدين لا تختفي بالضرورة؛ تنتقل إلى اختيار تالٍ أو تصبح بطاقات منهكة إن لم يرتب الناخب أحد المتبقين.",
    bodyEn: "A runoff gives voters a fresh choice between the top two, but turnout can fall or shift and campaigning can change between rounds. Ranked choice simulates successive eliminations from one ranked ballot, saving a second round but assuming the voter's ranking is fixed. Either way, eliminated candidates' votes need not vanish; they transfer to a next choice or become exhausted ballots if the voter ranked nobody still standing.",
  },
  {
    ar: "بوردا والقبول: قوة الاختيار الثاني", en: "Borda and approval: the power of second choices",
    bodyAr: "مرشح قد يكون الأول عند قلة والثاني عند الجميع تقريبًا، فيخسر بالأغلبية النسبية ويفوز بنقاط بوردا. والتصويت بالقبول يسمح للناخب بدعم كل من يراه مقبولًا دون ترتيبهم. هذه الأنظمة تكافئ التوافق وتقلل أثر تقسيم الأصوات، لكنها قد تختار مرشحًا حماس قاعدته الأولى أقل، وقد يتصرف الناخبون استراتيجيًا فيرتبون أو يقبلون أقل مما يشعرون به فعلًا.",
    bodyEn: "A candidate can be first for a few and second for almost everyone, losing under plurality yet winning on Borda points. Approval voting lets a voter back everyone they find acceptable without ranking them. These systems reward consensus and reduce vote-splitting, but they can elect someone with a smaller first-choice base, and voters may behave strategically, ranking or approving less than they truly feel.",
  },
  {
    ar: "الدوائر الفردية والتمثيل النسبي", en: "Single-member districts vs proportional representation",
    bodyAr: "في الدوائر الفردية لكل منطقة ممثل واحد واضح، لكن حزبًا منتشرًا بنسبة ٢٠٪ في كل مكان قد لا يفوز بأي مقعد، وحزبًا آخر قد يأخذ كل المقاعد بتقدم صغير متكرر. التمثيل النسبي يجعل المقاعد قريبة من نسب الأصوات، خاصة في الدوائر الكبيرة متعددة المقاعد، لكنه غالبًا يحتاج ائتلافات للحكم. طريقة دونت توزع المقاعد بأعلى خارج قسمة: الأصوات على ١ ثم ٢ ثم ٣. ومؤشر غالاغر يقيس بعد نسب المقاعد عن نسب الأصوات؛ كلما قل كان التمثيل أقرب للتناسب.",
    bodyEn: "Single-member districts give each area one clear representative, but a party spread at 20% everywhere may win no seat, while another can take every seat with a small repeated lead. Proportional representation brings seats close to vote shares, especially in large multi-member districts, but usually needs coalitions to govern. D'Hondt allocates seats by the highest quotients: votes divided by 1, then 2, then 3. The Gallagher index measures how far seat shares sit from vote shares; lower means closer to proportional.",
  },
  {
    ar: "رسم الحدود: الحشد والتفتيت", en: "Drawing boundaries: packing and cracking",
    bodyAr: "حتى مع تساوي سكان الدوائر، مكان الخطوط يغير النتيجة. الحشد يكدّس أنصار طرف في دوائر قليلة يفوز بها باكتساح فتضيع أصواته الفائضة، والتفتيت يوزعهم بحيث يخسرون بفوارق صغيرة في دوائر كثيرة. فجوة الكفاءة تقارن الأصوات الضائعة عند الطرفين. لكن شكل الخريطة وحده لا يثبت القصد؛ الجغرافيا وتركز السكان قد يصنعان آثارًا مشابهة. المعايير المحايدة: سكان متساوون، دوائر متصلة، احترام المجتمعات والحدود الإدارية، وقواعد معلنة قبل معرفة النتيجة.",
    bodyEn: "Even with equal district populations, where the lines fall changes the result. Packing concentrates one side's supporters into a few landslide districts so their surplus votes are wasted; cracking spreads them so they lose narrowly in many districts. The efficiency gap compares both sides' wasted votes. But a map's shape alone does not prove intent; geography and population concentration can create similar effects. Neutral criteria: equal population, contiguous districts, respect for communities and administrative boundaries, and rules announced before the result is known.",
  },
  {
    ar: "العتبة والائتلاف والمشاركة", en: "Thresholds, coalitions and turnout",
    bodyAr: "عتبة الحسم تمنع الأحزاب الصغيرة جدًا من دخول البرلمان: تقلل التفتت لكن أصواتها تصبح بلا تمثيل. وبعد الفرز النسبي نادرًا ما يحكم حزب وحده، فيبني ائتلافًا يجمع أغلبية المقاعد ويتقارب في السياسات. ولا تنسَ المشاركة: النتيجة تمثل من صوّتوا فعلًا، فإذا اختلفت نسب الحضور بين المناطق أو الأعمار تغير وزن الأصوات. سرية الاقتراع وعدّ شفاف وقواعد معلنة مسبقًا هي ما يجعل أي نظام جديرًا بالثقة.",
    bodyEn: "An electoral threshold keeps very small parties out of parliament: it reduces fragmentation, but their votes go unrepresented. After a proportional count a single party rarely governs alone, so it builds a coalition holding a seat majority with compatible policies. And remember turnout: the result represents those who actually voted, so differing turnout between regions or ages changes the weight of votes. A secret ballot, transparent counting and rules announced in advance are what make any system trustworthy.",
  },
];

function LearnCards({ lang, read, onRead }: {
  lang: Lang; read: number[]; onRead: (i: number) => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <StationShell icon={<BookOpen className="h-5 w-5" />}
      title={L(lang, "بطاقات التعلّم", "Learn Cards")}>
      <div className="mt-3 flex flex-col gap-2">
        {LEARN_CARDS.map((card, i) => {
          const isOpen = open === i;
          const isRead = read.includes(i);
          return (
            <div key={card.en} className="rounded-2xl border border-line bg-bg">
              <button type="button" aria-expanded={isOpen}
                onClick={() => { setOpen(isOpen ? null : i); if (!isOpen) onRead(i); }}
                className="flex min-h-12 w-full items-center gap-2 px-3.5 text-start font-display text-sm font-bold text-ink">
                <span className="flex-1">{L(lang, card.ar, card.en)}</span>
                {isRead && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
              </button>
              {isOpen && (
                <p className="pop-in px-3.5 pb-3.5 text-sm leading-relaxed text-dim">
                  {L(lang, card.bodyAr, card.bodyEn)}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Final quiz — answers computed from the model where possible.
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const add = (textAr: string, textEn: string, correct: QuizOption, wrong: QuizOption[]) => {
    const options = shuffle([correct, ...wrong]);
    qs.push({ textAr, textEn, options, answer: options.indexOf(correct) });
  };
  const spoilerPlurality = countElection(COUNTING_SCENARIOS.spoiler, "plurality");
  const spoilerRunoff = countElection(COUNTING_SCENARIOS.spoiler, "runoff");
  add(
    "في سيناريو تقسيم الأصوات، من يفوز بالأغلبية النسبية ومن يفوز بجولة الإعادة؟",
    "In the vote-splitting scenario, who wins under plurality and who wins the runoff?",
    {
      ar: `الأغلبية النسبية: ${CANDIDATE_INFO[spoilerPlurality.winner].ar} (${fmtNum("ar", spoilerPlurality.scores[spoilerPlurality.winner])} صوتًا)؛ الإعادة: ${CANDIDATE_INFO[spoilerRunoff.winner].ar} (${fmtNum("ar", spoilerRunoff.scores[spoilerRunoff.winner])} صوتًا)`,
      en: `Plurality: ${CANDIDATE_INFO[spoilerPlurality.winner].en} (${spoilerPlurality.scores[spoilerPlurality.winner]} votes); runoff: ${CANDIDATE_INFO[spoilerRunoff.winner].en} (${spoilerRunoff.scores[spoilerRunoff.winner]} votes)`,
    },
    [
      { ar: "ليلى في النظامين", en: "Layla under both systems" },
      { ar: "عمر في النظامين", en: "Omar under both systems" },
      { ar: "سارة في النظامين", en: "Sara under both systems" },
    ],
  );
  const polarizedBorda = countElection(COUNTING_SCENARIOS.polarized, "borda");
  add(
    "في سيناريو المعسكرين، لماذا يفوز كريم بنقاط بوردا رغم أن اختياراته الأولى قليلة؟",
    "In the two-camps scenario, why does Karim win on Borda points despite few first choices?",
    {
      ar: `لأنه اختيار ثانٍ عند أغلب الناخبين، فجمع ${fmtNum("ar", polarizedBorda.scores.karim)} نقطة من الترتيب الكامل`,
      en: `Because he is most voters' second choice, collecting ${polarizedBorda.scores.karim} points from the full rankings`,
    },
    [
      { ar: "لأنه صاحب أكبر عدد من الاختيارات الأولى", en: "Because he has the most first choices" },
      { ar: "لأن بطاقاته تضاعفت في التحويل", en: "Because his ballots were doubled in transfers" },
      { ar: "لأن بوردا يحسب القبول فقط", en: "Because Borda counts approvals only" },
    ],
  );
  add(
    "ماذا يستطيع الناخب أن يفعل في التصويت بالقبول ولا يستطيعه في الأغلبية النسبية؟",
    "What can a voter do under approval voting that they cannot do under plurality?",
    {
      ar: "قبول أكثر من مرشح في البطاقة نفسها دون ترتيبهم",
      en: "Approve more than one candidate on the same ballot without ranking them",
    },
    [
      { ar: "التصويت مرتين في يومين مختلفين", en: "Vote twice on two different days" },
      { ar: "إلغاء صوت ناخب آخر", en: "Cancel another voter's ballot" },
      { ar: "اختيار نتيجة جولة الإعادة مباشرة", en: "Choose the runoff result directly" },
    ],
  );
  const uniformFptp = districtOutcome("uniform", "fptp");
  add(
    "حزب يتقدم بنحو ٤٥٪ في كل دائرة من ١٢ دائرة فردية. كم مقعدًا يأخذ غالبًا؟",
    "A party leads with about 45% in each of 12 single-member districts. How many seats does it take?",
    {
      ar: `${fmtNum("ar", uniformFptp.seats.sun)} مقعدًا — كلها، رغم أنه بلا أغلبية أصوات`,
      en: `${uniformFptp.seats.sun} seats — all of them, despite having no vote majority`,
    },
    [
      { ar: "٥ مقاعد تقريبًا بنسبة أصواته", en: "About 5 seats, matching its vote share" },
      { ar: "لا مقاعد لأنه تحت ٥٠٪", en: "No seats because it is below 50%" },
      { ar: "مقعد واحد في أكبر دائرة", en: "One seat in the largest district" },
    ],
  );
  const manufacturedFptp = districtOutcome("manufactured", "fptp");
  add(
    "في سيناريو الأغلبية المصنوعة، حزب النهر فاز بالأصوات وطنيًا. كم مقعدًا أخذ الشمس بالدوائر الفردية؟",
    "In the manufactured-majority scenario, River won the national vote. How many seats did Sun take in single-member districts?",
    {
      ar: `${fmtNum("ar", manufacturedFptp.seats.sun)} من ${fmtNum("ar", manufacturedFptp.totalSeats)} مقعدًا`,
      en: `${manufacturedFptp.seats.sun} of ${manufacturedFptp.totalSeats} seats`,
    },
    [
      { ar: "٣ مقاعد فقط", en: "Only 3 seats" },
      { ar: "٦ مقاعد بالتساوي", en: "6 seats, exactly half" },
      { ar: "لا مقاعد", en: "No seats" },
    ],
  );
  add(
    "في طريقة دونت، حزب عنده ٦٠ ألف صوت وفاز بمقعدين. ما خارج قسمته للمقعد التالي؟",
    "Under D'Hondt, a party with 60,000 votes has won two seats. What is its quotient for the next seat?",
    {
      ar: "٦٠ ألفًا ÷ ٣ = ٢٠ ألفًا",
      en: "60,000 ÷ 3 = 20,000",
    },
    [
      { ar: "٦٠ ألفًا ÷ ٢ = ٣٠ ألفًا", en: "60,000 ÷ 2 = 30,000" },
      { ar: "٦٠ ألفًا كما هي", en: "60,000 unchanged" },
      { ar: "٦٠ ألفًا × ٣ = ١٨٠ ألفًا", en: "60,000 × 3 = 180,000" },
    ],
  );
  const columns = boundaryOutcome("columns");
  add(
    "على خريطة الحدود، النهر عنده ٥٤٪ من الأصوات. كم مقعدًا يأخذ الشمس في خطة الأعمدة؟",
    "On the boundary map, River holds 54% of the vote. How many seats does Sun take under the columns plan?",
    {
      ar: `${fmtNum("ar", columns.seats.sun)} من ٥ مقاعد، لأن ناخبي النهر محشودون في دائرة واحدة`,
      en: `${columns.seats.sun} of 5 seats, because River voters are packed into one district`,
    },
    [
      { ar: "لا مقاعد، لأن النهر صاحب الأغلبية", en: "No seats, because River holds the majority" },
      { ar: "مقعدان بالتساوي تقريبًا", en: "Two seats, roughly even" },
      { ar: "المقاعد الخمسة كلها", en: "All five seats" },
    ],
  );
  add(
    "ما الفرق بين الحشد والتفتيت في رسم الدوائر؟",
    "What is the difference between packing and cracking in district drawing?",
    {
      ar: "الحشد يكدّس أنصار طرف في دوائر قليلة يكتسحها، والتفتيت يوزعهم ليخسروا بفوارق صغيرة في دوائر كثيرة",
      en: "Packing concentrates one side's supporters into a few landslide districts; cracking spreads them to lose narrowly in many districts",
    },
    [
      { ar: "الحشد يزيد سكان الدائرة، والتفتيت ينقصهم", en: "Packing increases a district's population; cracking reduces it" },
      { ar: "الحشد في المدن والتفتيت في الريف فقط", en: "Packing happens only in cities and cracking only in the countryside" },
      { ar: "لا فرق؛ اسمان للشيء نفسه", en: "No difference; two names for the same thing" },
    ],
  );
  const threshold5 = thresholdOutcome(5);
  add(
    "بعتبة حسم ٥٪ في محطة الائتلاف، كم نسبة الأصوات لا تنتخب أحدًا؟",
    "With a 5% threshold in the coalition station, what share of votes elects nobody?",
    {
      ar: `${fmtPct("ar", threshold5.wastedVotePct)} — أصوات حزبي الفانوس والبوصلة`,
      en: `${threshold5.wastedVotePct}% — the Lantern and Compass parties' votes`,
    },
    [
      { ar: "صفر؛ كل الأصوات تتحول لمقاعد", en: "Zero; every vote becomes seats" },
      { ar: "٥٪ بالضبط دائمًا", en: "Exactly 5%, always" },
      { ar: "١٣٪ من الأصوات", en: "13% of the votes" },
    ],
  );
  add(
    "برلمان من ١٠٠ مقعد. ما أقل عدد مقاعد يحتاجه ائتلاف حاكم بأغلبية؟",
    "A parliament has 100 seats. What is the fewest seats a majority governing coalition needs?",
    { ar: "٥١ مقعدًا", en: "51 seats" },
    [
      { ar: "٥٠ مقعدًا", en: "50 seats" },
      { ar: "٤٠ مقعدًا إذا كان أكبر حزب", en: "40 seats if it is the largest party" },
      { ar: "٦٧ مقعدًا", en: "67 seats" },
    ],
  );
  add(
    "مؤشر غالاغر لخريطة ما يساوي ٢، ولأخرى ٢٥. أيهما أقرب لتناسب المقاعد مع الأصوات؟",
    "One map's Gallagher index is 2 and another's is 25. Which is closer to seats matching votes?",
    {
      ar: "صاحب المؤشر ٢؛ كلما قل المؤشر اقتربت المقاعد من نسب الأصوات",
      en: "The index of 2; the lower the index, the closer seats are to vote shares",
    },
    [
      { ar: "صاحب المؤشر ٢٥؛ الأعلى أدق", en: "The index of 25; higher is more exact" },
      { ar: "متساويان في التناسب", en: "They are equally proportional" },
      { ar: "المؤشر يقيس المشاركة لا التناسب", en: "The index measures turnout, not proportionality" },
    ],
  );
  return shuffle(qs).slice(0, 8);
}

function FinalQuiz({ lang, token, onScore }: {
  lang: Lang; token: string | null; onScore: (score: number) => void;
}) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [questions, setQuestions] = useState<QuizQ[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef(Date.now());
  const done = started && idx >= questions.length;
  const q = questions[idx];

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; total: number; durationSec: number }) =>
      await api.recordChallengeResult({
        token: token ?? "",
        kind: "voting",
        correct: args.correct,
        total: args.total,
        durationSec: args.durationSec,
        localDate: localToday(),
      }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const start = () => {
    setQuestions(makeQuiz());
    setIdx(0); setPicked(null); setScore(0); setAwarded(null);
    startedRef.current = Date.now();
    setStarted(true);
  };
  const pick = (i: number) => {
    if (picked !== null || !q) return;
    setPicked(i);
    const ok = i === q.answer;
    const nextScore = score + (ok ? 1 : 0);
    if (ok) setScore(nextScore);
    window.setTimeout(() => {
      const nextIdx = idx + 1;
      setPicked(null);
      setIdx(nextIdx);
      if (nextIdx >= questions.length) {
        onScore(nextScore);
        if (token) {
          const dur = Math.max(10, Math.round((Date.now() - startedRef.current) / 1000));
          recordM.mutate({ correct: nextScore, total: questions.length, durationSec: dur });
        }
      }
    }, 900);
  };

  return (
    <StationShell icon={<GraduationCap className="h-5 w-5" />}
      title={L(lang, "الاختبار الختامي", "Final Quiz")}>
      {started && !done && (
        <p className="mt-1 text-sm font-bold text-dim">
          {fmtNum(lang, idx + 1)}/{fmtNum(lang, questions.length)}
        </p>
      )}
      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang,
              "٨ أسئلة عن أنظمة العد والدوائر والحدود والعتبة والائتلاف — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on counting systems, districts, boundaries, thresholds and coalitions — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Vote className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}
      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">
            {L(lang, q.textAr, q.textEn)}
          </p>
          <div className="mt-3 grid gap-2">
            {q.options.map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button key={`${opt.en}-${i}`} type="button"
                  onClick={() => pick(i)} disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor: picked !== null && isAnswer ? "var(--good)"
                      : isPicked ? "var(--bad)" : "var(--border)",
                    background: picked !== null && isAnswer ? "var(--good-soft)"
                      : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  <span dir="auto" className="inline-block">{L(lang, opt.ar, opt.en)}</span>
                  {picked !== null && isAnswer && (
                    <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />
                  )}
                  {isPicked && !isAnswer && (
                    <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {done && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang,
              `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, questions.length)}`,
              `You scored ${score} of ${questions.length}`)}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(lang,
                      `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`,
                      `You earned ${awarded} points, added to your total.`)
                  : L(lang, "مفيش نقاط المرة دي — جرّب تاني.", "No points this time — try again.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(lang,
                  "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.",
                  "Sign in so correct answers turn into points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {L(lang, "اختبار جديد", "New quiz")}
          </button>
        </div>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Screen shell — stations + challenges + badge.
// ------------------------------------------------------------------
export function VotingElectionsScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<VotingStore>(() => loadStore());
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);
  const update = (fn: (s: VotingStore) => VotingStore) => {
    setStore((prev) => {
      const next = fn(prev);
      if (next !== prev) saveStore(next);
      return next;
    });
  };
  const doneCount = useMemo(
    () => CHALLENGES.filter((c) => c.done(store)).length, [store]);
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Vote className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة التصويت والانتخابات", "Voting & Elections Simulation")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col gap-4">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang,
              "مدينة خيالية ومرشحون وأحزاب خيالية، لكن الأسئلة حقيقية: عدّ البطاقات نفسها بخمس طرق، وقارن الدوائر الفردية بالتمثيل النسبي، وارسم حدود الدوائر على الخريطة نفسها، ثم ابنِ ائتلافًا بعد العتبة. ادخل المحاكاة واكسب شارة «حارس صندوق الاقتراع».",
              "A fictional city with fictional candidates and parties, but real questions: count the same ballots five ways, compare single-member districts with proportional representation, redraw district boundaries on the same map, then build a coalition after the threshold. Enter the simulation and earn the “Ballot Box Guardian” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">
              {fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}
            </span>
          </div>
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink"
              style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang,
                "شارة «حارس صندوق الاقتراع» — خلّصت التحديات الستة كلها!",
                "The “Ballot Box Guardian” badge — you finished all six challenges!")}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><Vote className="h-3.5 w-3.5" /> {L(lang, "أنظمة العد", "Counting systems")}</span>
            <span className="flex items-center gap-1"><Landmark className="h-3.5 w-3.5" /> {L(lang, "الدوائر والتمثيل", "Districts & representation")}</span>
            <span className="flex items-center gap-1"><MapIcon className="h-3.5 w-3.5" /> {L(lang, "رسم الحدود", "Boundary drawing")}</span>
            <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {L(lang, "العتبة والائتلاف", "Threshold & coalition")}</span>
            <span className="flex items-center gap-1"><Scale className="h-3.5 w-3.5" /> {L(lang, "التناسب والعدالة", "Proportionality & fairness")}</span>
          </p>
        </section>

        <CountingStation lang={lang}
          systemsViewed={store.systemsViewed}
          spoilerDone={spoilerDiscovered(store)}
          onView={(system, scenario) => update((s) => {
            const systemsViewed = s.systemsViewed.includes(system)
              ? s.systemsViewed : [...s.systemsViewed, system];
            const spoilerSystems = scenario === "spoiler" && !s.spoilerSystems.includes(system)
              ? [...s.spoilerSystems, system] : s.spoilerSystems;
            return systemsViewed === s.systemsViewed && spoilerSystems === s.spoilerSystems
              ? s : { ...s, systemsViewed, spoilerSystems };
          })} />
        <DistrictStation lang={lang} tasks={store.districtTasks}
          onTask={(id) => update((s) =>
            s.districtTasks.includes(id) ? s : { ...s, districtTasks: [...s.districtTasks, id] })} />
        <BoundaryStation lang={lang} plans={store.boundaryPlans}
          onPlan={(plan) => update((s) =>
            s.boundaryPlans.includes(plan) ? s : { ...s, boundaryPlans: [...s.boundaryPlans, plan] })} />
        <CoalitionStation lang={lang} done={store.coalitionDone}
          onDone={() => update((s) =>
            s.coalitionDone ? s : { ...s, coalitionDone: true })} />
        <LearnCards lang={lang} read={store.cardsRead}
          onRead={(i) => update((s) =>
            s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] })} />
        <FinalQuiz lang={lang} token={token}
          onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Trophy className="h-5 w-5 text-accent" />
            {L(lang, "التحديات", "Challenges")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {CHALLENGES.map((c) => {
              const done = c.done(store);
              return (
                <li key={c.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: done ? "var(--good-soft)" : "var(--surface-2)",
                      color: done ? "var(--good)" : "var(--dim)",
                    }}>
                    {done ? <Check className="h-4 w-4" /> : <Flag className="h-4 w-4" />}
                  </span>
                  <span className="flex-1 text-sm font-bold text-ink">{L(lang, c.ar, c.en)}</span>
                  <span className="shrink-0 font-display text-sm font-black text-dim" dir="ltr">
                    {fmtStr(lang, c.progress(store))}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(lang,
                "لا نظام انتخابي «أفضل» في كل شيء: كل قاعدة توازن بين أغلبية حاسمة وتمثيل متناسب وممثل محلي واضح وقبول واسع، والمجتمعات تختار أولوياتها.",
                "No electoral system is “best” at everything: every rule balances a decisive majority, proportional representation, a clear local representative and broad acceptability, and societies choose their priorities.")}
            </span>
          </p>
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(lang,
                "كل المرشحين والأحزاب والأرقام هنا خيالية تعليمية. نموذج الإعادة يفترض حضور الناخبين أنفسهم بترتيبهم نفسه، والدوائر متساوية السكان؛ الانتخابات الحقيقية تضيف المشاركة والحملات وقواعد قانونية مفصلة.",
                "All candidates, parties and numbers here are fictional and educational. The runoff model assumes the same voters with the same rankings, and districts have equal populations; real elections add turnout, campaigning and detailed legal rules.")}
            </span>
          </p>
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <BarChart3 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(lang,
                "عند قراءة أي نتيجة انتخابية اسأل: كم نسبة الأصوات؟ وكم نسبة المقاعد؟ وأين توزعت الأصوات جغرافيًا؟ وما قواعد العد والعتبة؟",
                "When reading any election result ask: what was the vote share, what was the seat share, where were votes distributed geographically, and what were the counting and threshold rules?")}
            </span>
          </p>
        </section>
      </div>
    </main>
  );
}
