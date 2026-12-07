// محاكاة المد والجزر — the tides simulation.
// (Feature #10 of the newly chosen features, 2026-12-07.)
//
// Two stations on the real tidal model. (1) The alignment bench:
// drag the Moon around its orbit with the Sun fixed — the ocean
// bulge ellipse follows the combined lunar + solar tidal
// potential (the Sun's tide is 46% of the Moon's), so at new and
// full moon the two pulls line up and the range swells (spring
// tide, amplitude 1.46), while at the quarters they fight and
// the range shrinks (neap tide, amplitude 0.54) — the classic
// ~2.7x spring-to-neap ratio, computed live from
// R = sqrt(1 + 0.46^2 + 2*0.46*cos(2*elongation)).
// (2) The water-level day: pick a real coast (Alexandria ~0.4 m,
// Hurghada ~0.8 m, Bay of Fundy ~16 m spring range), scrub or
// play through the 24 h 50 min lunar day, and watch the level
// ride the 12 h 25 min semidiurnal cycle — two highs and two
// lows — scaled by the alignment you set in station 1, with a
// boat floating on the drawn shore and the level curve charted.
//
// Six learn cards (the two bulges, spring & neap, the 12 h 25 min
// cycle, the Sun's 46%, why the Mediterranean is calm and Fundy
// is extreme, tides & life/energy), six challenges and an
// 8-question generated final quiz whose numbers are computed
// from the same model. The quiz pays real account points
// server-side through recordChallengeResult (kind "tides",
// 2 points per correct answer). Progress persists on the device;
// finishing all six challenges earns the «خبير المد والجزر»
// (Tides Expert) badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Check, ChevronLeft, ChevronRight, Clock, Flag,
  GraduationCap, Lightbulb, Moon, Pause, Play, RotateCcw, Sun,
  Trophy, Waves, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = n.toLocaleString("en-US");
  return lang === "ar" ? arDigits(s).replace(/,/g, "٬") : s;
};
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);
const fmtDec = (lang: Lang, n: number, digits = 1) => {
  const s = n.toFixed(digits);
  return lang === "ar" ? arDigits(s).replace(".", "٫") : s;
};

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
// The tidal model — lunar amplitude 1, solar amplitude 0.46.
// ------------------------------------------------------------------
const SOLAR = 0.46;
const SPRING_AMP = 1 + SOLAR; // 1.46 at new / full moon
const NEAP_AMP = 1 - SOLAR; // 0.54 at the quarters
const LUNAR_DAY_H = 24 + 50 / 60; // 24 h 50 min
const TIDE_PERIOD_H = LUNAR_DAY_H / 2; // 12 h 25 min between highs
const FIRST_HIGH_H = TIDE_PERIOD_H / 2; // first high at ~6:12

/** Combined tidal amplitude for a Moon–Sun elongation in degrees. */
function tidalAmplitude(elongDeg: number): number {
  const c = Math.cos((2 * elongDeg * Math.PI) / 180);
  return Math.sqrt(1 + SOLAR * SOLAR + 2 * SOLAR * c);
}

/** Direction of the combined bulge axis, degrees from the Sun line. */
function bulgeAxisDeg(elongDeg: number): number {
  const r = (2 * elongDeg * Math.PI) / 180;
  return (0.5 * Math.atan2(Math.sin(r), SOLAR + Math.cos(r)) * 180) / Math.PI;
}

type TideKind = "spring" | "neap" | "between";
function tideKind(elongDeg: number): TideKind {
  const amp = tidalAmplitude(elongDeg);
  if (amp >= SPRING_AMP - 0.12) return "spring";
  if (amp <= NEAP_AMP + 0.12) return "neap";
  return "between";
}

function phaseName(lang: Lang, elongDeg: number): string {
  const a = ((elongDeg % 360) + 360) % 360;
  if (a < 22.5 || a >= 337.5) return L(lang, "محاق (قمر جديد)", "New moon");
  if (a < 67.5) return L(lang, "هلال متزايد", "Waxing crescent");
  if (a < 112.5) return L(lang, "تربيع أول", "First quarter");
  if (a < 157.5) return L(lang, "أحدب متزايد", "Waxing gibbous");
  if (a < 202.5) return L(lang, "بدر (قمر مكتمل)", "Full moon");
  if (a < 247.5) return L(lang, "أحدب متناقص", "Waning gibbous");
  if (a < 292.5) return L(lang, "تربيع أخير", "Last quarter");
  return L(lang, "هلال متناقص", "Waning crescent");
}

function fmtClock(lang: Lang, hours: number): string {
  const totalMin = Math.round(hours * 60);
  const wrapped = ((totalMin % 1440) + 1440) % 1440;
  const h24 = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const suffix = lang === "ar" ? (h24 < 12 ? "صباحًا" : "مساءً") : h24 < 12 ? "AM" : "PM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${fmtStr(lang, `${h12}:${String(m).padStart(2, "0")}`)} ${suffix}`;
}

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface TidesStore {
  sawSpring: boolean;
  sawNeap: boolean;
  sawHigh: boolean;
  sawLow: boolean;
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-tides-v1";
const EMPTY_STORE: TidesStore = {
  sawSpring: false, sawNeap: false, sawHigh: false, sawLow: false,
  cardsRead: [], quizBest: 0,
};

function loadStore(): TidesStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<TidesStore>;
    return {
      sawSpring: p.sawSpring === true,
      sawNeap: p.sawNeap === true,
      sawHigh: p.sawHigh === true,
      sawLow: p.sawLow === true,
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof p.quizBest === "number" ? p.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: TidesStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: TidesStore) => boolean; progress: (s: TidesStore) => string }

const CHALLENGES: ChallengeDef[] = [
  {
    id: "spring", ar: "اعمل مد ربيعي: حط القمر محاق أو بدر على خط الشمس", en: "Make a spring tide: put the Moon new or full, on the Sun line",
    done: (s) => s.sawSpring, progress: (s) => `${s.sawSpring ? 1 : 0}/1`,
  },
  {
    id: "neap", ar: "اعمل مد محاقي: حط القمر تربيع أول أو أخير", en: "Make a neap tide: put the Moon at first or last quarter",
    done: (s) => s.sawNeap, progress: (s) => `${s.sawNeap ? 1 : 0}/1`,
  },
  {
    id: "high", ar: "وصّل مية الشاطئ لأعلى مد في يومها", en: "Bring the shore water to its highest tide of the day",
    done: (s) => s.sawHigh, progress: (s) => `${s.sawHigh ? 1 : 0}/1`,
  },
  {
    id: "low", ar: "وصّل مية الشاطئ لأدنى جزر في يومها", en: "Bring the shore water to its lowest ebb of the day",
    done: (s) => s.sawLow, progress: (s) => `${s.sawLow ? 1 : 0}/1`,
  },
  {
    id: "learn", ar: "اقرأ بطاقات التعلّم الست كلها", en: "Read all six learn cards",
    done: (s) => s.cardsRead.length >= 6, progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
  },
  {
    id: "quiz", ar: "هات ٦ من ٨ أو أكثر في الاختبار الختامي", en: "Score 6 of 8 or more in the final quiz",
    done: (s) => s.quizBest >= 6, progress: (s) => `${Math.min(s.quizBest, 8)}/8`,
  },
];

// ------------------------------------------------------------------
// Station 1 — the alignment bench: Moon around Earth, Sun fixed,
// the ocean bulge answering both pulls at once.
// ------------------------------------------------------------------
function AlignmentBench({ lang, elong, onElong }: {
  lang: Lang;
  elong: number;
  onElong: (deg: number) => void;
}) {
  const amp = tidalAmplitude(elong);
  const kind = tideKind(elong);
  const axis = bulgeAxisDeg(elong);
  const ageDays = (elong / 360) * 29.53;

  const W = 360;
  const H = 300;
  const cx = 168;
  const cy = 150;
  const orbitR = 104;
  const earthR = 34;
  const moonRad = (elong * Math.PI) / 180;
  const moonX = cx + orbitR * Math.cos(moonRad);
  const moonY = cy - orbitR * Math.sin(moonRad);
  const bulgeRx = earthR + 26 * (amp / SPRING_AMP);
  const bulgeRy = earthR - 9 * (amp / SPRING_AMP);
  const litFrac = (1 - Math.cos(moonRad)) / 2;

  const presets: { deg: number; ar: string; en: string }[] = [
    { deg: 0, ar: "محاق", en: "New" },
    { deg: 90, ar: "تربيع أول", en: "First quarter" },
    { deg: 180, ar: "بدر", en: "Full" },
    { deg: 270, ar: "تربيع أخير", en: "Last quarter" },
  ];

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Moon className="h-5 w-5 text-accent" />
        {L(lang, "محطة المحاذاة: القمر والشمس", "Alignment station: Moon & Sun")}
        <span className="ms-auto text-sm font-bold text-dim">{phaseName(lang, elong)}</span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "حرّك القمر في مداره حوالين الأرض والشمس ثابتة على اليمين. انتفاخ المية الأزرق بيرد على شد القمر والشمس مع بعض: لما يصطفوا (محاق أو بدر) المد بيكبر ويسمى مد ربيعي، ولما القمر يبقى تربيع الشدين بيتعارضوا والمد بيصغر ويسمى مد محاقي.",
          "Move the Moon around its orbit with the Sun fixed on the right. The blue ocean bulge answers both pulls at once: when they line up (new or full moon) the tide swells — a spring tide; at the quarters the pulls fight and the tide shrinks — a neap tide.")}
      </p>

      <div dir="ltr" className="mt-3 overflow-hidden rounded-2xl border border-line" style={{ background: "var(--bg)" }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img"
          aria-label={L(lang, "الأرض والقمر والشمس وانتفاخ المد", "Earth, Moon, Sun and the tidal bulge")}>
          {/* sunlight direction */}
          {[70, 150, 230].map((y) => (
            <g key={y} stroke="var(--gold)" strokeWidth="2.5" opacity="0.75">
              <line x1={W - 44} y1={y} x2={W - 78} y2={y} />
              <path d={`M ${W - 78} ${y} l 8 -4 l 0 8 z`} fill="var(--gold)" stroke="none" />
            </g>
          ))}
          <circle cx={W - 24} cy={150} r="17" fill="var(--gold)" />
          <text x={W - 24} y={186} fontSize="12" fontWeight="800" textAnchor="middle" fill="var(--text)">
            {L(lang, "الشمس", "Sun")}
          </text>
          {/* Moon orbit */}
          <circle cx={cx} cy={cy} r={orbitR} fill="none" stroke="var(--dim)" strokeWidth="1.5" strokeDasharray="4 5" opacity="0.6" />
          {/* ocean bulge */}
          <ellipse cx={cx} cy={cy} rx={bulgeRx} ry={bulgeRy}
            transform={`rotate(${-axis} ${cx} ${cy})`}
            fill="#3d8bc2" opacity="0.5" />
          {/* Earth */}
          <circle cx={cx} cy={cy} r={earthR} fill="#2e7d5b" />
          <path d={`M ${cx - 20} ${cy - 14} q 12 -12 24 -4 q -4 12 -14 12 q -10 0 -10 -8 z`} fill="#57a773" />
          <path d={`M ${cx - 6} ${cy + 12} q 14 -6 22 4 q -8 10 -20 6 q -8 -4 -2 -10 z`} fill="#57a773" />
          <text x={cx} y={cy + earthR + 34} fontSize="12" fontWeight="800" textAnchor="middle" fill="var(--text)">
            {L(lang, "الأرض", "Earth")}
          </text>
          {/* Moon with its lit fraction */}
          <circle cx={moonX} cy={moonY} r="13" fill="#8a94a6" />
          <clipPath id="tides-moon-clip"><circle cx={moonX} cy={moonY} r="13" /></clipPath>
          <g clipPath="url(#tides-moon-clip)">
            <rect x={moonX + 13 - 26 * litFrac} y={moonY - 13} width={26 * litFrac} height="26" fill="#f2ead8" />
          </g>
          <circle cx={moonX} cy={moonY} r="13" fill="none" stroke="var(--dim)" strokeWidth="1.5" />
          <text x={moonX} y={moonY - 20} fontSize="12" fontWeight="800" textAnchor="middle" fill="var(--text)">
            {L(lang, "القمر", "Moon")}
          </text>
        </svg>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-black text-ink">{L(lang, "موضع القمر في مداره", "Moon's place in its orbit")}</span>
          <span className="font-display text-sm font-black text-ink">
            {L(lang, `عمر القمر ${fmtDec(lang, ageDays)} يوم`, `Moon age ${ageDays.toFixed(1)} days`)}
          </span>
        </div>
        <input type="range" min={0} max={359} step={1} value={elong}
          aria-label={L(lang, "موضع القمر في مداره بالدرجات", "Moon's orbital position in degrees")}
          onChange={(e) => onElong(Number(e.target.value))}
          className="mt-1 w-full accent-[var(--accent)]" />
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button key={p.deg} type="button" onClick={() => onElong(p.deg)}
              aria-pressed={elong === p.deg}
              className="min-h-10 flex-1 rounded-full border-2 px-2 font-display text-sm font-bold"
              style={{
                borderColor: elong === p.deg ? "var(--accent)" : "var(--border)",
                background: elong === p.deg ? "var(--accent-soft)" : "var(--bg)",
                color: "var(--text)",
              }}>
              {L(lang, p.ar, p.en)}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 rounded-2xl border border-line p-3.5" style={{ background: "var(--bg)" }}>
        <p className="flex flex-wrap items-center gap-2 font-display text-base font-black text-ink">
          {kind === "spring"
            ? L(lang, "مد ربيعي — أعلى مد في الشهر", "Spring tide — the month's highest")
            : kind === "neap"
              ? L(lang, "مد محاقي — أهدى مد في الشهر", "Neap tide — the month's gentlest")
              : L(lang, "مد متوسط بين الربيعي والمحاقي", "A middling tide between spring and neap")}
          <span className="text-sm font-bold text-dim">
            {L(lang, `قوة المد ×${fmtDec(lang, amp / SPRING_AMP, 2)} من أقصاها`,
              `tidal strength ×${(amp / SPRING_AMP).toFixed(2)} of maximum`)}
          </span>
        </p>
        <div className="mt-2 h-3 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }} dir="ltr">
          <div className="h-3 rounded-full transition-all duration-300"
            style={{ width: `${(amp / SPRING_AMP) * 100}%`, background: "#3d8bc2" }} />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-dim">
          {L(lang, `شد الشمس للمد حوالي ٤٦٪ من شد القمر. لما يصطفوا بيتجمعوا (${fmtDec(lang, SPRING_AMP, 2)})، ولما يتعامدوا بيطرحوا (${fmtDec(lang, NEAP_AMP, 2)}) — فالمد الربيعي أكبر من المحاقي بحوالي ${fmtDec(lang, SPRING_AMP / NEAP_AMP)} مرة.`,
            `The Sun's tidal pull is about 46% of the Moon's. Aligned they add (${SPRING_AMP.toFixed(2)}); at right angles they subtract (${NEAP_AMP.toFixed(2)}) — so a spring tide is about ${(SPRING_AMP / NEAP_AMP).toFixed(1)} times a neap.`)}
        </p>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — the water-level day on a real coast, scaled by the
// alignment from station 1.
// ------------------------------------------------------------------
interface Coast { id: string; ar: string; en: string; springRangeM: number; noteAr: string; noteEn: string }

const COASTS: Coast[] = [
  {
    id: "alex", ar: "الإسكندرية (البحر المتوسط)", en: "Alexandria (Mediterranean)", springRangeM: 0.4,
    noteAr: "البحر المتوسط شبه مقفول، فمده صغير: حوالي ٤٠ سم بس بين أعلى مد وأدنى جزر.",
    noteEn: "The Mediterranean is nearly enclosed, so its tide is tiny: only about 40 cm from high to low.",
  },
  {
    id: "hurghada", ar: "الغردقة (البحر الأحمر)", en: "Hurghada (Red Sea)", springRangeM: 0.8,
    noteAr: "البحر الأحمر مده أكبر شوية من المتوسط: حوالي ٨٠ سم، وبيبان على الشعاب والشواطئ الضحلة.",
    noteEn: "The Red Sea's tide is a little larger than the Mediterranean's: about 80 cm, visible on reefs and shallow shores.",
  },
  {
    id: "fundy", ar: "خليج فندي (كندا)", en: "Bay of Fundy (Canada)", springRangeM: 16,
    noteAr: "أعلى مد في العالم: المية بتطلع وتنزل حوالي ١٦ مترًا — قد عمارة ٥ أدوار — لأن شكل الخليج بيضخّم الموجة.",
    noteEn: "The world's highest tides: the water rises and falls about 16 m — a five-storey building — because the bay's shape amplifies the wave.",
  },
];

function WaterDay({ lang, elong, onExtreme }: {
  lang: Lang;
  elong: number;
  onExtreme: (which: "high" | "low") => void;
}) {
  const [coastId, setCoastId] = useState("hurghada");
  const [hour, setHour] = useState(3);
  const [playing, setPlaying] = useState(false);
  const interactedRef = useRef(false);

  const coast = COASTS.find((c) => c.id === coastId) ?? (COASTS[0] as Coast);
  const amp = tidalAmplitude(elong);
  const rangeToday = coast.springRangeM * (amp / SPRING_AMP);
  const levelFrac = Math.cos((2 * Math.PI * (hour - FIRST_HIGH_H)) / TIDE_PERIOD_H);
  const levelM = (rangeToday / 2) * levelFrac;
  const rising = Math.sin((2 * Math.PI * (hour - FIRST_HIGH_H)) / TIDE_PERIOD_H) < 0;

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setHour((h) => {
        const next = h + 0.09;
        return next >= LUNAR_DAY_H ? 0 : next;
      });
    }, 70);
    return () => clearInterval(timer);
  }, [playing]);

  useEffect(() => {
    if (!interactedRef.current) return;
    if (levelFrac >= 0.92) onExtreme("high");
    if (levelFrac <= -0.92) onExtreme("low");
  }, [levelFrac, onExtreme]);

  const touch = () => { interactedRef.current = true; };

  // Shore scene geometry.
  const W = 360;
  const H = 190;
  const waterY = 96 - levelFrac * 34;
  const boatX = 238;
  // Level curve chart geometry.
  const CW = 360;
  const CH = 110;
  const curvePts: string[] = [];
  for (let i = 0; i <= 60; i++) {
    const hh = (i / 60) * LUNAR_DAY_H;
    const f = Math.cos((2 * Math.PI * (hh - FIRST_HIGH_H)) / TIDE_PERIOD_H);
    curvePts.push(`${((hh / LUNAR_DAY_H) * CW).toFixed(1)},${(CH / 2 - f * (CH / 2 - 10)).toFixed(1)}`);
  }
  const markerX = (hour / LUNAR_DAY_H) * CW;
  const markerY = CH / 2 - levelFrac * (CH / 2 - 10);

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Waves className="h-5 w-5 text-accent" />
        {L(lang, "محطة مستوى المية على مدار اليوم", "Water level through the day")}
        <span className="ms-auto flex items-center gap-1 text-sm font-bold text-dim">
          <Clock className="h-4 w-4" /> {fmtClock(lang, hour)}
        </span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "اختار شاطئًا حقيقيًا وحرّك الوقت أو شغّله: المية بتطلع وتنزل مرتين في اليوم القمري (٢٤ ساعة و٥٠ دقيقة)، كل مد عالي والتاني بعده ١٢ ساعة و٢٥ دقيقة. ومدى اليوم ده بيكبر ويصغر حسب محاذاة القمر والشمس اللي ظبطتها فوق.",
          "Pick a real coast and scrub or play the time: the water rises and falls twice in the lunar day (24 h 50 min), each high tide 12 h 25 min after the last. Today's range grows and shrinks with the Moon–Sun alignment you set above.")}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {COASTS.map((c) => (
          <button key={c.id} type="button"
            onClick={() => { touch(); setCoastId(c.id); }}
            aria-pressed={coastId === c.id}
            className="min-h-10 flex-1 rounded-full border-2 px-2 font-display text-sm font-bold"
            style={{
              borderColor: coastId === c.id ? "var(--accent)" : "var(--border)",
              background: coastId === c.id ? "var(--accent-soft)" : "var(--bg)",
              color: "var(--text)",
            }}>
            {L(lang, c.ar, c.en)}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">{L(lang, coast.noteAr, coast.noteEn)}</p>

      <div dir="ltr" className="mt-3 overflow-hidden rounded-2xl border border-line" style={{ background: "var(--bg)" }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img"
          aria-label={L(lang, "شاطئ وقارب بيطفو مع المد والجزر", "A shore and a boat floating with the tide")}>
          {/* sand slope */}
          <path d={`M 0 ${H} L 0 58 Q 120 78 200 128 Q 280 168 ${W} 176 L ${W} ${H} Z`} fill="#e3cf9e" />
          {/* water */}
          <path d={`M 0 ${waterY + 26} Q 90 ${waterY + 6} 180 ${waterY + 16} T ${W} ${waterY + 10} L ${W} ${H} L 0 ${H} Z`}
            fill="#3d8bc2" opacity="0.72" />
          {/* mean level line */}
          <line x1="0" y1="112" x2={W} y2="112" stroke="var(--dim)" strokeWidth="1.5" strokeDasharray="5 5" opacity="0.7" />
          {/* boat riding the level */}
          <g transform={`translate(${boatX} ${waterY + 8})`}>
            <path d="M -30 0 L 30 0 L 20 15 L -20 15 Z" fill="#8a5a33" />
            <line x1="0" y1="0" x2="0" y2="-34" stroke="#6b4423" strokeWidth="3" />
            <path d="M 2 -34 L 2 -4 L 22 -4 Z" fill="#ffffff" stroke="var(--dim)" strokeWidth="1" />
          </g>
          {/* gauge */}
          <g fontSize="11" fontWeight="800" fill="var(--text)">
            <text x="10" y="52">{L(lang, "أعلى مد", "High")}</text>
            <text x="10" y="108">{L(lang, "المتوسط", "Mean")}</text>
            <text x="10" y="168">{L(lang, "أدنى جزر", "Low")}</text>
          </g>
        </svg>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button type="button"
          onClick={() => { touch(); setPlaying((p) => !p); }}
          aria-label={playing ? L(lang, "إيقاف الوقت", "Pause time") : L(lang, "تشغيل الوقت", "Play time")}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-white">
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </button>
        <input type="range" min={0} max={LUNAR_DAY_H} step={0.05} value={hour}
          aria-label={L(lang, "وقت اليوم بالساعات", "Time of day in hours")}
          onChange={(e) => { touch(); setHour(Number(e.target.value)); }}
          className="flex-1 accent-[var(--accent)]" />
      </div>

      <div className="mt-2 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--bg)" }}>
          <p className="font-display text-lg font-black text-ink">
            {levelM >= 0 ? "+" : "−"}{fmtDec(lang, Math.abs(levelM), 2)} {L(lang, "م", "m")}
          </p>
          <p className="text-xs font-bold text-dim">{L(lang, "مستوى المية دلوقتي", "water level now")}</p>
        </div>
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--bg)" }}>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, rangeToday, 2)} {L(lang, "م", "m")}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "مدى مد النهارده", "today's tidal range")}</p>
        </div>
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--gold-soft)" }}>
          <p className="font-display text-lg font-black text-ink">
            {levelFrac >= 0.92
              ? L(lang, "مد عالي", "High tide")
              : levelFrac <= -0.92
                ? L(lang, "جزر أدنى", "Low tide")
                : rising
                  ? L(lang, "المية بتطلع ↑", "Rising ↑")
                  : L(lang, "المية بتنزل ↓", "Falling ↓")}
          </p>
          <p className="text-xs font-bold text-dim">
            {L(lang, `أعلى مد ${fmtClock(lang, FIRST_HIGH_H)} و${fmtClock(lang, FIRST_HIGH_H + TIDE_PERIOD_H)}`,
              `highs ${fmtClock(lang, FIRST_HIGH_H)} & ${fmtClock(lang, FIRST_HIGH_H + TIDE_PERIOD_H)}`)}
          </p>
        </div>
      </div>

      <div dir="ltr" className="mt-3 overflow-hidden rounded-2xl border border-line" style={{ background: "var(--bg)" }}>
        <svg viewBox={`0 0 ${CW} ${CH}`} className="block w-full" role="img"
          aria-label={L(lang, "منحنى مستوى المية خلال اليوم القمري", "Water level curve through the lunar day")}>
          <line x1="0" y1={CH / 2} x2={CW} y2={CH / 2} stroke="var(--dim)" strokeWidth="1" strokeDasharray="4 4" opacity="0.6" />
          <polyline points={curvePts.join(" ")} fill="none" stroke="#3d8bc2" strokeWidth="3" strokeLinejoin="round" />
          <circle cx={markerX} cy={markerY} r="6" fill="var(--gold)" stroke="#fff" strokeWidth="2" />
        </svg>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-dim">
        {L(lang, "المنحنى: قمتين (مد عالي) وقاعين (جزر) في اليوم القمري الواحد، وكل يوم المد بييجي متأخر حوالي ٥٠ دقيقة عن اليوم اللي قبله لأن القمر بيتحرك في مداره.",
          "The curve: two peaks (high tide) and two troughs (low tide) in one lunar day, and each day the tide comes about 50 minutes later than the day before because the Moon moves along its orbit.")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 3 — learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bodyAr: string; bodyEn: string }[] = [
  {
    ar: "ليه انتفاخين مش واحد؟", en: "Why two bulges, not one?",
    bodyAr: "جاذبية القمر بتشد مية البحر اللي ناحيته أقوى من شدها للأرض نفسها، فالمية بتنتفخ ناحية القمر. وعلى الناحية التانية، الأرض نفسها بتتشد ناحية القمر بعيد عن المية البعيدة، فبينتفخ انتفاخ تاني عكس القمر. عشان كده في مدين عاليين في اليوم، على جهتين متقابلتين من الأرض.",
    bodyEn: "The Moon's gravity pulls the ocean on its side harder than it pulls the Earth itself, so the water bulges toward the Moon. On the far side, the Earth is pulled toward the Moon away from the far water, so a second bulge forms opposite the Moon. That is why there are two high tides a day, on opposite sides of Earth.",
  },
  {
    ar: "المد الربيعي والمحاقي", en: "Spring and neap tides",
    bodyAr: "عند المحاق والبدر الشمس والقمر والأرض على خط واحد، فشد الشمس بيقوّي شد القمر والمد بيبقى في أعلى حالاته: مد ربيعي (ومالوش علاقة بفصل الربيع!). وعند التربيع الأول والأخير الشدين متعامدين وبيضعفوا بعض، فالمد بيبقى أهدى: مد محاقي. الدورة دي بتتكرر كل أسبوعين تقريبًا.",
    bodyEn: "At new and full moon the Sun, Moon and Earth line up, so the Sun's pull reinforces the Moon's and the tide is at its highest: a spring tide (nothing to do with the season!). At the quarters the pulls are at right angles and weaken each other: a neap tide. The cycle repeats about every two weeks.",
  },
  {
    ar: "دورة ١٢ ساعة و٢٥ دقيقة", en: "The 12 h 25 min cycle",
    bodyAr: "الأرض بتلف حوالين نفسها في ٢٤ ساعة، بس القمر في نفس الوقت بيتحرك في مداره، فالأرض محتاجة حوالي ٥٠ دقيقة زيادة عشان نفس النقطة ترجع تحت القمر تاني: اليوم القمري ٢٤ ساعة و٥٠ دقيقة. وبما إن الانتفاخين اتنين، المد العالي بييجي كل ١٢ ساعة و٢٥ دقيقة، وبيتأخر ٥٠ دقيقة كل يوم.",
    bodyEn: "Earth spins in 24 hours, but meanwhile the Moon moves along its orbit, so Earth needs about 50 extra minutes for the same spot to come back under the Moon: the lunar day is 24 h 50 min. With two bulges, high tide comes every 12 h 25 min, about 50 minutes later each day.",
  },
  {
    ar: "الشمس أبعد بس شدها ٤٦٪", en: "The Sun is far, yet pulls 46%",
    bodyAr: "الشمس أتقل من القمر ٢٧ مليون مرة، بس أبعد منه حوالي ٤٠٠ مرة. قوة المد بتقل مع مكعب المسافة، فالنتيجة إن مد الشمس حوالي ٤٦٪ من مد القمر — أقل من النص بشوية. عشان كده القمر هو البطل، والشمس بتقوّي أو تضعف مدّه حسب المحاذاة.",
    bodyEn: "The Sun is 27 million times the Moon's mass but about 400 times farther away. Tidal force falls with the cube of distance, so the Sun's tide ends up about 46% of the Moon's — a little under half. The Moon is the star; the Sun strengthens or weakens its tide depending on the alignment.",
  },
  {
    ar: "ليه المتوسط هادي وفندي عنيف؟", en: "Why is the Med calm and Fundy extreme?",
    bodyAr: "مدى المد بيختلف من مكان لمكان حسب شكل الساحل وعمق المية: البحر المتوسط شبه مقفول فمده حوالي ٤٠ سم عند إسكندرية، والبحر الأحمر حوالي ٨٠ سم عند الغردقة. أما خليج فندي في كندا فشكله القمعي بيضخّم الموجة لحد حوالي ١٦ مترًا — أعلى مد في العالم، والسفن بتقعد على الطين وقت الجزر.",
    bodyEn: "Tidal range depends on the coast's shape and water depth: the nearly enclosed Mediterranean manages about 40 cm at Alexandria, the Red Sea about 80 cm at Hurghada. Canada's funnel-shaped Bay of Fundy amplifies the wave to about 16 m — the world's highest tide, where boats sit on the mud at low water.",
  },
  {
    ar: "المد والحياة والطاقة", en: "Tides, life and energy",
    bodyAr: "منطقة المد والجزر على الشواطئ الصخرية بيت لمخلوقات متأقلمة مع الغمر والانكشاف مرتين في اليوم: سرطانات وقواقع وطحالب. والإنسان بيستغل المد في توليد الكهرباء بسدود المد (زي محطة لا رانس في فرنسا من سنة ١٩٦٦)، والصيادين والملاحين بيظبطوا دخول الموانئ على مواعيد المد من آلاف السنين.",
    bodyEn: "The intertidal zone on rocky shores is home to creatures adapted to being flooded and exposed twice a day: crabs, snails and algae. People harness tides for electricity with tidal barrages (like France's La Rance plant, running since 1966), and fishers and sailors have timed harbour entries by the tide for thousands of years.",
  },
];

function LearnCards({ lang, read, onRead }: {
  lang: Lang;
  read: number[];
  onRead: (i: number) => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <BookOpen className="h-5 w-5 text-accent" />
        {L(lang, "بطاقات التعلّم", "Learn cards")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, read.length)}/{fmtNum(lang, 6)}</span>
      </h2>
      <div className="mt-3 flex flex-col gap-2">
        {LEARN_CARDS.map((card, i) => {
          const isOpen = open === i;
          const isRead = read.includes(i);
          return (
            <div key={i} className="rounded-2xl border border-line">
              <button type="button"
                onClick={() => { setOpen(isOpen ? null : i); if (!isOpen) onRead(i); }}
                className="flex min-h-12 w-full items-center gap-2 px-3.5 font-display text-sm font-bold text-ink"
                aria-expanded={isOpen}>
                <span className="flex-1 text-start">{L(lang, card.ar, card.en)}</span>
                {isRead && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                {isOpen ? <ChevronLeft className="h-4 w-4 shrink-0 rotate-90 text-dim" /> : <ChevronLeft className="h-4 w-4 shrink-0 -rotate-90 text-dim" />}
              </button>
              {isOpen && (
                <p className="pop-in px-3.5 pb-3 text-sm leading-relaxed text-dim">{L(lang, card.bodyAr, card.bodyEn)}</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 4 — the final quiz (8 questions, numbers computed).
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const withAnswer = (right: QuizOption, wrongs: QuizOption[]): { options: QuizOption[]; answer: number } => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    return { options, answer: options.indexOf(right) };
  };

  // 1) When is the spring tide?
  {
    const { options, answer } = withAnswer(
      { ar: "عند المحاق والبدر، لما الشمس والقمر والأرض يصطفوا", en: "At new and full moon, when Sun, Moon and Earth line up" },
      [
        { ar: "عند التربيع الأول والأخير", en: "At first and last quarter" },
        { ar: "في فصل الربيع بس", en: "Only in the spring season" },
        { ar: "لما القمر يبقى هلال", en: "When the Moon is a crescent" },
      ],
    );
    qs.push({
      textAr: "المد الربيعي — أعلى مد في الشهر — بيحصل إمتى؟",
      textEn: "The spring tide — the month's highest — happens when?",
      options, answer,
    });
  }
  // 2) Next high tide clock (computed).
  {
    const starts = [5, 6.2, 7.5, 4.8];
    const start = starts[Math.floor(Math.random() * starts.length)] as number;
    const next = start + TIDE_PERIOD_H;
    const clock = (h: number): QuizOption => ({ ar: fmtClock("ar", h), en: fmtClock("en", h) });
    const { options, answer } = withAnswer(clock(next), [clock(start + 12), clock(start + 24), clock(next + 3)]);
    qs.push({
      textAr: `أعلى مد النهارده كان الساعة ${fmtClock("ar", start)}. المد العالي اللي بعده ييجي الساعة كام تقريبًا؟`,
      textEn: `High tide today was at ${fmtClock("en", start)}. About when is the next high tide?`,
      options, answer,
    });
  }
  // 3) Neap range from spring range (computed ratio).
  {
    const springs = [16, 10, 8, 12];
    const spring = springs[Math.floor(Math.random() * springs.length)] as number;
    const neap = spring * (NEAP_AMP / SPRING_AMP);
    const m = (n: number): QuizOption => ({ ar: `حوالي ${fmtDec("ar", n)} متر`, en: `about ${n.toFixed(1)} m` });
    const { options, answer } = withAnswer(m(neap), [m(spring), m(spring / 2), m(neap * 2)]);
    qs.push({
      textAr: `شاطئ مداه في المد الربيعي ${fmtNum("ar", spring)} متر. مداه في المد المحاقي يبقى حوالي كام؟ (المحاقي أضعف بحوالي ٢٫٧ مرة)`,
      textEn: `A shore has a spring range of ${spring} m. About what is its neap range? (Neap is about 2.7 times weaker)`,
      options, answer,
    });
  }
  // 4) Why two high tides a day?
  {
    const { options, answer } = withAnswer(
      { ar: "لأن انتفاخ المية اتنين: واحد ناحية القمر والتاني عكسه", en: "Because there are two ocean bulges: one toward the Moon, one opposite" },
      [
        { ar: "لأن الشمس بتعمل مد والقمر بيعمل مد تاني", en: "Because the Sun makes one tide and the Moon another" },
        { ar: "لأن الأرض بتلف مرتين في اليوم", en: "Because Earth spins twice a day" },
        { ar: "لأن الرياح بتدفع المية رايح جاي", en: "Because the wind pushes the water back and forth" },
      ],
    );
    qs.push({
      textAr: "ليه في مدين عاليين في اليوم الواحد مش مد واحد؟",
      textEn: "Why are there two high tides a day, not one?",
      options, answer,
    });
  }
  // 5) The Sun's share.
  {
    const pct = (n: number): QuizOption => ({ ar: `حوالي ${fmtNum("ar", n)}٪`, en: `about ${n}%` });
    const { options, answer } = withAnswer(pct(46), [pct(100), pct(10), pct(200)]);
    qs.push({
      textAr: "شد الشمس للمد والجزر حوالي كام في المية من شد القمر؟",
      textEn: "The Sun's tidal pull is about what percent of the Moon's?",
      options, answer,
    });
  }
  // 6) Daily delay.
  {
    const mins = (n: number): QuizOption => ({ ar: `حوالي ${fmtNum("ar", n)} دقيقة`, en: `about ${n} minutes` });
    const { options, answer } = withAnswer(mins(50), [mins(0), mins(10), mins(180)]);
    qs.push({
      textAr: "المد العالي بييجي كل يوم متأخر عن اليوم اللي قبله بحوالي كام؟",
      textEn: "Each day, high tide comes later than the day before by about how much?",
      options, answer,
    });
  }
  // 7) Highest tides in the world.
  {
    const { options, answer } = withAnswer(
      { ar: "خليج فندي في كندا — حوالي ١٦ مترًا", en: "The Bay of Fundy in Canada — about 16 m" },
      [
        { ar: "البحر المتوسط عند إسكندرية — حوالي ٤٠ سم", en: "The Mediterranean at Alexandria — about 40 cm" },
        { ar: "البحر الأحمر عند الغردقة — حوالي ٨٠ سم", en: "The Red Sea at Hurghada — about 80 cm" },
        { ar: "بحيرة ناصر — حوالي ٥ أمتار", en: "Lake Nasser — about 5 m" },
      ],
    );
    qs.push({
      textAr: "أعلى مد وجزر في العالم بيحصل فين؟",
      textEn: "Where do the world's highest tides happen?",
      options, answer,
    });
  }
  // 8) Amplitude from range (computed).
  {
    const ranges = [0.8, 16, 4, 10];
    const range = ranges[Math.floor(Math.random() * ranges.length)] as number;
    const m = (n: number): QuizOption => ({ ar: `${fmtDec("ar", n, 2)} متر`, en: `${n.toFixed(2)} m` });
    const { options, answer } = withAnswer(m(range / 2), [m(range), m(range * 2), m(range / 4)]);
    qs.push({
      textAr: `مدى المد في شاطئ ${fmtDec("ar", range, 2)} متر بين أعلى مد وأدنى جزر. المية بتطلع فوق المستوى المتوسط بكام متر عند أعلى مد؟`,
      textEn: `A shore's tidal range is ${range.toFixed(2)} m from high to low. How far above the mean level does the water rise at high tide?`,
      options, answer,
    });
  }
  return qs;
}

function FinalQuiz({ lang, token, onScore }: { lang: Lang; token: string | null; onScore: (score: number) => void }) {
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
      await api.recordChallengeResult({ token: token ?? undefined, kind: "tides", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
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
    setTimeout(() => {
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
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <GraduationCap className="h-5 w-5 text-accent" />
        {L(lang, "الاختبار الختامي", "Final quiz")}
        {started && !done && <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, idx + 1)}/{fmtNum(lang, questions.length)}</span>}
      </h2>

      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang, "٨ أسئلة عن المد الربيعي والمحاقي ودورة ١٢ ساعة و٢٥ دقيقة ومدى المد على الشواطئ الحقيقية — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on spring and neap tides, the 12 h 25 min cycle and real shores' tidal ranges — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Play className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}

      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">{L(lang, q.textAr, q.textEn)}</p>
          <div className="mt-3 grid gap-2">
            {q.options.map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button key={i} type="button" onClick={() => pick(i)} disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor: picked !== null && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                    background: picked !== null && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  <span dir="auto" className="inline-block">{L(lang, opt.ar, opt.en)}</span>
                  {picked !== null && isAnswer && <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />}
                  {isPicked && !isAnswer && <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />}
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
            {L(lang, `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, questions.length)}`, `You scored ${score} of ${questions.length}`)}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(lang, `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                  : L(lang, "مفيش نقاط المرة دي — جرّب تاني.", "No points this time — try again.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {L(lang, "اختبار جديد", "New quiz")}
          </button>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Screen shell — stations + challenges + badge.
// ------------------------------------------------------------------
export function TidesSimScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<TidesStore>(() => loadStore());
  const [elong, setElong] = useState(45);

  const update = (fn: (s: TidesStore) => TidesStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const onElong = (deg: number) => {
    setElong(deg);
    const kind = tideKind(deg);
    if (kind === "spring") update((s) => (s.sawSpring ? s : { ...s, sawSpring: true }));
    if (kind === "neap") update((s) => (s.sawNeap ? s : { ...s, sawNeap: true }));
  };

  const doneCount = useMemo(() => CHALLENGES.filter((c) => c.done(store)).length, [store]);
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Waves className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة المد والجزر", "Tides Simulation")}</span>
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
            {L(lang, "البحر بيتنفس مرتين في اليوم: المية بتطلع مد عالي وتنزل جزر، والقمر هو اللي بيقود الرقصة دي والشمس بتساعده أو تعاكسه. حرّك القمر في مداره وشوف المد الربيعي والمحاقي، وبعدين عيش يوم كامل على شاطئ إسكندرية أو الغردقة أو خليج فندي. ٦ تحديات ووراهم شارة «خبير المد والجزر».",
              "The sea breathes twice a day: the water rises to high tide and falls to low, with the Moon leading the dance and the Sun helping or opposing. Move the Moon in its orbit to see spring and neap tides, then live a full day on the shore at Alexandria, Hurghada or the Bay of Fundy. Six challenges guard the “Tides Expert” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500" style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">{fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}</span>
          </div>
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink" style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang, "شارة «خبير المد والجزر» — خلّصت التحديات الستة كلها!", "The “Tides Expert” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <AlignmentBench lang={lang} elong={elong} onElong={onElong} />
        <WaterDay lang={lang} elong={elong}
          onExtreme={(which) => update((s) => (which === "high"
            ? (s.sawHigh ? s : { ...s, sawHigh: true })
            : (s.sawLow ? s : { ...s, sawLow: true })))} />
        <LearnCards lang={lang} read={store.cardsRead} onRead={(i) => update((s) => (s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] }))} />
        <FinalQuiz lang={lang} token={token} onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Trophy className="h-5 w-5 text-accent" />
            {L(lang, "التحديات", "Challenges")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {CHALLENGES.map((c) => {
              const done = c.done(store);
              return (
                <li key={c.id} className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{ background: done ? "var(--good-soft)" : "var(--surface-2)", color: done ? "var(--good)" : "var(--dim)" }}>
                    {done ? <Check className="h-4 w-4" /> : <Flag className="h-4 w-4" />}
                  </span>
                  <span className="flex-1 text-sm font-bold text-ink">{L(lang, c.ar, c.en)}</span>
                  <span className="shrink-0 font-display text-sm font-black text-dim" dir="ltr">{fmtStr(lang, c.progress(store))}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-center gap-1.5 text-xs leading-relaxed text-dim">
            <Lightbulb className="h-4 w-4 shrink-0 text-accent" />
            {L(lang, "المد والجزر بيبطّأ دوران الأرض حتة صغيرة جدًا كل قرن، والقمر بيبعد عنا حوالي ٣٫٨ سم كل سنة — الرقصة دي شغالة من مليارات السنين.",
              "The tides slow Earth's spin by a tiny amount each century, and the Moon drifts about 3.8 cm farther away every year — this dance has run for billions of years.")}
          </p>
        </section>
      </div>
    </main>
  );
}
