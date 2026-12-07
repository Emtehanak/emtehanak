// مختبر ضغط الهواء والبالون — the air pressure & balloon lab.
// (Feature #12 of the newly chosen features, 2026-12-07.)
//
// Three stations on the real gas laws. (1) The altitude balloon:
// climb from sea level to 10,000 m on the standard-atmosphere
// barometric formula P = 101.325·(1 − 2.25577×10⁻⁵·h)^5.25588
// kPa with the 6.5 °C/km temperature lapse — the balloon swells
// as the outside pressure falls (V ∝ 1/P), nearly tripling by
// Everest's summit. (2) Boyle's piston: squeeze a sealed syringe
// from 50 to 300 kPa at constant temperature and watch
// P₁V₁ = P₂V₂ hold exactly (2.0 L at 100 kPa). (3) Charles's
// heater: warm or cool the gas from −50 to 150 °C at constant
// pressure and watch the volume follow the absolute temperature
// in kelvin, V ∝ T — the reason the law needs kelvin, not
// Celsius.
//
// Six learn cards (what air pressure is, pressure vs altitude,
// Boyle, Charles & kelvin, ears & chip bags, barometers &
// weather), six challenges and an 8-question generated final
// quiz whose numbers are computed from the same laws. The quiz
// pays real account points server-side through
// recordChallengeResult (kind "airpressure", 2 points per
// correct answer). Progress persists on the device; finishing
// all six challenges earns the «خبير الضغط» (Pressure Expert)
// badge.

import { useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Check, ChevronLeft, ChevronRight, Flag, Flame,
  Gauge, GraduationCap, Lightbulb, Moon, Mountain, RotateCcw,
  Snowflake, Sun, Thermometer, Trophy, Wind, X,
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
// The gas laws.
// ------------------------------------------------------------------
const P0 = 101.325; // kPa at sea level
/** Standard-atmosphere pressure (kPa) at altitude h metres. */
function pressureAt(h: number): number {
  return P0 * Math.pow(1 - 2.25577e-5 * h, 5.25588);
}
/** Standard-atmosphere temperature (°C): 15 °C, −6.5 °C per km. */
function tempAt(h: number): number {
  return 15 - 6.5 * (h / 1000);
}
/** Boyle: 2.0 L at 100 kPa, constant temperature. */
function boyleVolume(pKpa: number): number {
  return 200 / pKpa;
}
/** Charles: 2.0 L at 15 °C (288.15 K), constant pressure. */
function charlesVolume(tempC: number): number {
  return 2 * ((tempC + 273.15) / 288.15);
}

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface AirStore {
  climbedHigh: boolean;
  compressed: boolean;
  expanded: boolean;
  heated: boolean;
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-airpressure-v1";
const EMPTY_STORE: AirStore = {
  climbedHigh: false, compressed: false, expanded: false, heated: false,
  cardsRead: [], quizBest: 0,
};

function loadStore(): AirStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<AirStore>;
    return {
      climbedHigh: p.climbedHigh === true,
      compressed: p.compressed === true,
      expanded: p.expanded === true,
      heated: p.heated === true,
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof p.quizBest === "number" ? p.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: AirStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: AirStore) => boolean; progress: (s: AirStore) => string }

const CHALLENGES: ChallengeDef[] = [
  {
    id: "climb", ar: "طلّع البالون فوق ٨٠٠٠ متر وشوفه بيكبر", en: "Take the balloon above 8,000 m and watch it swell",
    done: (s) => s.climbedHigh, progress: (s) => `${s.climbedHigh ? 1 : 0}/1`,
  },
  {
    id: "compress", ar: "اضغط الغاز في المكبس لحد ٠٫٨ لتر أو أقل", en: "Squeeze the piston gas down to 0.8 L or less",
    done: (s) => s.compressed, progress: (s) => `${s.compressed ? 1 : 0}/1`,
  },
  {
    id: "expand", ar: "خفّف الضغط لحد ما الغاز يتمدد لـ٣ لتر أو أكثر", en: "Ease the pressure until the gas expands to 3 L or more",
    done: (s) => s.expanded, progress: (s) => `${s.expanded ? 1 : 0}/1`,
  },
  {
    id: "heat", ar: "سخّن الغاز لـ١٢٠ درجة أو أكثر بقانون شارل", en: "Heat the gas to 120 °C or more by Charles's law",
    done: (s) => s.heated, progress: (s) => `${s.heated ? 1 : 0}/1`,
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
// Station 1 — the altitude balloon on the standard atmosphere.
// ------------------------------------------------------------------
function AltitudeBalloon({ lang, altitude, onAltitude }: {
  lang: Lang;
  altitude: number;
  onAltitude: (h: number) => void;
}) {
  const p = pressureAt(altitude);
  const temp = tempAt(altitude);
  const ratio = P0 / p; // volume multiple vs sea level
  const radiusScale = Math.cbrt(ratio);

  const presets: { h: number; ar: string; en: string }[] = [
    { h: 0, ar: "سطح البحر", en: "Sea level" },
    { h: 2285, ar: "جبل موسى", en: "Mount Sinai" },
    { h: 8849, ar: "قمة إفرست", en: "Everest summit" },
    { h: 10000, ar: "طائرة ركاب", en: "Airliner" },
  ];

  const W = 360;
  const H = 240;
  // Balloon rises through the scene as altitude grows; its radius
  // follows the cube root of the volume ratio.
  const balloonY = 168 - (altitude / 10000) * 108;
  const balloonR = 26 * radiusScale;
  const skyTop = altitude > 6000 ? "#1d3557" : altitude > 3000 ? "#3d6ea5" : "#7fb6d9";

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Mountain className="h-5 w-5 text-accent" />
        {L(lang, "محطة البالون والارتفاع", "Balloon & altitude station")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, altitude)} {L(lang, "متر", "m")}</span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "طلّع البالون من سطح البحر لحد ١٠٠٠٠ متر. كل ما تطلع، عمود الهواء فوقك بيقصر فالضغط بيقل، والهواء اللي جوه البالون بيلاقي مقاومة أقل فيتمدد ويكبر — على قمة إفرست حجمه بيبقى حوالي ٣ أضعاف حجمه عند سطح البحر، وعشان كده بالونات الطقس بتنفجر في الآخر.",
          "Take the balloon from sea level to 10,000 m. The higher you go, the shorter the column of air above you, so the pressure falls and the air inside the balloon meets less resistance and expands — on Everest's summit its volume is about 3 times its sea-level volume, which is why weather balloons eventually burst.")}
      </p>

      <div dir="ltr" className="mt-3 overflow-hidden rounded-2xl border border-line">
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img"
          aria-label={L(lang, "بالون بيطلع فوق الجبال ويكبر كل ما الارتفاع يزيد", "A balloon rising over mountains, swelling as altitude grows")}>
          <rect x="0" y="0" width={W} height={H} fill={skyTop} />
          {/* clouds */}
          {[{ x: 52, y: 52 }, { x: 292, y: 84 }, { x: 120, y: 118 }].map((c, i) => (
            <g key={i} fill="#ffffff" opacity="0.85">
              <ellipse cx={c.x} cy={c.y} rx="26" ry="11" />
              <ellipse cx={c.x + 16} cy={c.y - 6} rx="18" ry="10" />
            </g>
          ))}
          {/* mountains */}
          <path d={`M 0 ${H} L 70 150 L 130 ${H} Z`} fill="#5b7a68" />
          <path d={`M 210 ${H} L 300 128 L ${W} ${H} Z`} fill="#46604f" />
          <path d="M 286 146 L 300 128 L 315 147 L 306 143 L 300 150 L 293 142 Z" fill="#ffffff" />
          {/* balloon */}
          <g>
            <ellipse cx={180} cy={balloonY} rx={balloonR} ry={balloonR * 1.12} fill="#d64545" />
            <ellipse cx={180 - balloonR * 0.35} cy={balloonY - balloonR * 0.4} rx={balloonR * 0.28} ry={balloonR * 0.42} fill="#ffffff" opacity="0.35" />
            <path d={`M ${180 - 6} ${balloonY + balloonR * 1.12} L 180 ${balloonY + balloonR * 1.12 + 10} L ${180 + 6} ${balloonY + balloonR * 1.12} Z`} fill="#b03535" />
            <line x1="180" y1={balloonY + balloonR * 1.12 + 10} x2="180" y2={balloonY + balloonR * 1.12 + 34} stroke="#333333" strokeWidth="1.5" strokeDasharray="3 3" />
          </g>
          {/* altitude scale */}
          <g fontSize="11" fontWeight="800" fill="#ffffff">
            <text x="10" y="24">10,000 m</text>
            <text x="10" y={H - 10}>0 m</text>
          </g>
        </svg>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-black text-ink">{L(lang, "الارتفاع عن سطح البحر", "Altitude above sea level")}</span>
          <span className="font-display text-sm font-black text-ink">{fmtNum(lang, altitude)} {L(lang, "متر", "m")}</span>
        </div>
        <input type="range" min={0} max={10000} step={50} value={altitude}
          aria-label={L(lang, "الارتفاع بالمتر", "Altitude in metres")}
          onChange={(e) => onAltitude(Number(e.target.value))}
          className="mt-1 w-full accent-[var(--accent)]" />
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {presets.map((pr) => (
            <button key={pr.h} type="button" onClick={() => onAltitude(pr.h)}
              aria-pressed={altitude === pr.h}
              className="min-h-10 flex-1 rounded-full border-2 px-2 font-display text-sm font-bold"
              style={{
                borderColor: altitude === pr.h ? "var(--accent)" : "var(--border)",
                background: altitude === pr.h ? "var(--accent-soft)" : "var(--bg)",
                color: "var(--text)",
              }}>
              {L(lang, pr.ar, pr.en)}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--bg)" }}>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, p, 1)} {L(lang, "كيلوباسكال", "kPa")}</p>
          <p className="text-xs font-bold text-dim">{L(lang, `الضغط (${fmtDec(lang, p / P0, 2)} ضغط جوي)`, `pressure (${(p / P0).toFixed(2)} atm)`)}</p>
        </div>
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--bg)" }}>
          <p className="font-display text-lg font-black text-ink">{temp >= 0 ? "" : "−"}{fmtDec(lang, Math.abs(temp), 0)}°{L(lang, "م", "C")}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "حرارة الهواء بره", "outside air temperature")}</p>
        </div>
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--gold-soft)" }}>
          <p className="font-display text-lg font-black text-ink">×{fmtDec(lang, ratio, 2)}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "حجم البالون مقارنة بسطح البحر", "balloon volume vs sea level")}</p>
        </div>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, "الأرقام من نموذج الغلاف الجوي القياسي: الضغط عند سطح البحر ١٠١٫٣ كيلوباسكال والحرارة ١٥°، وكل كيلومتر طلوع الحرارة بتنزل حوالي ٦٫٥ درجات. ولاحظ إن الضغط مش بينزل بخط مستقيم: أول كيلومترات بتنزّله بسرعة، وبعدين النزول بيهدى.",
          "Numbers from the standard-atmosphere model: 101.3 kPa and 15 °C at sea level, cooling about 6.5 °C per kilometre climbed. Notice the pressure does not fall in a straight line: the first kilometres drop it fast, then the fall eases off.")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — Boyle's piston (constant temperature).
// ------------------------------------------------------------------
function BoylePiston({ lang, onVolume }: {
  lang: Lang;
  onVolume: (v: number) => void;
}) {
  const [pressure, setPressure] = useState(100);
  const volume = boyleVolume(pressure);

  const pick = (p: number) => {
    setPressure(p);
    onVolume(boyleVolume(p));
  };

  // Syringe geometry: barrel from x=60..300, gas fills from the
  // left wall to the piston face; width ∝ volume (max 4 L).
  const W = 360;
  const H = 150;
  const barrelX = 56;
  const barrelW = 248;
  const gasW = (volume / 4) * barrelW;
  const pistonX = barrelX + gasW;
  // Particle dots: fixed count, spread over the gas region.
  const particles = useMemo(() => {
    const pts: { x: number; y: number }[] = [];
    let seed = 42;
    const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (let i = 0; i < 36; i++) pts.push({ x: rand(), y: rand() });
    return pts;
  }, []);

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Gauge className="h-5 w-5 text-accent" />
        {L(lang, "محطة مكبس بويل", "Boyle's piston station")}
        <span className="ms-auto text-sm font-bold text-dim" dir="ltr">P₁V₁ = P₂V₂</span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "غاز محبوس في سرنجة وحرارته ثابتة. اضغط المكبس فالضغط يعلى والحجم يصغر، أو خفّف الضغط فالغاز يتمدد — وفي الحالتين حاصل ضرب الضغط في الحجم ثابت دائمًا: ده قانون بويل. جرّب تضاعف الضغط وشوف الحجم بيبقى النص بالظبط.",
          "Gas sealed in a syringe at constant temperature. Push the piston and the pressure rises as the volume shrinks; ease off and the gas expands — either way pressure × volume stays constant: that is Boyle's law. Try doubling the pressure and watch the volume become exactly half.")}
      </p>

      <div dir="ltr" className="mt-3 overflow-hidden rounded-2xl border border-line" style={{ background: "var(--bg)" }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img"
          aria-label={L(lang, "سرنجة فيها غاز ومكبس بيضغطه", "A syringe of gas with a piston squeezing it")}>
          {/* barrel */}
          <rect x={barrelX} y="42" width={barrelW} height="66" rx="8" fill="none" stroke="var(--dim)" strokeWidth="3" />
          {/* gas */}
          <rect x={barrelX + 3} y="45" width={Math.max(gasW - 3, 4)} height="60" rx="6" fill="#7fb6d9" opacity="0.45" />
          {particles.map((pt, i) => (
            <circle key={i} cx={barrelX + 8 + pt.x * Math.max(gasW - 16, 4)} cy={52 + pt.y * 46} r="3.2" fill="#2e6ea6" />
          ))}
          {/* piston + rod + handle */}
          <rect x={pistonX} y="40" width="12" height="70" rx="3" fill="#8a5a33" />
          <rect x={pistonX + 12} y="68" width={W - pistonX - 34} height="14" fill="#b07a45" />
          <rect x={W - 22} y="50" width="10" height="50" rx="4" fill="#8a5a33" />
          {/* nozzle */}
          <path d={`M ${barrelX} 62 L 30 70 L 30 80 L ${barrelX} 88 Z`} fill="var(--dim)" />
          <g fontSize="12" fontWeight="800" fill="var(--text)">
            <text x={barrelX + 6} y="30">{L(lang, "الغاز", "Gas")}</text>
            <text x={Math.min(pistonX, W - 70)} y="30">{L(lang, "المكبس", "Piston")}</text>
          </g>
        </svg>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-black text-ink">{L(lang, "ضغط الغاز", "Gas pressure")}</span>
          <span className="font-display text-sm font-black text-ink">{fmtNum(lang, pressure)} {L(lang, "كيلوباسكال", "kPa")}</span>
        </div>
        <input type="range" min={50} max={300} step={5} value={pressure}
          aria-label={L(lang, "ضغط الغاز بالكيلوباسكال", "Gas pressure in kilopascals")}
          onChange={(e) => pick(Number(e.target.value))}
          className="mt-1 w-full accent-[var(--accent)]" />
      </div>

      <div className="mt-2 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--bg)" }}>
          <p className="font-display text-lg font-black text-ink">{fmtNum(lang, pressure)} {L(lang, "كيلوباسكال", "kPa")}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "الضغط P", "pressure P")}</p>
        </div>
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--bg)" }}>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, volume, 2)} {L(lang, "لتر", "L")}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "الحجم V", "volume V")}</p>
        </div>
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--gold-soft)" }}>
          <p className="font-display text-lg font-black text-ink">{fmtNum(lang, Math.round(pressure * volume))}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "P × V — ثابت دائمًا", "P × V — always constant")}</p>
        </div>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, "الغاز بدأ ٢ لتر عند ١٠٠ كيلوباسكال، فحاصل الضرب ٢٠٠. عند ٢٠٠ كيلوباسكال الحجم لتر واحد، وعند ٥٠ كيلوباسكال ٤ لتر — الضغط والحجم عكس بعض تمامًا طول ما الحرارة ثابتة وكمية الغاز ما بتتغيرش.",
          "The gas started at 2 L and 100 kPa, so the product is 200. At 200 kPa the volume is 1 L; at 50 kPa it is 4 L — pressure and volume are exact inverses as long as temperature and the amount of gas stay fixed.")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 3 — Charles's heater (constant pressure).
// ------------------------------------------------------------------
function CharlesHeater({ lang, onTemp }: {
  lang: Lang;
  onTemp: (tempC: number) => void;
}) {
  const [tempC, setTempC] = useState(15);
  const volume = charlesVolume(tempC);
  const kelvin = tempC + 273.15;

  const pick = (tc: number) => {
    setTempC(tc);
    onTemp(tc);
  };

  const W = 360;
  const H = 190;
  // Balloon radius from volume (2 L at 15 °C → r 34).
  const r = 34 * Math.cbrt(volume / 2);
  const cx = 180;
  const cy = 84;
  const hot = tempC > 60;
  const cold = tempC < -10;

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Thermometer className="h-5 w-5 text-accent" />
        {L(lang, "محطة تسخين شارل", "Charles's heating station")}
        <span className="ms-auto text-sm font-bold text-dim" dir="ltr">V ∝ T (K)</span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "بالون ضغطه ثابت (مفتوح على الهواء بره). سخّنه فجزيئاته تتحرك أسرع وتدفع جدرانه لبره فيكبر، وبرّده فينكمش — والحجم بيتناسب مع الحرارة المطلقة بالكلفن، مش بالمئوي: ده قانون شارل. جرّب تنزّل الحرارة لصفر مئوي وشوف إن الحجم ما بقاش صفر.",
          "A balloon at constant pressure (open to the outside air). Heat it and its molecules move faster, pushing the walls out so it grows; cool it and it shrinks — and the volume is proportional to the absolute temperature in kelvin, not Celsius: that is Charles's law. Try dropping to 0 °C and see the volume is nowhere near zero.")}
      </p>

      <div dir="ltr" className="mt-3 overflow-hidden rounded-2xl border border-line" style={{ background: "var(--bg)" }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img"
          aria-label={L(lang, "بالون فوق موقد بيكبر مع التسخين وينكمش مع التبريد", "A balloon over a burner, growing when heated and shrinking when cooled")}>
          {/* balloon */}
          <ellipse cx={cx} cy={cy} rx={r} ry={r * 1.12} fill={cold ? "#5b8fc9" : "#d64545"} />
          <ellipse cx={cx - r * 0.35} cy={cy - r * 0.4} rx={r * 0.28} ry={r * 0.42} fill="#ffffff" opacity="0.35" />
          <path d={`M ${cx - 6} ${cy + r * 1.12} L ${cx} ${cy + r * 1.12 + 10} L ${cx + 6} ${cy + r * 1.12} Z`} fill={cold ? "#3d6ea5" : "#b03535"} />
          {/* burner / freezer */}
          {hot && (
            <g>
              <path d={`M ${cx - 16} 172 Q ${cx - 8} 146 ${cx} 160 Q ${cx + 6} 140 ${cx + 14} 158 Q ${cx + 20} 166 ${cx + 16} 172 Z`} fill="#e07b2a" />
              <path d={`M ${cx - 8} 172 Q ${cx - 3} 156 ${cx + 2} 164 Q ${cx + 8} 158 ${cx + 9} 172 Z`} fill="#f2c14e" />
            </g>
          )}
          {cold && (
            <g stroke="#5b8fc9" strokeWidth="3" strokeLinecap="round">
              <line x1={cx - 14} y1="158" x2={cx + 14} y2="158" />
              <line x1={cx} y1="146" x2={cx} y2="170" />
              <line x1={cx - 10} y1="149" x2={cx + 10} y2="167" />
              <line x1={cx + 10} y1="149" x2={cx - 10} y2="167" />
            </g>
          )}
          <rect x={cx - 34} y="174" width="68" height="8" rx="4" fill="var(--dim)" />
          <g fontSize="12" fontWeight="800" fill="var(--text)">
            <text x="14" y="30">{hot ? L(lang, "تسخين", "Heating") : cold ? L(lang, "تبريد", "Cooling") : L(lang, "حرارة الغرفة", "Room temperature")}</text>
          </g>
        </svg>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-black text-ink flex items-center gap-1">
            {tempC >= 60 ? <Flame className="h-4 w-4" style={{ color: "#e07b2a" }} /> : tempC <= -10 ? <Snowflake className="h-4 w-4" style={{ color: "#5b8fc9" }} /> : null}
            {L(lang, "حرارة الغاز", "Gas temperature")}
          </span>
          <span className="font-display text-sm font-black text-ink">
            {tempC >= 0 ? "" : "−"}{fmtNum(lang, Math.abs(tempC))}°{L(lang, "م", "C")}
          </span>
        </div>
        <input type="range" min={-50} max={150} step={5} value={tempC}
          aria-label={L(lang, "حرارة الغاز بالدرجة المئوية", "Gas temperature in degrees Celsius")}
          onChange={(e) => pick(Number(e.target.value))}
          className="mt-1 w-full accent-[var(--accent)]" />
      </div>

      <div className="mt-2 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--bg)" }}>
          <p className="font-display text-lg font-black text-ink">{tempC >= 0 ? "" : "−"}{fmtNum(lang, Math.abs(tempC))}°{L(lang, "م", "C")}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "الحرارة بالمئوي", "temperature in Celsius")}</p>
        </div>
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--bg)" }}>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, kelvin, 0)} {L(lang, "كلفن", "K")}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "الحرارة المطلقة", "absolute temperature")}</p>
        </div>
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--gold-soft)" }}>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, volume, 2)} {L(lang, "لتر", "L")}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "حجم البالون", "balloon volume")}</p>
        </div>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, "البالون بدأ ٢ لتر عند ١٥° مئوية (٢٨٨ كلفن). عشان الحجم يتضاعف لازم الحرارة المطلقة تتضاعف: ٥٧٦ كلفن يعني ٣٠٣° مئوية — مش ٣٠°! وعند الصفر المطلق (−٢٧٣° مئوية) الحجم نظريًا بيروح لصفر، وعشان كده الكلفن بيبدأ من هناك.",
          "The balloon started at 2 L and 15 °C (288 K). To double the volume the absolute temperature must double: 576 K, which is 303 °C — not 30 °C! At absolute zero (−273 °C) the volume would theoretically vanish, which is why kelvin starts there.")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 4 — learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bodyAr: string; bodyEn: string }[] = [
  {
    ar: "إيه هو ضغط الهواء؟", en: "What is air pressure?",
    bodyAr: "الهواء له وزن، وعمود الهواء اللي فوق راسك لحد آخر الغلاف الجوي بيضغط عليك بقوة كبيرة: حوالي ١٠١ كيلوباسكال عند سطح البحر، يعني حوالي ١٠ أطنان على جسمك كله! ما بنحسش بيها لأن ضغط الهواء والسوائل جوه جسمنا بيوازنها من جوه. الضغط بيقاس بالباسكال (نيوتن على المتر المربع)، والضغط الجوي الواحد = ١٠١٫٣ كيلوباسكال.",
    bodyEn: "Air has weight, and the column of air above your head up to the top of the atmosphere presses on you hard: about 101 kPa at sea level, roughly 10 tonnes over your whole body! We do not feel it because the air and fluids inside us push back equally. Pressure is measured in pascals (newtons per square metre), and one atmosphere = 101.3 kPa.",
  },
  {
    ar: "الضغط والارتفاع", en: "Pressure and altitude",
    bodyAr: "كل ما تطلع، عمود الهواء فوقك بيقصر فالضغط بيقل — ومش بخط مستقيم، لأن الهواء نفسه بيبقى أخف وأقل كثافة فوق. عند قمة جبل موسى (٢٢٨٥ متر) الضغط حوالي ٧٦ كيلوباسكال، وعند إفرست (٨٨٤٩ متر) حوالي ٣١ كيلوباسكال بس — أقل من تلت ضغط سطح البحر — وعشان كده المتسلقين بيحتاجوا أكسجين إضافي. ونص كتلة الهواء كله موجودة في أول ٥٫٥ كيلومتر.",
    bodyEn: "The higher you climb, the shorter the air column above you and the lower the pressure — and not in a straight line, because the air itself gets thinner up there. On Mount Sinai (2,285 m) pressure is about 76 kPa; on Everest (8,849 m) only about 31 kPa — under a third of sea level — which is why climbers need extra oxygen. Half of all the air's mass sits in the first 5.5 km.",
  },
  {
    ar: "قانون بويل", en: "Boyle's law",
    bodyAr: "عند ثبات الحرارة وكمية الغاز، الضغط والحجم عكس بعض: P₁V₁ = P₂V₂. ضاعف الضغط يبقى الحجم النص، وقلّل الضغط للنص يبقى الحجم الضعف. التفسير: نفس عدد الجزيئات في حجم أصغر يعني خبطات أكتر على الجدران في نفس الوقت، فالضغط يعلى. القانون ده هو اللي بيخلي البالون يكبر وهو طالع، والفقاعة تكبر وهي طالعة في المية.",
    bodyEn: "At constant temperature and amount of gas, pressure and volume are inverses: P₁V₁ = P₂V₂. Double the pressure and the volume halves; halve the pressure and it doubles. The reason: the same number of molecules in a smaller space means more wall collisions per second, so pressure rises. This law is why a balloon swells as it climbs and a bubble grows as it rises through water.",
  },
  {
    ar: "قانون شارل والكلفن", en: "Charles's law and kelvin",
    bodyAr: "عند ثبات الضغط، حجم الغاز بيتناسب مع حرارته المطلقة: V₁/T₁ = V₂/T₂، والحرارة لازم تكون بالكلفن (المئوي + ٢٧٣). التسخين بيخلي الجزيئات أسرع فتدفع الجدران لبره. وده سر البالون الهوائي السخن: الهواء السخن جوه البالون بيتمدد وجزء منه بيهرب، فكثافته تقل عن الهواء البارد بره فيطفو لفوق.",
    bodyEn: "At constant pressure, a gas's volume is proportional to its absolute temperature: V₁/T₁ = V₂/T₂, with temperature in kelvin (Celsius + 273). Heating makes molecules faster so they push the walls out. That is the secret of the hot-air balloon: the heated air expands, some escapes, its density drops below the cold outside air, and it floats up.",
  },
  {
    ar: "ودانك وكيس الشيبسي", en: "Your ears and the chip bag",
    bodyAr: "لما تطلع جبل أو طيارة تقلع، الضغط بره ودنك بيقل أسرع من الضغط جوه الأذن الوسطى، فطبلة الودن بتتنفخ لبره وتحس بفرقعة — البلع أو التثاؤب بيفتح قناة استاكيوس ويعادل الضغط. ونفس الحكاية مع كيس الشيبسي المقفول على ارتفاع عالي: الهواء اللي جواه بيتمدد والكيس يتنفخ زي البالونة، وعلى قمة جبل ممكن ينفجر.",
    bodyEn: "Climbing a mountain or taking off, the pressure outside your ear falls faster than inside the middle ear, so the eardrum bulges outward and pops — swallowing or yawning opens the Eustachian tube and equalises it. The same happens to a chip bag sealed at altitude: the air inside expands and the bag puffs up like a balloon, and on a high summit it can burst.",
  },
  {
    ar: "البارومتر والطقس", en: "Barometers and weather",
    bodyAr: "توريشيلي اخترع البارومتر سنة ١٦٤٣ بأنبوبة زئبق: الضغط الجوي بيرفع عمود زئبق ارتفاعه ٧٦ سم عند سطح البحر. والضغط بيتنبأ بالطقس: الضغط العالي غالبًا يعني جو صافي ومستقر، والضغط المنخفض يعني غيوم ومطر جاي — عشان كده نشرات الطقس بتتكلم عن «منخفض جوي» و«مرتفع جوي». والطيارات بتقيس ارتفاعها بالضغط نفسه (الألتيميتر).",
    bodyEn: "Torricelli invented the barometer in 1643 with a mercury tube: air pressure holds up a 76 cm mercury column at sea level. Pressure also forecasts weather: high pressure usually means clear, settled skies, low pressure means clouds and rain on the way — hence 'low-pressure system' in forecasts. Aircraft even measure their altitude from pressure itself (the altimeter).",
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
// Station 5 — the final quiz (8 questions, numbers computed).
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const withAnswer = (right: QuizOption, wrongs: QuizOption[]): { options: QuizOption[]; answer: number } => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    return { options, answer: options.indexOf(right) };
  };
  const kpa = (n: number): QuizOption => ({ ar: `حوالي ${fmtDec("ar", n, 0)} كيلوباسكال`, en: `about ${n.toFixed(0)} kPa` });
  const litres = (n: number): QuizOption => ({ ar: `${fmtDec("ar", n, 2)} لتر`, en: `${n.toFixed(2)} L` });

  // 1) Boyle computed.
  {
    const starts: [number, number][] = [[100, 200], [100, 250], [150, 300], [80, 200]];
    const [p1, p2] = starts[Math.floor(Math.random() * starts.length)] as [number, number];
    const v1 = boyleVolume(p1);
    const v2 = boyleVolume(p2);
    const { options, answer } = withAnswer(litres(v2), [litres(v1), litres(v2 * 2), litres(v1 * (p2 / p1))]);
    qs.push({
      textAr: `غاز حجمه ${fmtDec("ar", v1, 2)} لتر عند ضغط ${fmtNum("ar", p1)} كيلوباسكال. لو ضغطناه لـ${fmtNum("ar", p2)} كيلوباسكال والحرارة ثابتة، حجمه يبقى كام؟`,
      textEn: `A gas is ${v1.toFixed(2)} L at ${p1} kPa. Squeezed to ${p2} kPa at constant temperature, what is its volume?`,
      options, answer,
    });
  }
  // 2) Charles computed.
  {
    const temps: [number, number][] = [[15, 150], [27, 127], [0, 273], [15, -50]];
    const [t1, t2] = temps[Math.floor(Math.random() * temps.length)] as [number, number];
    const v1 = charlesVolume(t1);
    const v2 = 2 * ((t2 + 273.15) / 288.15) * (v1 / charlesVolume(t1));
    const wrongCelsius = t1 > 0 && t2 > 0 ? v1 * (t2 / t1) : v1 * 0.5;
    const { options, answer } = withAnswer(litres(v2), [litres(v1), litres(wrongCelsius), litres(v2 * 1.5)]);
    qs.push({
      textAr: `بالون حجمه ${fmtDec("ar", v1, 2)} لتر عند ${fmtNum("ar", t1)}° مئوية. لو سخّناه أو برّدناه لـ${fmtNum("ar", t2)}° مئوية والضغط ثابت، حجمه يبقى حوالي كام؟ (افتكر الكلفن!)`,
      textEn: `A balloon is ${v1.toFixed(2)} L at ${t1} °C. Heated or cooled to ${t2} °C at constant pressure, about what is its volume? (Remember kelvin!)`,
      options, answer,
    });
  }
  // 3) Pressure at altitude computed.
  {
    const heights = [2285, 5000, 8849, 10000];
    const h = heights[Math.floor(Math.random() * heights.length)] as number;
    const p = pressureAt(h);
    const { options, answer } = withAnswer(kpa(p), [kpa(P0), kpa(p * 1.6), kpa(p * 0.5)]);
    qs.push({
      textAr: `الضغط الجوي عند ارتفاع ${fmtNum("ar", h)} متر عن سطح البحر حوالي كام؟ (عند سطح البحر ١٠١ كيلوباسكال)`,
      textEn: `About what is the air pressure at ${h.toLocaleString("en-US")} m above sea level? (101 kPa at sea level)`,
      options, answer,
    });
  }
  // 4) Why the balloon swells climbing.
  {
    const { options, answer } = withAnswer(
      { ar: "لأن الضغط بره بيقل فالهواء اللي جوه يتمدد", en: "Because the outside pressure falls, so the air inside expands" },
      [
        { ar: "لأن الجاذبية بتقل فالبالون بيخف", en: "Because gravity weakens and the balloon gets lighter" },
        { ar: "لأن الهواء فوق أسخن من تحت", en: "Because the air up high is hotter" },
        { ar: "لأن الرياح بتنفخه", en: "Because the wind inflates it" },
      ],
    );
    qs.push({
      textAr: "ليه البالون بيكبر كل ما يطلع لفوق؟",
      textEn: "Why does a balloon grow as it climbs?",
      options, answer,
    });
  }
  // 5) Kelvin conversion.
  {
    const cs = [0, 25, 100, -50];
    const c = cs[Math.floor(Math.random() * cs.length)] as number;
    const k = (n: number): QuizOption => ({ ar: `${fmtNum("ar", n)} كلفن`, en: `${n} K` });
    const { options, answer } = withAnswer(k(Math.round(c + 273)), [k(c), k(Math.round(c + 100)), k(Math.round(273 - c))]);
    qs.push({
      textAr: `حرارة ${fmtNum("ar", c)}° مئوية تساوي كام بالكلفن؟`,
      textEn: `What is ${c} °C in kelvin?`,
      options, answer,
    });
  }
  // 6) Temperature lapse computed.
  {
    const kms = [2, 3, 4, 6];
    const km = kms[Math.floor(Math.random() * kms.length)] as number;
    const temp = tempAt(km * 1000);
    const deg = (n: number): QuizOption => ({ ar: `حوالي ${n >= 0 ? "" : "−"}${fmtDec("ar", Math.abs(n), 0)}° مئوية`, en: `about ${n.toFixed(0)} °C` });
    const { options, answer } = withAnswer(deg(temp), [deg(15), deg(temp - 13), deg(15 + 6.5 * km)]);
    qs.push({
      textAr: `حرارة الهواء عند سطح البحر ١٥° مئوية وبتنزل ٦٫٥ درجات كل كيلومتر. على ارتفاع ${fmtNum("ar", km)} كيلومتر الحرارة حوالي كام؟`,
      textEn: `Air is 15 °C at sea level and cools 6.5 °C per kilometre. About what is the temperature at ${km} km up?`,
      options, answer,
    });
  }
  // 7) Ears popping.
  {
    const { options, answer } = withAnswer(
      { ar: "الضغط بره الودن قل أسرع من الضغط جواها", en: "The pressure outside the ear fell faster than inside it" },
      [
        { ar: "الهواء فوق مفيهوش أكسجين", en: "There is no oxygen in the air up high" },
        { ar: "صوت محرك الطيارة عالي", en: "The aircraft engine is loud" },
        { ar: "الحرارة نزلت فجأة", en: "The temperature suddenly dropped" },
      ],
    );
    qs.push({
      textAr: "ليه ودانك بتفرقع لما الطيارة تقلع أو تطلع جبل؟",
      textEn: "Why do your ears pop when a plane takes off or you climb a mountain?",
      options, answer,
    });
  }
  // 8) Doubling volume by heating.
  {
    const { options, answer } = withAnswer(
      { ar: "لازم الحرارة المطلقة تتضاعف: من ٢٨٨ لـ٥٧٦ كلفن", en: "The absolute temperature must double: 288 K to 576 K" },
      [
        { ar: "تسخينه من ١٥° لـ٣٠° مئوية يكفي", en: "Heating from 15 °C to 30 °C is enough" },
        { ar: "تسخينه ١٠٠ درجة مئوية بالظبط", en: "Heating by exactly 100 °C" },
        { ar: "مستحيل الحجم يتضاعف بالتسخين", en: "Heating can never double the volume" },
      ],
    );
    qs.push({
      textAr: "بالون عند ١٥° مئوية (٢٨٨ كلفن) وضغطه ثابت. عشان حجمه يتضاعف بالتسخين لازم إيه؟",
      textEn: "A balloon at 15 °C (288 K) and constant pressure: to double its volume by heating, what must happen?",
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
      await api.recordChallengeResult({ token: token ?? undefined, kind: "airpressure", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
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
            {L(lang, "٨ أسئلة عن الضغط والارتفاع وقانوني بويل وشارل — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on pressure, altitude and the laws of Boyle and Charles — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Wind className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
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
export function AirPressureLabScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<AirStore>(() => loadStore());
  const [altitude, setAltitude] = useState(0);

  const update = (fn: (s: AirStore) => AirStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const onAltitude = (h: number) => {
    setAltitude(h);
    if (h >= 8000) update((s) => (s.climbedHigh ? s : { ...s, climbedHigh: true }));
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
          <Gauge className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر ضغط الهواء والبالون", "Air Pressure & Balloon Lab")}</span>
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
            {L(lang, "الهواء اللي حواليك بيضغط عليك بقوة ١٠ أطنان وإنت مش حاسس! طلّع بالون لحد قمة إفرست وشوفه بيكبر ٣ أضعاف، واضغط غازًا في مكبس بويل، وسخّن بالونًا بقانون شارل — واكتشف ليه ودانك بتفرقع وكيس الشيبسي بيتنفخ على الجبل. ٦ تحديات ووراهم شارة «خبير الضغط».",
              "The air around you presses on you with 10 tonnes of force and you never feel it! Take a balloon to Everest's summit and watch it triple, squeeze a gas in Boyle's piston, and heat a balloon by Charles's law — discovering why your ears pop and chip bags puff up on mountains. Six challenges guard the “Pressure Expert” badge.")}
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
              {L(lang, "شارة «خبير الضغط» — خلّصت التحديات الستة كلها!", "The “Pressure Expert” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <AltitudeBalloon lang={lang} altitude={altitude} onAltitude={onAltitude} />
        <BoylePiston lang={lang}
          onVolume={(v) => update((s) => ({
            ...s,
            compressed: s.compressed || v <= 0.8,
            expanded: s.expanded || v >= 3,
          }))} />
        <CharlesHeater lang={lang}
          onTemp={(tc) => { if (tc >= 120) update((s) => (s.heated ? s : { ...s, heated: true })); }} />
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
            {L(lang, "بالونات الطقس بتطلع لحد ٣٠ كيلومتر وحجمها بيكبر حوالي ١٠٠ مرة قبل ما تنفجر — وكل بالونة شايلة أجهزة بتقيس الضغط والحرارة وتبعتهم للأرض.",
              "Weather balloons climb to 30 km, swelling about 100-fold before they burst — each carrying instruments that measure pressure and temperature and radio them back to Earth.")}
          </p>
        </section>
      </div>
    </main>
  );
}
