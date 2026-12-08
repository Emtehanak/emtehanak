// خلية النحل والتلقيح — the bee colony & pollination simulation.
// (Batch queue #10 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Inside a honey-bee colony, hands-on, from the pure model in
// beeModel.ts: (1) the three castes — one queen, ~50,000 workers,
// ~500 drones — and how a worker's job changes with her age;
// (2) the waggle dance — angle against the vertical encodes the
// angle from the sun, waggle duration encodes distance, plus a
// decode-the-dance game; (3) pollination and crop yield — fruit
// set saturating with bee visits, per-crop dependence; (4) nectar
// to honey — evaporating ~80% water down to ~17.5%. Six learn
// cards, six challenges and an 8-question final quiz paying real
// account points through recordChallengeResult (kind "beecolony",
// 2 points per correct answer). Progress persists on the device;
// finishing all six challenges earns the «حارس الخلية» badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Check, ChevronLeft, ChevronRight, Crown, Flag,
  Flower2, GraduationCap, Hexagon, Lightbulb, Moon, Navigation,
  RotateCcw, Sun, Trophy, Users, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
  CASTES, CROPS, FLOWERS_PER_TRIP, FORAGERS_PER_HIVE, HONEY_WATER_PCT,
  NECTAR_LOAD_MG, QUEEN_EGGS_PER_DAY, WORKER_JOBS, danceType,
  distanceFromWaggle, foodBearing, fruitSetPct, honeyFromNectarKg,
  normAngle, tripsForHoneyKg, waggleDurationSec, waterEvaporatedKg,
  workerJobAt, type CasteId, type Crop,
} from "./beeModel";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = n.toLocaleString("en-US");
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
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface BeeStore {
  castesSeen: string[];
  foragerSeen: boolean;
  waggleZones: string[]; // round / near / far
  decodeBest: number;
  highSet: boolean;
  noBeeSeen: boolean;
  honeyRuns: number[]; // nectar buckets tried
  cardsRead: number[];
  quizBest: number;
}
const STORE_KEY = "emtehanak-beecolony-v1";
const EMPTY_STORE: BeeStore = {
  castesSeen: [], foragerSeen: false, waggleZones: [], decodeBest: 0,
  highSet: false, noBeeSeen: false, honeyRuns: [], cardsRead: [], quizBest: 0,
};
function loadStore(): BeeStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<BeeStore>;
    const strs = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    const nums = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
    return {
      castesSeen: strs(p.castesSeen),
      foragerSeen: p.foragerSeen === true,
      waggleZones: strs(p.waggleZones),
      decodeBest: num(p.decodeBest),
      highSet: p.highSet === true,
      noBeeSeen: p.noBeeSeen === true,
      honeyRuns: nums(p.honeyRuns),
      cardsRead: nums(p.cardsRead),
      quizBest: num(p.quizBest),
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}
function saveStore(s: BeeStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

interface ChallengeDef {
  id: string; ar: string; en: string;
  done: (s: BeeStore) => boolean;
  progress: (s: BeeStore) => string;
}
const casteGoal = (s: BeeStore) =>
  ["queen", "worker", "drone"].filter((x) => s.castesSeen.includes(x)).length +
  (s.foragerSeen ? 1 : 0);
const CHALLENGES: ChallengeDef[] = [
  {
    id: "castes",
    ar: "تعرّف على الطبقات الثلاث، وكبّر العاملة لحد ما تبقى جامعة رحيق",
    en: "Meet all three castes, and age a worker until she becomes a forager",
    done: (s) => casteGoal(s) >= 4,
    progress: (s) => `${casteGoal(s)}/4`,
  },
  {
    id: "waggle",
    ar: "جرّب رقصة الاهتزاز في ٣ مسافات: دائرية وقريبة وبعيدة",
    en: "Try the waggle dance at 3 distances: round, near and far",
    done: (s) => s.waggleZones.length >= 3,
    progress: (s) => `${Math.min(s.waggleZones.length, 3)}/3`,
  },
  {
    id: "decode",
    ar: "فكّ شفرة الرقصة صح ٣ مرات من ٤ على الأقل",
    en: "Decode the dance correctly at least 3 times out of 4",
    done: (s) => s.decodeBest >= 3,
    progress: (s) => `${Math.min(s.decodeBest, 4)}/4`,
  },
  {
    id: "pollination",
    ar: "وصّل عقد الثمار لـ٩٠٪ أو أكثر، وشاهد محصولًا بلا نحل، واصنع العسل من ٣ كميات رحيق",
    en: "Reach 90% fruit set or more, see a crop with no bees, and make honey from 3 nectar amounts",
    done: (s) =>
      s.highSet && s.noBeeSeen && s.honeyRuns.length >= 3,
    progress: (s) =>
      `${(s.highSet ? 1 : 0) + (s.noBeeSeen ? 1 : 0) + Math.min(s.honeyRuns.length, 3)}/5`,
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

function BeeGlyph({ size = 34, flip = false }: { size?: number; flip?: boolean }) {
  return (
    <svg width={size} height={size * 0.72} viewBox="0 0 60 44" aria-hidden="true"
      style={{ transform: flip ? "scaleX(-1)" : undefined }}>
      <ellipse cx="26" cy="12" rx="13" ry="7" fill="#cfe8f5" opacity="0.85" transform="rotate(-18 26 12)" />
      <ellipse cx="30" cy="26" rx="20" ry="13" fill="#f2b705" />
      <path d="M22 14 q3 12 0 24 M34 13 q3 13 0 26" stroke="#3a2c07" strokeWidth="5" fill="none" />
      <circle cx="50" cy="24" r="7" fill="#3a2c07" />
      <path d="M10 26 l-8 3 l8 3 z" fill="#3a2c07" />
    </svg>
  );
}

const CASTE_INFO: Record<CasteId, { ar: string; en: string; bodyAr: string; bodyEn: string }> = {
  queen: {
    ar: "الملكة", en: "Queen",
    bodyAr: "أم الخلية كلها: واحدة فقط، تضع حتى ٢٠٠٠ بيضة في اليوم في ذروة الموسم، وتعيش سنوات. تفرز فرمونًا يوحّد رائحة الخلية ويمنع العاملات من وضع البيض. هي لا «تحكم» — الخلية تقرر جماعيًا، لكن بلا ملكة لا جيل جديد.",
    bodyEn: "Mother of the whole colony: just one, laying up to 2,000 eggs a day at peak season and living for years. Her pheromone unifies the colony's scent and stops workers laying eggs. She does not “rule” — the colony decides together — but without her there is no next generation.",
  },
  worker: {
    ar: "العاملة", en: "Worker",
    bodyAr: "أنثى عقيمة تقريبًا، وعددها نحو ٥٠ ألفًا في خلية قوية صيفًا. تفعل كل شيء: تنظيف، إطعام اليرقات، بناء الشمع، الحراسة، ثم جمع الرحيق وحبوب اللقاح — وتعيش نحو ٦ أسابيع في الصيف لأنها تعمل حتى تنهك أجنحتها.",
    bodyEn: "A mostly sterile female, about 50,000 strong in a summer colony. She does everything: cleaning, feeding larvae, building wax, guarding, then collecting nectar and pollen — living about 6 weeks in summer because she works until her wings wear out.",
  },
  drone: {
    ar: "الذكر", en: "Drone",
    bodyAr: "ذكر الخلية، نحو ٥٠٠ في الموسم، عيناه ضخمتان ليلحق بالملكة في رحلة التزاوج. لا يجمع رحيقًا ولا يلسع. في الخريف تطرده العاملات من الخلية توفيرًا للعسل — لا مكان لمن لا يعمل في الشتاء.",
    bodyEn: "The colony's male, about 500 in season, with huge eyes to catch the queen on her mating flight. He collects no nectar and cannot sting. In autumn the workers evict the drones to save honey — no room for non-workers in winter.",
  },
};

const JOB_INFO: Record<string, { ar: string; en: string; bodyAr: string; bodyEn: string }> = {
  cleaner: { ar: "منظّفة", en: "Cleaner", bodyAr: "تنظّف العيون السداسية وتجهّزها لبيض جديد.", bodyEn: "Cleans the hexagonal cells and prepares them for new eggs." },
  nurse: { ar: "ممرّضة", en: "Nurse", bodyAr: "تطعم اليرقات بالغذاء الملكي وحبوب اللقاح من غدد في رأسها.", bodyEn: "Feeds larvae royal jelly and pollen from glands in her head." },
  builder: { ar: "بنّاءة", en: "Builder", bodyAr: "تفرز الشمع من بطنها وتبني الأقراص، وتستقبل الرحيق من الجامعات.", bodyEn: "Secretes wax from her abdomen, builds comb, and receives nectar from foragers." },
  guard: { ar: "حارسة", en: "Guard", bodyAr: "تقف عند المدخل وتشمّ كل داخلة: الغريبة تُطرد، واللصة تُقاتل.", bodyEn: "Stands at the entrance smelling every arrival: strangers are turned away, robbers fought." },
  forager: { ar: "جامعة رحيق", en: "Forager", bodyAr: "تطير كيلومترات لجمع الرحيق وحبوب اللقاح والماء، وترقص لتخبر أخواتها بالمكان.", bodyEn: "Flies kilometres collecting nectar, pollen and water, and dances to tell her sisters where." },
};

function ColonyStation({ lang, onCaste, onForager }: {
  lang: Lang; onCaste: (id: CasteId) => void; onForager: () => void;
}) {
  const [caste, setCaste] = useState<CasteId>("worker");
  const [age, setAge] = useState(8);
  const job = workerJobAt(age);
  const info = CASTE_INFO[caste];
  const casteData = CASTES.find((c) => c.id === caste) ?? CASTES[1];
  useEffect(() => { onCaste("worker"); }, [onCaste]);
  return (
    <StationShell icon={<Hexagon className="h-5 w-5" />}
      title={L(lang, "١ · طبقات الخلية وأعمال العاملة", "1 · Colony castes & a worker's jobs")}>
      <div className="mt-3 grid grid-cols-3 gap-2" role="group"
        aria-label={L(lang, "اختر الطبقة", "Choose a caste")}>
        {CASTES.map((c) => (
          <button key={c.id} type="button" aria-pressed={caste === c.id}
            onClick={() => { setCaste(c.id); onCaste(c.id); }}
            className="min-h-12 rounded-2xl border-2 px-2 py-2 font-display text-sm font-bold text-ink"
            style={{
              borderColor: caste === c.id ? "var(--accent)" : "var(--border)",
              background: caste === c.id ? "var(--accent-soft)" : "var(--bg)",
            }}>
            {c.id === "queen" && <Crown className="mx-auto mb-0.5 h-4 w-4" style={{ color: "var(--gold)" }} />}
            {L(lang, CASTE_INFO[c.id].ar, CASTE_INFO[c.id].en)}
            <span className="block text-xs font-bold text-dim">
              {fmtNum(lang, c.countTypical)}
            </span>
          </button>
        ))}
      </div>
      <div className="pop-in mt-3 flex items-start gap-3" key={caste}>
        <BeeGlyph size={caste === "queen" ? 52 : caste === "drone" ? 44 : 38} />
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-relaxed text-dim">{L(lang, info.bodyAr, info.bodyEn)}</p>
          <p className="mt-1.5 text-xs font-bold text-dim">
            {L(lang,
              `الطول نحو ${fmtNum(lang, casteData?.abdomenMm ?? 0)} مم · العمر ${caste === "queen" ? "سنوات" : `نحو ${fmtNum(lang, casteData?.lifespanDays ?? 0)} يومًا`}`,
              `About ${casteData?.abdomenMm} mm long · lives ${caste === "queen" ? "for years" : `about ${casteData?.lifespanDays} days`}`)}
          </p>
        </div>
      </div>
      <div className="mt-4 rounded-2xl border border-line bg-bg p-3.5">
        <p className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
          <Users className="h-4 w-4 text-accent" />
          {L(lang, "كبّر عاملة واحدة وشاهد عملها يتغير", "Age one worker and watch her job change")}
        </p>
        <label className="mt-2 block text-xs font-bold text-dim" htmlFor="bee-age">
          {L(lang, `عمرها: ${fmtNum(lang, age)} يومًا`, `Her age: ${age} days`)}
        </label>
        <input id="bee-age" type="range" min={1} max={42} step={1} value={age}
          aria-label={L(lang, "عمر العاملة بالأيام", "Worker age in days")}
          onChange={(e) => {
            const v = Number(e.target.value);
            setAge(v);
            if (workerJobAt(v).id === "forager") onForager();
          }}
          className="mt-1 w-full accent-[var(--accent)]" />
        <div className="mt-1 flex flex-wrap gap-1.5">
          {WORKER_JOBS.map((j) => (
            <span key={j.id} className="rounded-full px-2.5 py-1 text-xs font-bold"
              style={{
                background: job.id === j.id ? "var(--accent)" : "var(--surface-2)",
                color: job.id === j.id ? "#fff" : "var(--dim)",
              }}>
              {L(lang, JOB_INFO[j.id]?.ar ?? j.id, JOB_INFO[j.id]?.en ?? j.id)}
              {" "}{fmtStr(lang, `${j.fromDay}–${j.toDay}`)}
            </span>
          ))}
        </div>
        <p className="pop-in mt-2 text-sm leading-relaxed text-dim" key={job.id} role="status">
          <strong className="text-ink">{L(lang, JOB_INFO[job.id]?.ar ?? "", JOB_INFO[job.id]?.en ?? "")}: </strong>
          {L(lang, JOB_INFO[job.id]?.bodyAr ?? "", JOB_INFO[job.id]?.bodyEn ?? "")}
        </p>
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Waggle dance + decode game.
// ------------------------------------------------------------------
function WaggleStation({ lang, onZone, onDecode }: {
  lang: Lang; onZone: (z: string) => void; onDecode: (score: number) => void;
}) {
  const [angle, setAngle] = useState(40); // from sun direction, signed
  const [dist, setDist] = useState(800);
  const type = danceType(dist);
  const dur = waggleDurationSec(dist);
  const sunBearing = 90; // sun in the east for the diagram
  const bearing = foodBearing(sunBearing, angle);
  const rad = ((bearing - 90) * Math.PI) / 180;
  const r = 18 + Math.min(62, dist / 50);
  const fx = 100 + r * Math.cos(rad);
  const fy = 80 + r * Math.sin(rad);
  const zone = type === "round" ? "round" : dist < 1200 ? "near" : "far";
  useEffect(() => { onZone(zone); }, [zone, onZone]);

  // Decode game: 4 rounds.
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [puzzle, setPuzzle] = useState(() => makePuzzle());
  const finished = round >= 4;

  function makePuzzle() {
    const a = [-120, -80, -40, 0, 40, 80, 120][Math.floor(Math.random() * 7)] ?? 40;
    const d = [300, 600, 1000, 1500, 2200, 3000][Math.floor(Math.random() * 6)] ?? 1000;
    const opts = shuffle([
      { angle: a, dist: d },
      { angle: normAngle(a + 80), dist: d },
      { angle: a, dist: d >= 1500 ? 400 : 2500 },
    ]);
    return { angle: a, dist: d, opts, answer: opts.findIndex((o) => o.angle === a && o.dist === d) };
  }
  const pickOpt = (i: number) => {
    if (picked !== null || finished) return;
    setPicked(i);
    const ok = i === puzzle.answer;
    const next = score + (ok ? 1 : 0);
    if (ok) setScore(next);
    window.setTimeout(() => {
      setPicked(null);
      const nr = round + 1;
      setRound(nr);
      if (nr >= 4) onDecode(next);
      else setPuzzle(makePuzzle());
    }, 1000);
  };
  const restartDecode = () => {
    setRound(0); setScore(0); setPicked(null); setPuzzle(makePuzzle());
  };

  return (
    <StationShell icon={<Navigation className="h-5 w-5" />}
      title={L(lang, "٢ · رقصة الاهتزاز: خريطة مرسومة بالرقص", "2 · The waggle dance: a map drawn by dancing")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "على القرص العمودي ترقص الجامعة على شكل ٨: زاوية خط الاهتزاز عن العمودي تساوي زاوية الغذاء عن الشمس، ومدة الاهتزاز تخبر بالمسافة (نحو ثانية لكل كيلومتر). الغذاء القريب جدًا (أقل من ٥٠ مترًا) له رقصة دائرية بلا اتجاه.",
          "On the vertical comb the forager dances a figure-8: the waggle run's angle from vertical equals the food's angle from the sun, and the waggle duration tells the distance (about one second per kilometre). Very close food (under 50 m) gets a round dance with no direction.")}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <figure className="rounded-2xl border border-line bg-bg p-2">
          <svg viewBox="0 0 120 110" className="w-full" role="img"
            aria-label={L(lang, "الرقصة على القرص", "The dance on the comb")}>
            {Array.from({ length: 5 }).map((_, row) =>
              Array.from({ length: 6 }).map((__, col) => (
                <polygon key={`${row}-${col}`}
                  points="0,-9 8,-4.5 8,4.5 0,9 -8,4.5 -8,-4.5"
                  transform={`translate(${14 + col * 17 + (row % 2) * 8.5} ${16 + row * 17})`}
                  fill="var(--gold-soft)" stroke="var(--gold)" strokeWidth="0.8" opacity="0.7" />
              )),
            )}
            <line x1="60" y1="8" x2="60" y2="102" stroke="var(--dim)" strokeDasharray="3 3" />
            <g transform={`rotate(${type === "round" ? 0 : angle} 60 55)`}>
              <line x1="60" y1="82" x2="60" y2="30" stroke="var(--accent)" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M60 22 l-6 12 h12 z" fill="var(--accent)" />
            </g>
            <circle cx="60" cy="55" r="5" fill="#f2b705" stroke="#3a2c07" strokeWidth="1.5" />
          </svg>
          <figcaption className="text-center text-xs font-bold text-dim">
            {type === "round"
              ? L(lang, "رقصة دائرية — الغذاء قريب", "Round dance — food is near")
              : L(lang, `خط الاهتزاز مائل ${fmtNum(lang, Math.abs(angle))}° عن العمودي`,
                  `Waggle run tilted ${Math.abs(angle)}° from vertical`)}
          </figcaption>
        </figure>
        <figure className="rounded-2xl border border-line bg-bg p-2">
          <svg viewBox="0 0 200 160" className="w-full" role="img"
            aria-label={L(lang, "مكان الغذاء بالنسبة للشمس والخلية", "Food position relative to sun and hive")}>
            <circle cx="178" cy="80" r="11" fill="#f5c542" />
            <text x="178" y="66" textAnchor="middle" fontSize="10" fill="var(--dim)" fontWeight="bold">
              {L(lang, "الشمس", "Sun")}
            </text>
            <line x1="100" y1="80" x2="166" y2="80" stroke="#f5c542" strokeDasharray="4 3" strokeWidth="2" />
            <line x1="100" y1="80" x2={fx} y2={fy} stroke="var(--accent)" strokeWidth="2.5" />
            <g transform={`translate(${fx} ${fy})`}>
              {[0, 72, 144, 216, 288].map((a) => (
                <circle key={a} cx={7 * Math.cos((a * Math.PI) / 180)} cy={7 * Math.sin((a * Math.PI) / 180)}
                  r="5.5" fill="#e879a6" />
              ))}
              <circle r="4" fill="#f2b705" />
            </g>
            <polygon points="100,68 112,80 106,94 94,94 88,80" fill="var(--gold)" />
            <text x="100" y="108" textAnchor="middle" fontSize="10" fill="var(--dim)" fontWeight="bold">
              {L(lang, "الخلية", "Hive")}
            </text>
          </svg>
          <figcaption className="text-center text-xs font-bold text-dim">
            {L(lang,
              `الغذاء على ${fmtNum(lang, Math.abs(angle))}° ${angle >= 0 ? "يمين" : "يسار"} اتجاه الشمس، على بعد ${fmtNum(lang, dist)} متر`,
              `Food ${Math.abs(angle)}° ${angle >= 0 ? "right" : "left"} of the sun direction, ${dist} m away`)}
          </figcaption>
        </figure>
      </div>
      <label className="mt-3 block text-xs font-bold text-dim" htmlFor="waggle-angle">
        {L(lang, `زاوية الغذاء عن الشمس: ${fmtNum(lang, angle)}°`, `Food angle from the sun: ${angle}°`)}
      </label>
      <input id="waggle-angle" type="range" min={-150} max={150} step={10} value={angle}
        aria-label={L(lang, "زاوية الغذاء عن الشمس", "Food angle from the sun")}
        onChange={(e) => setAngle(Number(e.target.value))}
        className="mt-1 w-full accent-[var(--accent)]" />
      <label className="mt-2 block text-xs font-bold text-dim" htmlFor="waggle-dist">
        {L(lang, `المسافة: ${fmtNum(lang, dist)} متر · مدة الاهتزاز نحو ${fmtDec(lang, dur, 2)} ثانية`,
          `Distance: ${dist} m · waggle lasts about ${dur.toFixed(2)} s`)}
      </label>
      <input id="waggle-dist" type="range" min={20} max={3000} step={20} value={dist}
        aria-label={L(lang, "مسافة الغذاء بالمتر", "Food distance in metres")}
        onChange={(e) => setDist(Number(e.target.value))}
        className="mt-1 w-full accent-[var(--accent)]" />

      <div className="mt-4 rounded-2xl border border-line bg-bg p-3.5">
        <p className="font-display text-sm font-bold text-ink">
          {L(lang, "فكّ شفرة الرقصة", "Decode the dance")}
          {!finished && (
            <span className="ms-2 text-xs font-bold text-dim">
              {fmtNum(lang, round + 1)}/{fmtNum(lang, 4)}
            </span>
          )}
        </p>
        {!finished ? (
          <>
            <p className="mt-1.5 text-sm leading-relaxed text-dim" role="status">
              {L(lang,
                `رقصت الجامعة وخط اهتزازها مائل ${fmtNum(lang, Math.abs(puzzle.angle))}° ${puzzle.angle >= 0 ? "يمين" : "يسار"} العمودي، ودام الاهتزاز ${fmtDec(lang, waggleDurationSec(puzzle.dist), 2)} ثانية. أين الغذاء؟`,
                `The forager danced with her waggle run tilted ${Math.abs(puzzle.angle)}° ${puzzle.angle >= 0 ? "right" : "left"} of vertical, waggling for ${waggleDurationSec(puzzle.dist).toFixed(2)} s. Where is the food?`)}
            </p>
            <div className="mt-2 grid gap-2">
              {puzzle.opts.map((o, i) => (
                <button key={`${o.angle}-${o.dist}-${i}`} type="button"
                  onClick={() => pickOpt(i)} disabled={picked !== null}
                  className="min-h-11 rounded-2xl border-2 px-3.5 text-start font-display text-sm font-bold text-ink"
                  style={{
                    borderColor: picked !== null && i === puzzle.answer ? "var(--good)"
                      : picked === i ? "var(--bad)" : "var(--border)",
                    background: picked !== null && i === puzzle.answer ? "var(--good-soft)"
                      : picked === i ? "var(--bad-soft)" : "var(--surface)",
                  }}>
                  {L(lang,
                    `${fmtNum(lang, o.dist)} متر، ${fmtNum(lang, Math.abs(o.angle))}° ${o.angle >= 0 ? "يمين" : "يسار"} الشمس`,
                    `${o.dist} m away, ${Math.abs(o.angle)}° ${o.angle >= 0 ? "right" : "left"} of the sun`)}
                  {picked !== null && i === puzzle.answer && (
                    <Check className="ms-2 inline h-4 w-4" style={{ color: "var(--good)" }} />
                  )}
                  {picked === i && i !== puzzle.answer && (
                    <X className="ms-2 inline h-4 w-4" style={{ color: "var(--bad)" }} />
                  )}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="pop-in mt-2 text-center">
            <p className="font-display text-base font-bold text-ink" role="status">
              {L(lang, `فككت ${fmtNum(lang, score)} من ٤ رقصات`, `You decoded ${score} of 4 dances`)}
            </p>
            <button type="button" onClick={restartDecode}
              className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
              <RotateCcw className="h-4 w-4" /> {L(lang, "رقصات جديدة", "New dances")}
            </button>
          </div>
        )}
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Pollination & crop yield + honey.
// ------------------------------------------------------------------
const CROP_INFO: Record<string, { ar: string; en: string }> = {
  almond: { ar: "اللوز", en: "Almond" },
  apple: { ar: "التفاح", en: "Apple" },
  strawberry: { ar: "الفراولة", en: "Strawberry" },
  cucumber: { ar: "الخيار", en: "Cucumber" },
  wheat: { ar: "القمح", en: "Wheat" },
};

function PollinationStation({ lang, onHighSet, onNoBee }: {
  lang: Lang; onHighSet: () => void; onNoBee: () => void;
}) {
  const [cropId, setCropId] = useState("apple");
  const [visits, setVisits] = useState(3);
  const crop: Crop = CROPS.find((c) => c.id === cropId) ?? (CROPS[1] as Crop);
  const set = fruitSetPct(crop, visits);
  const noBee = fruitSetPct(crop, 0);
  const filled = Math.round((set / 100) * 20);
  useEffect(() => {
    if (set >= 90) onHighSet();
    if (visits === 0) onNoBee();
  }, [set, visits, onHighSet, onNoBee]);
  return (
    <StationShell icon={<Flower2 className="h-5 w-5" />}
      title={L(lang, "٣ · التلقيح والمحصول", "3 · Pollination & crop yield")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "وهي تجمع الرحيق تحمل النحلة حبوب اللقاح على جسمها المشعر من زهرة لزهرة، فتُخصَّب البويضات وتعقد الثمار. حرّك عدد زيارات النحل لكل زهرة وشاهد عقد الثمار — وجرّب صفر زيارات لترى المحصول بلا نحل.",
          "Collecting nectar, a bee carries pollen on her hairy body from flower to flower, so ovules are fertilised and fruit sets. Move the bee visits per flower and watch fruit set — then try zero visits to see the crop with no bees.")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="group"
        aria-label={L(lang, "اختر المحصول", "Choose a crop")}>
        {CROPS.map((c) => (
          <button key={c.id} type="button" aria-pressed={cropId === c.id}
            onClick={() => setCropId(c.id)}
            className="min-h-11 rounded-full border-2 px-3.5 font-display text-sm font-bold text-ink"
            style={{
              borderColor: cropId === c.id ? "var(--accent)" : "var(--border)",
              background: cropId === c.id ? "var(--accent-soft)" : "var(--bg)",
            }}>
            {L(lang, CROP_INFO[c.id]?.ar ?? c.id, CROP_INFO[c.id]?.en ?? c.id)}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" aria-hidden="true">
        {Array.from({ length: 20 }).map((_, i) => (
          <Flower2 key={i} className="h-6 w-6"
            style={{ color: i < filled ? "#e879a6" : "var(--border)" }} />
        ))}
      </div>
      <label className="mt-3 block text-xs font-bold text-dim" htmlFor="bee-visits">
        {L(lang, `زيارات النحل لكل زهرة: ${fmtNum(lang, visits)}`, `Bee visits per flower: ${visits}`)}
      </label>
      <input id="bee-visits" type="range" min={0} max={15} step={1} value={visits}
        aria-label={L(lang, "زيارات النحل لكل زهرة", "Bee visits per flower")}
        onChange={(e) => setVisits(Number(e.target.value))}
        className="mt-1 w-full accent-[var(--accent)]" />
      <div className="mt-2 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg p-3">
          <p className="font-display text-xl font-black text-ink">{fmtPct(lang, set)}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "عقد الثمار الآن", "Fruit set now")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg p-3">
          <p className="font-display text-xl font-black" style={{ color: "var(--bad)" }}>
            {fmtPct(lang, noBee)}
          </p>
          <p className="text-xs font-bold text-dim">{L(lang, "بلا نحل إطلاقًا", "With no bees at all")}</p>
        </div>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-dim" role="status">
        {crop.id === "wheat"
          ? L(lang,
              "القمح يلقّح نفسه بالرياح، فلا يكاد يحتاج النحل — لهذا ينجو وحده.",
              "Wheat pollinates itself by wind, so it barely needs bees — that is why it survives alone.")
          : visits === 0
            ? L(lang,
                `بلا نحل ينهار محصول ${CROP_INFO[crop.id]?.ar} إلى ${fmtPct(lang, noBee)} فقط — أزهار كثيرة لا تُخصَّب أبدًا.`,
                `With no bees the ${CROP_INFO[crop.id]?.en} crop collapses to just ${noBee.toFixed(0)}% — many flowers are never fertilised.`)
            : L(lang,
                `كل زيارة إضافية ترفع العقد، لكن بفائدة متناقصة: بعد نحو ${fmtNum(lang, crop.visitsForFull)} زيارات يقترب المحصول من كماله. خلية قوية ترسل نحو ${fmtNum(lang, FORAGERS_PER_HIVE)} جامعة، تزور الواحدة ${fmtNum(lang, FLOWERS_PER_TRIP)} زهرة في الرحلة.`,
                `Each extra visit lifts the set, with diminishing returns: after about ${crop.visitsForFull} visits the crop nears its maximum. A strong hive sends out about ${FORAGERS_PER_HIVE.toLocaleString()} foragers, each visiting ${FLOWERS_PER_TRIP} flowers a trip.`)}
      </p>
    </StationShell>
  );
}

function HoneyStation({ lang, onRun }: {
  lang: Lang; onRun: (bucket: number) => void;
}) {
  const [nectar, setNectar] = useState(100);
  const [water, setWater] = useState(80);
  const honey = honeyFromNectarKg(nectar, water);
  const evap = waterEvaporatedKg(nectar, water);
  const bucket = nectar <= 30 ? 0 : nectar <= 80 ? 1 : 2;
  useEffect(() => { onRun(bucket); }, [bucket, onRun]);
  return (
    <StationShell icon={<Hexagon className="h-5 w-5" />}
      title={L(lang, "٤ · من الرحيق إلى العسل", "4 · From nectar to honey")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "الرحيق ماءٌ بسكر: نحو ٨٠٪ ماء. تضيف النحلة إنزيم الإنفرتيز الذي يكسر السكروز، ثم ترفرف بأجنحتها فوق الأقراص فتتبخر المياه حتى ١٧٫٥٪ فقط، وتختم العين بالشمع. العسل الناضج لا يفسد تقريبًا — وُجد صالحًا في مقابر الفراعنة.",
          "Nectar is sugary water: about 80% water. The bee adds invertase enzyme that splits sucrose, then fans her wings over the comb until the water falls to just 17.5%, and seals the cell with wax. Ripe honey almost never spoils — edible honey was found in pharaohs' tombs.")}
      </p>
      <label className="mt-3 block text-xs font-bold text-dim" htmlFor="nectar-kg">
        {L(lang, `الرحيق المجموع: ${fmtNum(lang, nectar)} كجم`, `Nectar collected: ${nectar} kg`)}
      </label>
      <input id="nectar-kg" type="range" min={10} max={200} step={10} value={nectar}
        aria-label={L(lang, "كمية الرحيق بالكيلوجرام", "Nectar amount in kilograms")}
        onChange={(e) => setNectar(Number(e.target.value))}
        className="mt-1 w-full accent-[var(--accent)]" />
      <label className="mt-2 block text-xs font-bold text-dim" htmlFor="nectar-water">
        {L(lang, `ماء الرحيق: ${fmtPct(lang, water)}`, `Nectar water: ${water}%`)}
      </label>
      <input id="nectar-water" type="range" min={60} max={85} step={5} value={water}
        aria-label={L(lang, "نسبة ماء الرحيق", "Nectar water percentage")}
        onChange={(e) => setWater(Number(e.target.value))}
        className="mt-1 w-full accent-[var(--accent)]" />
      <div className="mt-3" aria-hidden="true">
        <div className="flex h-7 overflow-hidden rounded-full border border-line">
          <div className="flex items-center justify-center text-xs font-black text-white transition-all duration-500"
            style={{ width: `${(honey / nectar) * 100}%`, background: "var(--gold)", minWidth: honey > 0 ? 44 : 0 }}>
            {fmtDec(lang, honey)} {L(lang, "كجم عسل", "kg honey")}
          </div>
          <div className="flex flex-1 items-center justify-center text-xs font-bold text-dim transition-all duration-500"
            style={{ background: "#cfe8f5" }}>
            {fmtDec(lang, evap)} {L(lang, "كجم ماء تبخّر", "kg water evaporated")}
          </div>
        </div>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-dim" role="status">
        {L(lang,
          `من ${fmtNum(lang, nectar)} كجم رحيق يتبقى ${fmtDec(lang, honey)} كجم عسل فقط. وكل كيلوجرام عسل يحتاج نحو ${fmtNum(lang, tripsForHoneyKg(1))} رحلة جامعة تحمل الواحدة ${fmtNum(lang, NECTAR_LOAD_MG)} ملجم رحيق — والعاملة الواحدة تصنع في عمرها كله نحو ١/١٢ ملعقة صغيرة.`,
          `From ${nectar} kg of nectar only ${honey.toFixed(1)} kg of honey remains. Each kilogram of honey needs about ${tripsForHoneyKg(1).toLocaleString()} forager trips carrying ${NECTAR_LOAD_MG} mg of nectar each — and one worker makes about 1/12 of a teaspoon in her whole life.`)}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS = [
  {
    ar: "لماذا تلسع العاملة وتموت؟", en: "Why does a worker sting and die?",
    bodyAr: "إبرة العاملة مسنّنة كالصنارة: تنغرس في جلد الثدييات وتنفصل مع كيس السم، فتموت النحلة لكن السم يستمر يضخ ويطلق فرمون إنذار يستدعي أخواتها. تضحية واحدة تحمي ٥٠ ألفًا. الملكة إبرتها ملساء وتستطيع اللسع مرارًا، والذكر لا إبرة له أصلًا.",
    bodyEn: "A worker's sting is barbed like a fishhook: it lodges in mammal skin and tears away with the venom sac, so the bee dies but venom keeps pumping and an alarm pheromone summons her sisters. One sacrifice protects 50,000. The queen's sting is smooth and reusable; the drone has none.",
  },
  {
    ar: "الغذاء الملكي يصنع ملكة", en: "Royal jelly makes a queen",
    bodyAr: "كل اليرقات تبدأ متشابهة. التي تُغذّى بالغذاء الملكي طوال فترة اليرقة تصبح ملكة خصبة تعيش سنوات، والتي يتحول غذاؤها للعسل وحبوب اللقاح تصبح عاملة تعيش أسابيع. نفس الجينات — والغذاء وحده يقرر المصير.",
    bodyEn: "All larvae start alike. One fed royal jelly throughout larval life becomes a fertile queen living years; one switched to honey and pollen becomes a worker living weeks. Same genes — food alone decides the fate.",
  },
  {
    ar: "كيف ترى النحلة الزهور؟", en: "How does a bee see flowers?",
    bodyAr: "ترى النحلة فوق البنفسجي الذي لا نراه: كثير من الزهور عليها «مهابط» فوق بنفسجية ترشدها للرحيق. ولا ترى الأحمر جيدًا — يبدو لها أسود تقريبًا — لهذا زهور النحل غالبًا زرقاء وبنفسجية وصفراء، وزهور الطيور حمراء.",
    bodyEn: "Bees see ultraviolet, which we cannot: many flowers carry UV “landing strips” guiding them to nectar. They barely see red — it looks almost black — so bee flowers are usually blue, violet and yellow, while bird flowers are red.",
  },
  {
    ar: "ثبات الزهرة: وفاءٌ يفيد المحصول", en: "Flower constancy: loyalty that feeds crops",
    bodyAr: "في الرحلة الواحدة تزور الجامعة نوع زهرة واحدًا فقط غالبًا، فلا يضيع لقاح التفاح على زهرة برسيم. هذا «الثبات» هو ما يجعل النحل ملقّحًا أكفأ بكثير من حشرات عشوائية، وسبب استئجار المزارعين خلايا وقت الإزهار.",
    bodyEn: "On one trip a forager usually visits a single flower species, so apple pollen is not wasted on clover. This “constancy” makes bees far better pollinators than random insects, and why farmers rent hives at blossom time.",
  },
  {
    ar: "الخلية مكيفة هواء حية", en: "The hive is living air-conditioning",
    bodyAr: "تحافظ العاملات على حضنة الخلية عند نحو ٣٥°م صيفًا وشتاءً: يرفرفن للتبريد ويجلبن الماء للتبخير في الحر، ويتكدسن كرةً مرتجفة بعضلات أجنحتهن للتدفئة في البرد. انحراف بسيط في الحرارة يغيّر حتى ذكاء النحل الناشئ.",
    bodyEn: "Workers hold the brood nest near 35°C summer and winter: fanning and fetching water to evaporate in heat, clustering in a shivering ball using flight muscles in cold. Even a small temperature drift changes the emerging bees' learning ability.",
  },
  {
    ar: "ماذا لو اختفى النحل؟", en: "What if bees vanished?",
    bodyAr: "نحو ثلث غذاء الإنسان يعتمد على ملقّحات حشرية: فواكه ومكسرات وخضروات وبن وكاكاو. بلا نحل تنهار محاصيل كاللوز والتفاح، وترتفع الأسعار، وتفقد النظم البرية نباتاتها. المبيدات وقت الإزهار وفقدان الزهور البرية أخطر أعدائه — وزراعة زهور متنوعة أبسط عون.",
    bodyEn: "About a third of human food depends on insect pollinators: fruit, nuts, vegetables, coffee and cocoa. Without bees, crops like almond and apple collapse, prices rise, and wild ecosystems lose their plants. Pesticides at blossom time and loss of wild flowers are their worst enemies — planting varied flowers is the simplest help.",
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
// Final quiz — computed from the model where possible.
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const add = (textAr: string, textEn: string, correct: QuizOption, wrong: QuizOption[]) => {
    const options = shuffle([correct, ...wrong]);
    qs.push({ textAr, textEn, options, answer: options.indexOf(correct) });
  };
  // Computed: waggle duration → distance.
  const durQ = 1.5;
  add(
    `دام اهتزاز جامعة ${fmtDec("ar", durQ)} ثانية في رقصتها. بعد الغذاء يقارب؟`,
    `A forager's waggle lasted ${durQ} seconds. The food is about how far?`,
    { ar: `${fmtNum("ar", distanceFromWaggle(durQ))} متر`, en: `${distanceFromWaggle(durQ)} m` },
    [
      { ar: "١٥٠ مترًا", en: "150 m" },
      { ar: "١٥ كيلومترًا", en: "15 km" },
      { ar: "٥٠ مترًا", en: "50 m" },
    ],
  );
  // Computed: honey from nectar.
  const honeyQ = honeyFromNectarKg(100);
  add(
    "جمعت خلية ١٠٠ كجم رحيق فيه ٨٠٪ ماء. العسل الناتج يقارب؟",
    "A hive collected 100 kg of nectar at 80% water. The honey made is about?",
    { ar: `${fmtDec("ar", honeyQ)} كجم`, en: `${honeyQ.toFixed(1)} kg` },
    [
      { ar: "٨٠ كجم", en: "80 kg" },
      { ar: "٥٠ كجم", en: "50 kg" },
      { ar: "١٠٠ كجم كما هو", en: "100 kg, unchanged" },
    ],
  );
  // Computed: almond fruit set with no bees.
  const almond = CROPS.find((c) => c.id === "almond") ?? (CROPS[0] as Crop);
  add(
    "في محاكاة التلقيح، عقد ثمار اللوز بلا نحل إطلاقًا يقارب؟",
    "In the pollination simulation, almond fruit set with no bees at all is about?",
    { ar: fmtPct("ar", fruitSetPct(almond, 0)), en: `${fruitSetPct(almond, 0).toFixed(0)}%` },
    [
      { ar: "٥٠٪", en: "50%" },
      { ar: "٩٥٪", en: "95%" },
      { ar: "٧٠٪", en: "70%" },
    ],
  );
  add(
    "زاوية خط الاهتزاز عن العمودي على القرص تخبر أخواتها بـ؟",
    "The waggle run's angle from vertical on the comb tells her sisters…?",
    {
      ar: "زاوية الغذاء بالنسبة لاتجاه الشمس",
      en: "The food's angle relative to the sun's direction",
    },
    [
      { ar: "حجم الزهرة", en: "The flower's size" },
      { ar: "عدد العاملات المطلوب", en: "How many workers are needed" },
      { ar: "حلاوة الرحيق", en: "The nectar's sweetness" },
    ],
  );
  add(
    "عاملة عمرها ٣٠ يومًا في الصيف. عملها الأرجح؟",
    "A worker is 30 days old in summer. Her most likely job?",
    { ar: "جامعة رحيق خارج الخلية", en: "Foraging outside the hive" },
    [
      { ar: "منظّفة عيون", en: "Cleaning cells" },
      { ar: "ممرّضة يرقات", en: "Nursing larvae" },
      { ar: "وضع البيض", en: "Laying eggs" },
    ],
  );
  add(
    "ما الذي يجعل يرقةً ملكةً وأختها عاملة؟",
    "What makes one larva a queen and her sister a worker?",
    {
      ar: "الغذاء الملكي طوال فترة اليرقة",
      en: "Royal jelly throughout larval life",
    },
    [
      { ar: "جينات مختلفة تمامًا", en: "Completely different genes" },
      { ar: "حجم البيضة", en: "The egg's size" },
      { ar: "حرارة الخلية وحدها", en: "Hive temperature alone" },
    ],
  );
  add(
    `كم بيضة تستطيع الملكة وضعها في اليوم في ذروة الموسم؟`,
    "How many eggs can the queen lay per day at peak season?",
    { ar: `حتى ${fmtNum("ar", QUEEN_EGGS_PER_DAY)} بيضة`, en: `Up to ${QUEEN_EGGS_PER_DAY.toLocaleString()} eggs` },
    [
      { ar: "نحو ٢٠ بيضة", en: "About 20 eggs" },
      { ar: "نحو ٢٠٠ بيضة", en: "About 200 eggs" },
      { ar: "بيضة واحدة كبيرة", en: "One large egg" },
    ],
  );
  add(
    "لماذا يفيد «ثبات الزهرة» المحصول؟",
    "Why does flower constancy help the crop?",
    {
      ar: "تنقل النحلة لقاح النوع نفسه لزهرة من نوعه فلا يضيع",
      en: "The bee carries a species' pollen to its own kind, so none is wasted",
    },
    [
      { ar: "تجعل الزهور أكبر", en: "It makes flowers bigger" },
      { ar: "تطرد الآفات", en: "It repels pests" },
      { ar: "تزيد ماء الرحيق", en: "It adds water to nectar" },
    ],
  );
  add(
    "غذاء على بعد ٣٠ مترًا من الخلية. أي رقصة تؤديها الجامعة؟",
    "Food is 30 m from the hive. Which dance does the forager perform?",
    { ar: "الرقصة الدائرية بلا اتجاه", en: "The round dance, with no direction" },
    [
      { ar: "رقصة اهتزاز طويلة", en: "A long waggle dance" },
      { ar: "لا ترقص أبدًا", en: "She never dances" },
      { ar: "رقصة على شكل مثلث", en: "A triangle dance" },
    ],
  );
  add(
    "ماء العسل الناضج نحو؟",
    "Ripe honey's water content is about?",
    { ar: fmtPct("ar", HONEY_WATER_PCT, 1), en: `${HONEY_WATER_PCT}%` },
    [
      { ar: "٨٠٪ كالرحيق", en: "80%, like nectar" },
      { ar: "٥٠٪", en: "50%" },
      { ar: "صفر٪ تمامًا", en: "Exactly 0%" },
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
        kind: "beecolony",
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
              "٨ أسئلة عن طبقات الخلية ورقصة الاهتزاز والتلقيح والعسل — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on colony castes, the waggle dance, pollination and honey — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Hexagon className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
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
export function BeeColonyScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<BeeStore>(() => loadStore());
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);
  const update = (fn: (s: BeeStore) => BeeStore) => {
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
          <Hexagon className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "خلية النحل والتلقيح", "Bee Colony & Pollination")}</span>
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
              "مدينة من ٥٠ ألف أنثى بلا رئيس: ملكة تبيض، وعاملات يبدّلن أعمالهن مع العمر، وجامعات يرسمن خريطة الغذاء برقصة اهتزاز، ويلقّحن المحاصيل وهن يجمعن الرحيق، ويحوّلن ماءه عسلًا لا يفسد. ادخل الخلية واكسب شارة «حارس الخلية».",
              "A city of 50,000 females with no boss: a queen laying eggs, workers changing jobs as they age, foragers drawing a food map with a waggle dance, pollinating crops as they gather nectar, and turning its water into honey that never spoils. Enter the hive and earn the “Hive Guardian” badge.")}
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
                "شارة «حارس الخلية» — خلّصت التحديات الستة كلها!",
                "The “Hive Guardian” badge — you finished all six challenges!")}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><Crown className="h-3.5 w-3.5" /> {L(lang, "الملكة والعاملات", "Queen & workers")}</span>
            <span className="flex items-center gap-1"><Navigation className="h-3.5 w-3.5" /> {L(lang, "رقصة الاهتزاز", "Waggle dance")}</span>
            <span className="flex items-center gap-1"><Flower2 className="h-3.5 w-3.5" /> {L(lang, "التلقيح والمحصول", "Pollination & yield")}</span>
            <span className="flex items-center gap-1"><Hexagon className="h-3.5 w-3.5" /> {L(lang, "الرحيق والعسل", "Nectar & honey")}</span>
          </p>
        </section>

        <ColonyStation lang={lang}
          onCaste={(id) => update((s) =>
            s.castesSeen.includes(id) ? s : { ...s, castesSeen: [...s.castesSeen, id] })}
          onForager={() => update((s) => (s.foragerSeen ? s : { ...s, foragerSeen: true }))} />
        <WaggleStation lang={lang}
          onZone={(z) => update((s) =>
            s.waggleZones.includes(z) ? s : { ...s, waggleZones: [...s.waggleZones, z] })}
          onDecode={(sc) => update((s) => ({ ...s, decodeBest: Math.max(s.decodeBest, sc) }))} />
        <PollinationStation lang={lang}
          onHighSet={() => update((s) => (s.highSet ? s : { ...s, highSet: true }))}
          onNoBee={() => update((s) => (s.noBeeSeen ? s : { ...s, noBeeSeen: true }))} />
        <HoneyStation lang={lang}
          onRun={(b) => update((s) =>
            s.honeyRuns.includes(b) ? s : { ...s, honeyRuns: [...s.honeyRuns, b] })} />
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
                "لإنتاج كيلوجرام عسل واحد تطير الجامعات مجتمعة نحو ٩٠ ألف كيلومتر — أكثر من لفتين حول الأرض — وتزور ملايين الزهور.",
                "To make one kilogram of honey, foragers together fly about 90,000 km — more than twice around the Earth — visiting millions of flowers.")}
            </span>
          </p>
        </section>
      </div>
    </main>
  );
}
