// رحلة طبقات الأرض — the Earth-layers journey.
// (Batch queue #4 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Three stations on the real structure of the Earth, computed by
// the pure model in earthLayersModel.ts: (1) a descent probe —
// drag the depth from the surface to the centre (6,371 km) over a
// drawn cross-section and watch layer, temperature, pressure and
// density change, with a true-thickness scale bar; (2) the seismic
// evidence station — place a station at an angle from an
// earthquake and see whether P- and S-waves arrive, discovering
// the S-wave shadow that proves the outer core is liquid and the
// P-wave shadow from refraction through the core; (3) a guess-the-
// layer clue game. Six learn cards, six challenges and an
// 8-question final quiz paying real account points through
// recordChallengeResult (kind "earthlayers", 2 points per correct
// answer). Progress persists on the device; finishing all six
// challenges earns the «رحّالة باطن الأرض» badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Activity, Award, BookOpen, Check, ChevronLeft, ChevronRight, Flag,
Globe, GraduationCap, Lightbulb, Moon, RotateCcw, Sun, Target,
Thermometer, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
EARTH_RADIUS_KM, KOLA_KM, LAYERS, SUN_SURFACE_C, layerAtDepth,
layerById, layerThicknessKm, readingAtDepth, waveResult,
type LayerId, type WaveType,
} from "./earthLayersModel";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = Math.round(n).toLocaleString("en-US");
  return lang === "ar" ? arDigits(s).replace(/,/g, "٬") : s;
};
const fmtDec = (lang: Lang, n: number, digits = 1) => {
  const s = n.toFixed(digits);
  return lang === "ar" ? arDigits(s).replace(".", "٫") : s;
};
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);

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
// Layer names, colours and facts.
// ------------------------------------------------------------------
const LAYER_INFO: Record<
  LayerId,
  { ar: string; en: string; color: string; compAr: string; compEn: string; factAr: string; factEn: string }
> = {
  crust: {
    ar: "القشرة", en: "Crust", color: "#8a6d3b",
    compAr: "صخور سيليكات صلبة: جرانيت في القارات وبازلت تحت المحيطات",
    compEn: "Solid silicate rock: granite under continents, basalt under oceans",
    factAr: "سمكها ٥–١٠ كم تحت المحيطات و٣٠–٧٠ كم تحت القارات — أرقّ من قشرة التفاحة بالنسبة لحجمها. أعمق حفرة حفرها الإنسان (كولا) وصلت ١٢٫٢ كم فقط ولم تخترقها.",
    factEn: "Only 5–10 km thick under oceans and 30–70 km under continents — thinner, relative to size, than an apple's skin. The deepest hole humans ever drilled (Kola) reached just 12.2 km and never broke through it.",
  },
  mantle: {
    ar: "الوشاح", en: "Mantle", color: "#c2571b",
    compAr: "صخر البيريدوتيت الغني بالمغنيسيوم والحديد (أوليفين وبيروكسين)",
    compEn: "Peridotite rock rich in magnesium and iron (olivine and pyroxene)",
    factAr: "صلب لكنه ينساب ببطء شديد عبر ملايين السنين — هذه الحركة هي التي تحرّك الصفائح التكتونية فوقه. يمثّل نحو ٨٤٪ من حجم الأرض.",
    factEn: "Solid, yet it flows extremely slowly over millions of years — that creep is what moves the tectonic plates above it. It makes up about 84% of Earth's volume.",
  },
  outer: {
    ar: "اللب الخارجي", en: "Outer core", color: "#e08a00",
    compAr: "حديد ونيكل سائلان مع عناصر خفيفة (كبريت وأكسجين وسيليكون)",
    compEn: "Liquid iron and nickel with light elements (sulfur, oxygen, silicon)",
    factAr: "تيارات الحديد السائل المتحركة هنا تولّد المجال المغناطيسي للأرض — البوصلة تشير للشمال بفضل هذه الطبقة. وموجات S الزلزالية لا تستطيع عبوره لأنه سائل.",
    factEn: "Currents of moving liquid iron here generate Earth's magnetic field — your compass points north thanks to this layer. Seismic S-waves cannot cross it because it is liquid.",
  },
  inner: {
    ar: "اللب الداخلي", en: "Inner core", color: "#f2c230",
    compAr: "سبيكة حديد ونيكل صلبة رغم الحرارة الهائلة",
    compEn: "A solid iron–nickel alloy despite the enormous heat",
    factAr: "حرارته نحو ٦٠٠٠°م — أسخن من سطح الشمس (٥٥٠٠°م) — لكنه صلب لأن الضغط الهائل (٣٫٦ مليون ضغط جوي) يمنع ذراته من الانصهار. قطره نحو ٢٤٤٠ كم، بحجم القمر تقريبًا.",
    factEn: "About 6,000°C — hotter than the Sun's surface (5,500°C) — yet solid, because the immense pressure (3.6 million atmospheres) stops its atoms melting. Its diameter, about 2,440 km, is roughly the Moon's size.",
  },
};

const STATE_LABEL: Record<string, { ar: string; en: string }> = {
  solid: { ar: "صلبة", en: "Solid" },
  "solid-flowing": { ar: "صلبة تنساب ببطء", en: "Solid, slowly flowing" },
  liquid: { ar: "سائلة", en: "Liquid" },
};

// ------------------------------------------------------------------
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface EarthStore {
  layersVisited: string[];
  maxDepthKm: number;
  seismicFound: string[];
  cluesRight: number;
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-earthlayers-v1";
const EMPTY_STORE: EarthStore = {
  layersVisited: [],
  maxDepthKm: 0,
  seismicFound: [],
  cluesRight: 0,
  cardsRead: [],
  quizBest: 0,
};

function loadStore(): EarthStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<EarthStore>;
    const strs = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    const nums = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
    const num = (v: unknown) =>
      typeof v === "number" && Number.isFinite(v) ? v : 0;
    return {
      layersVisited: strs(p.layersVisited),
      maxDepthKm: num(p.maxDepthKm),
      seismicFound: strs(p.seismicFound),
      cluesRight: num(p.cluesRight),
      cardsRead: nums(p.cardsRead),
      quizBest: num(p.quizBest),
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: EarthStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

interface ChallengeDef {
  id: string;
  ar: string;
  en: string;
  done: (s: EarthStore) => boolean;
  progress: (s: EarthStore) => string;
}

const CHALLENGES: ChallengeDef[] = [
  {
    id: "layers",
    ar: "زُر الطبقات الأربع كلها بمسبار النزول",
    en: "Visit all four layers with the descent probe",
    done: (s) => s.layersVisited.length >= 4,
    progress: (s) => `${Math.min(s.layersVisited.length, 4)}/4`,
  },
  {
    id: "centre",
    ar: "انزل بالمسبار إلى اللب الداخلي (أعمق من ٥١٥٠ كم)",
    en: "Take the probe into the inner core (deeper than 5,150 km)",
    done: (s) => s.maxDepthKm > 5150,
    progress: (s) => `${Math.min(Math.round(s.maxDepthKm), 6371)}/6371`,
  },
  {
    id: "seismic",
    ar: "اكتشف ظل موجات S وظل موجات P ووصول P عبر اللب",
    en: "Discover the S shadow, the P shadow and P arriving through the core",
    done: (s) => s.seismicFound.length >= 3,
    progress: (s) => `${Math.min(s.seismicFound.length, 3)}/3`,
  },
  {
    id: "clues",
    ar: "خمّن الطبقة صح ٦ مرات من الأدلة",
    en: "Guess the layer correctly 6 times from the clues",
    done: (s) => s.cluesRight >= 6,
    progress: (s) => `${Math.min(s.cluesRight, 6)}/6`,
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
function StationShell({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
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

function Readout({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-bg px-3 py-2 text-center">
      <p className="text-xs font-bold text-dim">{label}</p>
      <p className="mt-0.5 font-display text-base font-black text-ink">{value}</p>
    </div>
  );
}

// ------------------------------------------------------------------
// Station 1 — the descent probe.
// ------------------------------------------------------------------
function DescentProbe({
  lang,
  onVisit,
}: {
  lang: Lang;
  onVisit: (layer: LayerId, depthKm: number) => void;
}) {
  const [depth, setDepth] = useState(0);
  const reading = readingAtDepth(depth);
  const info = LAYER_INFO[reading.layer.id];

  const go = (d: number) => {
    const clamped = Math.min(EARTH_RADIUS_KM, Math.max(0, Math.round(d)));
    setDepth(clamped);
    onVisit(layerAtDepth(clamped).id, clamped);
  };

  // Exaggerated cross-section radii (crust visible); probe marker
  // travels the vertical radius by true depth fraction.
  const R = 92;
  const radii: Record<LayerId, number> = {
    crust: R, mantle: R - 7, outer: 52, inner: 30,
  };
  const probeY = 100 - R + (depth / EARTH_RADIUS_KM) * R;

  return (
    <StationShell
      icon={<Globe className="h-5 w-5" />}
      title={L(lang, "مسبار النزول إلى مركز الأرض", "Descent Probe to Earth's Centre")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "حرّك المسبار من السطح لمركز الأرض (٦٣٧١ كم) أو اضغط أي طبقة في الرسم. الحرارة والضغط والكثافة قيم تقريبية من نماذج باطن الأرض — لم يصل إنسان أبعد من ١٢٫٢ كم، وكل ما تحت ذلك عرفناه من الموجات الزلزالية.",
          "Move the probe from the surface to Earth's centre (6,371 km), or tap any layer in the drawing. Temperature, pressure and density are approximate model values — no human has gone beyond 12.2 km; everything below was learned from seismic waves.",
        )}
      </p>

      <div className="mt-3 flex items-center gap-3">
        <svg
          viewBox="0 0 200 200"
          className="h-44 w-44 shrink-0"
          role="img"
          aria-label={L(lang, "مقطع في طبقات الأرض", "Cross-section of Earth's layers")}
        >
          {(["crust", "mantle", "outer", "inner"] as LayerId[]).map((id) => (
            <circle
              key={id}
              cx={100}
              cy={100}
              r={radii[id]}
              fill={LAYER_INFO[id].color}
              opacity={reading.layer.id === id ? 1 : 0.55}
              stroke="var(--surface)"
              strokeWidth={1.5}
              onClick={() => {
                const l = layerById(id);
                go(Math.round((l.topKm + l.bottomKm) / 2));
              }}
              style={{ cursor: "pointer" }}
            >
              <title>{L(lang, LAYER_INFO[id].ar, LAYER_INFO[id].en)}</title>
            </circle>
          ))}
          <line x1={100} y1={100 - R} x2={100} y2={100} stroke="var(--surface)" strokeWidth={1} strokeDasharray="3 3" opacity={0.7} />
          <circle cx={100} cy={probeY} r={5} fill="#fff" stroke="var(--accent)" strokeWidth={2.5} />
        </svg>
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl font-black" style={{ color: info.color }}>
            {L(lang, info.ar, info.en)}
          </p>
          <p className="mt-1 text-sm font-bold text-ink">
            {L(
              lang,
              `من ${fmtNum(lang, reading.layer.topKm)} إلى ${fmtNum(lang, reading.layer.bottomKm)} كم · ${STATE_LABEL[reading.layer.state]?.ar ?? ""}`,
              `${fmtNum(lang, reading.layer.topKm)}–${fmtNum(lang, reading.layer.bottomKm)} km · ${STATE_LABEL[reading.layer.state]?.en ?? ""}`,
            )}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-dim">
            {L(lang, info.compAr, info.compEn)}
          </p>
        </div>
      </div>

      <label className="mt-3 block text-sm font-bold text-ink" htmlFor="earth-depth">
        {L(lang, `العمق: ${fmtNum(lang, depth)} كم`, `Depth: ${fmtNum(lang, depth)} km`)}
      </label>
      <input
        id="earth-depth"
        type="range"
        min={0}
        max={EARTH_RADIUS_KM}
        step={1}
        value={depth}
        onChange={(e) => go(Number(e.target.value))}
        className="mt-1 w-full accent-[var(--accent)]"
        aria-label={L(lang, "عمق المسبار بالكيلومتر", "Probe depth in kilometres")}
      />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {LAYERS.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => go(Math.round((l.topKm + l.bottomKm) / 2))}
            aria-pressed={reading.layer.id === l.id}
            className="min-h-10 flex-1 rounded-full border-2 px-2 font-display text-sm font-bold text-ink"
            style={{
              borderColor: reading.layer.id === l.id ? LAYER_INFO[l.id].color : "var(--border)",
              background: reading.layer.id === l.id ? "var(--accent-soft)" : "var(--bg)",
            }}
          >
            {L(lang, LAYER_INFO[l.id].ar, LAYER_INFO[l.id].en)}
          </button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Readout
          label={L(lang, "الحرارة تقريبًا", "Temperature ≈")}
          value={`${fmtNum(lang, reading.tempC)}°${L(lang, "م", "C")}`}
        />
        <Readout
          label={L(lang, "الضغط", "Pressure")}
          value={`${fmtDec(lang, reading.pressureGPa, reading.pressureGPa < 10 ? 1 : 0)} ${L(lang, "جيجا باسكال", "GPa")}`}
        />
        <Readout
          label={L(lang, "الكثافة", "Density")}
          value={`${fmtDec(lang, reading.density)} ${L(lang, "جم/سم³", "g/cm³")}`}
        />
      </div>
      <p className="mt-2 text-sm leading-relaxed text-dim" role="status">
        {depth === 0
          ? L(lang, "أنت على السطح. انزل بالمسبار ولاحظ كيف تقفز الكثافة عند حدود اللب.", "You are on the surface. Descend and watch the density jump at the core boundary.")
          : reading.pressureAtm >= 1000
            ? L(
                lang,
                `الضغط هنا يعادل نحو ${fmtNum(lang, reading.pressureAtm)} ضغطًا جويًا${reading.tempC > SUN_SURFACE_C ? "، والحرارة أعلى من سطح الشمس" : ""}.`,
                `Pressure here is about ${fmtNum(lang, reading.pressureAtm)} atmospheres${reading.tempC > SUN_SURFACE_C ? ", and it is hotter than the Sun's surface" : ""}.`,
              )
            : L(lang, info.factAr, info.factEn)}
      </p>

      {/* True-thickness scale bar */}
      <p className="mt-4 text-sm font-bold text-ink">
        {L(lang, "السمك الحقيقي لكل طبقة (بالمقياس)", "True thickness of each layer (to scale)")}
      </p>
      <div className="mt-2 flex flex-col gap-1.5" dir="ltr">
        {LAYERS.map((l) => (
          <div key={l.id} className="flex items-center gap-2">
            <span className="w-24 shrink-0 text-end text-xs font-bold text-dim">
              {L(lang, LAYER_INFO[l.id].ar, LAYER_INFO[l.id].en)}
            </span>
            <span
              className="h-3.5 rounded-full"
              style={{
                width: `${Math.max(1.2, (layerThicknessKm(l) / 2855) * 62)}%`,
                background: LAYER_INFO[l.id].color,
              }}
            />
            <span className="text-xs font-bold text-ink">
              {fmtNum(lang, layerThicknessKm(l))} {L(lang, "كم", "km")}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(
          lang,
          `القشرة (${fmtNum(lang, 35)} كم في المتوسط) تكاد لا تُرى بالمقياس الحقيقي، وأعمق حفرة بشرية ${fmtDec(lang, KOLA_KM)} كم — أي أننا لم نخدش السطح حتى.`,
          `The crust (${fmtNum(lang, 35)} km on average) is nearly invisible at true scale, and the deepest human hole is ${fmtDec(lang, KOLA_KM)} km — we have barely scratched the surface.`,
        )}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2 — seismic evidence.
// ------------------------------------------------------------------
function SeismicStation({
  lang,
  onDiscover,
}: {
  lang: Lang;
  onDiscover: (key: string) => void;
}) {
  const [wave, setWave] = useState<WaveType>("S");
  const [angle, setAngle] = useState(60);
  const result = waveResult(wave, angle);

  const apply = (w: WaveType, a: number) => {
    setWave(w);
    setAngle(a);
    const r = waveResult(w, a);
    if (r !== "arrives") onDiscover(r);
  };

  // Station position on the drawn Earth: epicentre at top,
  // station at `angle` degrees around the circle.
  const rad = ((angle - 90) * Math.PI) / 180;
  const sx = 100 + 88 * Math.cos(rad);
  const sy = 100 + 88 * Math.sin(rad);
  const blocked = result === "s-shadow" || result === "p-shadow";

  const explain =
    result === "arrives"
      ? wave === "S"
        ? L(lang, "موجات S وصلت: طريقها كله في صخور صلبة (القشرة والوشاح)، والموجات الثانوية لا تنتقل إلا في المواد الصلبة.", "The S-waves arrived: their whole path is through solid rock (crust and mantle), and secondary waves travel only through solids.")
        : L(lang, "موجات P وصلت عبر الوشاح الصلب. موجات P أسرع من S وتصل أولًا دائمًا — لذلك اسمها «الأولية».", "The P-waves arrived through the solid mantle. P-waves are faster than S and always arrive first — hence “primary”.")
      : result === "s-shadow"
        ? L(lang, "موجات S لم تصل أبدًا! الطريق يمر باللب الخارجي السائل، وموجات S لا تعبر السوائل. هذا «ظل موجات S» هو الدليل الذي أثبت أن اللب الخارجي سائل.", "The S-waves never arrived! The path crosses the liquid outer core, and S-waves cannot pass through liquids. This “S-wave shadow” is the evidence that proved the outer core is liquid.")
        : result === "p-shadow"
          ? L(lang, "موجات P لم تصل هنا: عند دخولها اللب تنكسر (تنحني) بشدة لأن سرعتها تتغير فجأة، فتترك منطقة ظل بين ١٠٣° و١٤٣° تقريبًا. وجود الظل نفسه دليل على حدّ حاد عند عمق ٢٨٩٠ كم.", "P-waves did not arrive here: entering the core they refract (bend) sharply as their speed suddenly changes, leaving a shadow zone roughly between 103° and 143°. The shadow itself proves a sharp boundary at 2,890 km depth.")
          : L(lang, "موجات P وصلت بعد عبورها اللب كله! انكسارها داخل اللب يوجّهها لهذه المنطقة البعيدة — ومن أزمنة وصولها عرف العلماء حجم اللب وأن داخله جزءًا صلبًا.", "P-waves arrived after crossing the whole core! Refraction inside the core bends them into this far region — and from their arrival times scientists worked out the core's size and that its centre is solid.");

  return (
    <StationShell
      icon={<Activity className="h-5 w-5" />}
      title={L(lang, "الدليل الزلزالي: كيف عرفنا؟", "Seismic Evidence: How Do We Know?")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "زلزال عند أعلى الأرض، ومحطة رصد على بُعد زاوية منه. اختر نوع الموجة وحرّك المحطة: هل تصل الموجة؟ جرّب موجات S بعد ١٠٣° وموجات P بين ١٠٣° و١٤٣° وبعدها.",
          "An earthquake at the top of the Earth and a recording station at an angle from it. Pick a wave type and move the station: does the wave arrive? Try S beyond 103°, and P between 103° and 143° and beyond.",
        )}
      </p>

      <div className="mt-3 flex items-center gap-3">
        <svg
          viewBox="0 0 200 200"
          className="h-44 w-44 shrink-0"
          role="img"
          aria-label={L(lang, "موجات زلزالية تعبر طبقات الأرض", "Seismic waves crossing Earth's layers")}
        >
          <circle cx={100} cy={100} r={92} fill={LAYER_INFO.crust.color} opacity={0.55} />
          <circle cx={100} cy={100} r={85} fill={LAYER_INFO.mantle.color} opacity={0.75} />
          <circle cx={100} cy={100} r={52} fill={LAYER_INFO.outer.color} opacity={0.9} />
          <circle cx={100} cy={100} r={30} fill={LAYER_INFO.inner.color} />
          <line
            x1={100} y1={8} x2={sx} y2={sy}
            stroke={blocked ? "var(--bad)" : "var(--good)"}
            strokeWidth={2.5}
            strokeDasharray={blocked ? "5 4" : undefined}
          />
          <circle cx={100} cy={8} r={6} fill="var(--bad)" stroke="#fff" strokeWidth={2} />
          <circle cx={sx} cy={sy} r={6} fill="var(--accent)" stroke="#fff" strokeWidth={2} />
        </svg>
        <div className="min-w-0 flex-1">
          <div className="flex gap-1.5" role="group" aria-label={L(lang, "نوع الموجة", "Wave type")}>
            {(["P", "S"] as WaveType[]).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => apply(w, angle)}
                aria-pressed={wave === w}
                className="min-h-11 flex-1 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
                style={{
                  borderColor: wave === w ? "var(--accent)" : "var(--border)",
                  background: wave === w ? "var(--accent-soft)" : "var(--bg)",
                }}
              >
                {w === "P"
                  ? L(lang, "موجات P الأولية", "P-waves (primary)")
                  : L(lang, "موجات S الثانوية", "S-waves (secondary)")}
              </button>
            ))}
          </div>
          <p
            className="mt-3 rounded-2xl p-3 font-display text-base font-black text-ink"
            style={{ background: blocked ? "var(--bad-soft)" : "var(--good-soft)" }}
            role="status"
          >
            {blocked
              ? L(lang, "لم تصل الموجة إلى المحطة", "The wave did not reach the station")
              : L(lang, "وصلت الموجة إلى المحطة", "The wave reached the station")}
          </p>
        </div>
      </div>

      <label className="mt-3 block text-sm font-bold text-ink" htmlFor="seismic-angle">
        {L(lang, `بُعد المحطة عن الزلزال: ${fmtNum(lang, angle)}°`, `Station distance from the quake: ${fmtNum(lang, angle)}°`)}
      </label>
      <input
        id="seismic-angle"
        type="range"
        min={0}
        max={180}
        step={1}
        value={angle}
        onChange={(e) => apply(wave, Number(e.target.value))}
        className="mt-1 w-full accent-[var(--accent)]"
        aria-label={L(lang, "زاوية المحطة بالدرجات", "Station angle in degrees")}
      />
      <p className="mt-2 text-sm leading-relaxed text-dim">{explain}</p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3 — guess the layer from clues.
// ------------------------------------------------------------------
const CLUES: { layer: LayerId; ar: string; en: string }[] = [
  { layer: "crust", ar: "أنا الطبقة التي تعيش عليها، وفيّ الجبال والمحيطات، وسمكي لا يتجاوز عشرات الكيلومترات.", en: "You live on me; I hold the mountains and oceans, and I am only tens of kilometres thick." },
  { layer: "crust", ar: "أعمق حفرة حفرها الإنسان (١٢٫٢ كم) ما زالت داخلي ولم تخرج مني.", en: "The deepest hole humans drilled (12.2 km) is still inside me." },
  { layer: "mantle", ar: "أنا أسمك طبقة (نحو ٢٨٥٥ كم) وأمثّل ٨٤٪ من حجم الأرض، وأنساب ببطء فأحرّك الصفائح فوقي.", en: "I am the thickest layer (about 2,855 km), 84% of Earth's volume, creeping slowly and moving the plates above me." },
  { layer: "mantle", ar: "صخري بيريدوتيت غني بالمغنيسيوم، وحرارتي تصل عند قاعي إلى نحو ٣٧٠٠°م.", en: "My rock is magnesium-rich peridotite, reaching about 3,700°C at my base." },
  { layer: "outer", ar: "أنا حديد سائل، وتياراتي تولّد المجال المغناطيسي الذي يوجّه البوصلة.", en: "I am liquid iron, and my currents generate the magnetic field that guides compasses." },
  { layer: "outer", ar: "موجات S الزلزالية لا تستطيع عبوري أبدًا، فيظهر ظلها على الجانب الآخر من الأرض.", en: "Seismic S-waves can never cross me, so their shadow appears on Earth's far side." },
  { layer: "inner", ar: "حرارتي نحو ٦٠٠٠°م — أسخن من سطح الشمس — ومع ذلك أنا صلب بسبب الضغط الهائل.", en: "I am about 6,000°C — hotter than the Sun's surface — yet solid because of the immense pressure." },
  { layer: "inner", ar: "أنا كرة حديد ونيكل في مركز الأرض، قطري نحو ٢٤٤٠ كم بحجم القمر تقريبًا.", en: "I am an iron–nickel ball at Earth's centre, about 2,440 km across — roughly the Moon's size." },
];

function ClueGame({
  lang,
  onRight,
}: {
  lang: Lang;
  onRight: () => void;
}) {
  const [round, setRound] = useState(0);
  const [clueIdx, setClueIdx] = useState(() => Math.floor(Math.random() * CLUES.length));
  const [picked, setPicked] = useState<LayerId | null>(null);
  const clue = CLUES[clueIdx] as (typeof CLUES)[number];
  const options = useMemo(
    () => shuffle(LAYERS.map((l) => l.id)),
    // reshuffle each round
    [round],
  );

  const next = () => {
    let n = Math.floor(Math.random() * CLUES.length);
    if (n === clueIdx) n = (n + 1) % CLUES.length;
    setClueIdx(n);
    setPicked(null);
    setRound((r) => r + 1);
  };

  const pick = (id: LayerId) => {
    if (picked !== null) return;
    setPicked(id);
    if (id === clue.layer) onRight();
  };

  return (
    <StationShell
      icon={<Target className="h-5 w-5" />}
      title={L(lang, "خمّن الطبقة من الدليل", "Guess the Layer from the Clue")}
    >
      <p className="mt-3 rounded-2xl border border-line bg-bg p-3.5 text-base font-bold leading-relaxed text-ink">
        {L(lang, clue.ar, clue.en)}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {options.map((id) => {
          const isAnswer = id === clue.layer;
          const isPicked = picked === id;
          return (
            <button
              key={`${round}-${id}`}
              type="button"
              onClick={() => pick(id)}
              disabled={picked !== null}
              className="min-h-12 rounded-2xl border-2 px-3 font-display text-base font-bold text-ink"
              style={{
                borderColor:
                  picked !== null && isAnswer
                    ? "var(--good)"
                    : isPicked
                      ? "var(--bad)"
                      : "var(--border)",
                background:
                  picked !== null && isAnswer
                    ? "var(--good-soft)"
                    : isPicked
                      ? "var(--bad-soft)"
                      : "var(--bg)",
              }}
            >
              <span
                className="me-2 inline-block h-3 w-3 rounded-full align-middle"
                style={{ background: LAYER_INFO[id].color }}
              />
              {L(lang, LAYER_INFO[id].ar, LAYER_INFO[id].en)}
              {picked !== null && isAnswer && (
                <Check className="ms-1.5 inline h-5 w-5 align-middle" style={{ color: "var(--good)" }} />
              )}
              {isPicked && !isAnswer && (
                <X className="ms-1.5 inline h-5 w-5 align-middle" style={{ color: "var(--bad)" }} />
              )}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="pop-in mt-3">
          <p className="text-sm leading-relaxed text-dim" role="status">
            {picked === clue.layer
              ? L(lang, "صح! ", "Correct! ")
              : L(
                  lang,
                  `ليست هذه — الإجابة: ${LAYER_INFO[clue.layer].ar}. `,
                  `Not that one — the answer is the ${LAYER_INFO[clue.layer].en}. `,
                )}
            {L(lang, LAYER_INFO[clue.layer].factAr, LAYER_INFO[clue.layer].factEn)}
          </p>
          <button
            type="button"
            onClick={next}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
            <RotateCcw className="h-5 w-5" /> {L(lang, "دليل جديد", "New clue")}
          </button>
        </div>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bodyAr: string; bodyEn: string }[] = [
  {
    ar: "أربع طبقات وثلاثة حدود",
    en: "Four layers, three boundaries",
    bodyAr: "القشرة حتى نحو ٣٥ كم، ثم الوشاح حتى ٢٨٩٠ كم، ثم اللب الخارجي السائل حتى ٥١٥٠ كم، ثم اللب الداخلي الصلب حتى المركز عند ٦٣٧١ كم. الحدود لها أسماء: موهو بين القشرة والوشاح، وجوتنبرج عند بداية اللب، وليمان عند بداية اللب الداخلي.",
    bodyEn: "Crust to about 35 km, mantle to 2,890 km, liquid outer core to 5,150 km, then the solid inner core to the centre at 6,371 km. The boundaries have names: Moho (crust–mantle), Gutenberg (start of the core) and Lehmann (start of the inner core).",
  },
  {
    ar: "لماذا تزداد الحرارة مع العمق؟",
    en: "Why does it get hotter with depth?",
    bodyAr: "حرارة باطن الأرض بقايا من تكوّنها قبل ٤٫٥ مليار سنة مضافًا إليها حرارة تحلل العناصر المشعة في الصخور. قرب السطح تزداد الحرارة نحو ٢٥°م كل كيلومتر، ثم يتباطأ المعدل في العمق حتى نحو ٦٠٠٠°م عند المركز.",
    bodyEn: "Earth's internal heat is left over from its formation 4.5 billion years ago, plus heat from radioactive decay in the rocks. Near the surface temperature rises about 25°C per kilometre, then the rate slows with depth to about 6,000°C at the centre.",
  },
  {
    ar: "الضغط: لماذا اللب الداخلي صلب؟",
    en: "Pressure: why is the inner core solid?",
    bodyAr: "الانصهار لا يعتمد على الحرارة وحدها؛ الضغط الهائل يرفع درجة انصهار الحديد. عند المركز الضغط ٣٦٤ جيجا باسكال (٣٫٦ مليون ضغط جوي)، فيبقى الحديد صلبًا رغم حرارة ٦٠٠٠°م، بينما اللب الخارجي الأقل ضغطًا سائل.",
    bodyEn: "Melting depends on pressure as well as heat; immense pressure raises iron's melting point. At the centre, pressure is 364 GPa (3.6 million atmospheres), so iron stays solid despite 6,000°C, while the less-pressured outer core is liquid.",
  },
  {
    ar: "الموجات الزلزالية: أشعة سينية للأرض",
    en: "Seismic waves: Earth's X-rays",
    bodyAr: "موجات P (الأولية) تنتقل في الصلب والسائل، وموجات S (الثانوية) في الصلب فقط. اختفاء S بعد ١٠٣° أثبت سيولة اللب الخارجي، وانكسار P وكشف ظلها حدّ اللب عند ٢٨٩٠ كم، ووصول موجات عبر المركز كشف اللب الداخلي الصلب.",
    bodyEn: "P-waves (primary) travel through solids and liquids; S-waves (secondary) only through solids. S vanishing beyond 103° proved the outer core is liquid, P refraction and its shadow revealed the core boundary at 2,890 km, and waves crossing the centre revealed the solid inner core.",
  },
  {
    ar: "المجال المغناطيسي يولد في اللب",
    en: "The magnetic field is born in the core",
    bodyAr: "حركة الحديد السائل في اللب الخارجي مع دوران الأرض تعمل كدينامو عملاق يولّد المجال المغناطيسي. هذا المجال يحرف الرياح الشمسية ويحمي الغلاف الجوي، وبدونه كانت الحياة على السطح أصعب بكثير.",
    bodyEn: "Moving liquid iron in the outer core, together with Earth's rotation, acts as a giant dynamo generating the magnetic field. That field deflects the solar wind and protects the atmosphere; without it, surface life would be far harder.",
  },
  {
    ar: "القشرة ليست الصفيحة",
    en: "The crust is not the plate",
    bodyAr: "الصفائح التكتونية تشمل القشرة وأعلى الوشاح الصلب معًا (الغلاف الصخري، نحو ١٠٠ كم)، وتنزلق فوق جزء أضعف من الوشاح ينساب ببطء. لذلك تتحرك القارات سنتيمترات كل سنة — بسرعة نمو أظافرك تقريبًا.",
    bodyEn: "Tectonic plates include the crust plus the rigid top of the mantle (the lithosphere, about 100 km), sliding over a weaker, slowly flowing part of the mantle. That is why continents move centimetres per year — about as fast as your fingernails grow.",
  },
];

function LearnCards({
  lang,
  read,
  onRead,
}: {
  lang: Lang;
  read: number[];
  onRead: (i: number) => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <StationShell
      icon={<BookOpen className="h-5 w-5" />}
      title={L(lang, "بطاقات التعلّم", "Learn Cards")}
    >
      <div className="mt-3 flex flex-col gap-2">
        {LEARN_CARDS.map((card, i) => {
          const isOpen = open === i;
          const isRead = read.includes(i);
          return (
            <div key={card.en} className="rounded-2xl border border-line">
              <button
                type="button"
                onClick={() => {
                  setOpen(isOpen ? null : i);
                  if (!isOpen) onRead(i);
                }}
                className="flex min-h-12 w-full items-center gap-2 px-3.5 font-display text-sm font-bold text-ink"
                aria-expanded={isOpen}
              >
                <span className="flex-1 text-start">{L(lang, card.ar, card.en)}</span>
                {isRead && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                {isOpen ? (
                  <ChevronLeft className="h-4 w-4 shrink-0 rotate-90 text-dim" />
                ) : (
                  <ChevronLeft className="h-4 w-4 shrink-0 -rotate-90 text-dim" />
                )}
              </button>
              {isOpen && (
                <p className="pop-in px-3.5 pb-3 text-sm leading-relaxed text-dim">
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
// Final quiz (8 questions, answers computed by the model).
// ------------------------------------------------------------------
interface QuizOption {
  ar: string;
  en: string;
}
interface QuizQ {
  textAr: string;
  textEn: string;
  options: QuizOption[];
  answer: number;
}

function makeQuiz(): QuizQ[] {
  const withAnswer = (
    right: QuizOption,
    wrongs: QuizOption[],
  ): { options: QuizOption[]; answer: number } => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    return { options, answer: options.indexOf(right) };
  };
  const qs: QuizQ[] = [];
  const add = (
    textAr: string,
    textEn: string,
    right: QuizOption,
    wrongs: QuizOption[],
  ) => {
    const { options, answer } = withAnswer(right, wrongs);
    qs.push({ textAr, textEn, options, answer });
  };
  const layerOpt = (id: LayerId): QuizOption => ({
    ar: LAYER_INFO[id].ar,
    en: LAYER_INFO[id].en,
  });
  const otherLayers = (id: LayerId) =>
    LAYERS.filter((l) => l.id !== id).map((l) => layerOpt(l.id));

  // Two computed depth questions.
  for (const depth of shuffle([20, 800, 2000, 3500, 4500, 5800]).slice(0, 2)) {
    const layer = layerAtDepth(depth);
    add(
      `عند عمق ${depth} كم تحت السطح، في أي طبقة أنت؟`,
      `At a depth of ${depth} km below the surface, which layer are you in?`,
      layerOpt(layer.id),
      otherLayers(layer.id),
    );
  }
  add(
    "ما أسمك طبقات الأرض؟",
    "Which is Earth's thickest layer?",
    layerOpt("mantle"),
    otherLayers("mantle"),
  );
  add(
    "أي طبقة سائلة وتولّد المجال المغناطيسي للأرض؟",
    "Which layer is liquid and generates Earth's magnetic field?",
    layerOpt("outer"),
    otherLayers("outer"),
  );
  add(
    "لماذا لا تصل موجات S الزلزالية إلى الجانب الآخر من الأرض؟",
    "Why do seismic S-waves never reach Earth's far side?",
    {
      ar: "لأنها لا تنتقل في السوائل واللب الخارجي سائل",
      en: "Because they cannot travel through liquids and the outer core is liquid",
    },
    [
      { ar: "لأنها أبطأ من أن تقطع المسافة", en: "Because they are too slow to cover the distance" },
      { ar: "لأن القشرة تمتصها كلها", en: "Because the crust absorbs them all" },
      { ar: "لأن اللب الداخلي صلب", en: "Because the inner core is solid" },
    ],
  );
  add(
    "اللب الداخلي صلب رغم حرارة نحو ٦٠٠٠°م بسبب…",
    "The inner core is solid despite about 6,000°C because of…",
    { ar: "الضغط الهائل الذي يرفع درجة انصهار الحديد", en: "The immense pressure raising iron's melting point" },
    [
      { ar: "برودة مفاجئة في المركز", en: "A sudden cold spot at the centre" },
      { ar: "غياب الحديد عنه", en: "The absence of iron in it" },
      { ar: "دورانه السريع", en: "Its fast rotation" },
    ],
  );
  add(
    "عند أي عمق تقريبًا يبدأ اللب الخارجي (حد جوتنبرج)؟",
    "At about what depth does the outer core begin (the Gutenberg boundary)?",
    { ar: "٢٨٩٠ كم", en: "2,890 km" },
    [
      { ar: "٣٥ كم", en: "35 km" },
      { ar: "٥١٥٠ كم", en: "5,150 km" },
      { ar: "٦٣٧١ كم", en: "6,371 km" },
    ],
  );
  add(
    "أعمق حفرة حفرها الإنسان وصلت إلى نحو…",
    "The deepest hole humans have drilled reached about…",
    { ar: "١٢٫٢ كم وما زالت في القشرة", en: "12.2 km, still inside the crust" },
    [
      { ar: "٣٥ كم واخترقت القشرة", en: "35 km, through the crust" },
      { ar: "٥٠٠ كم في الوشاح", en: "500 km into the mantle" },
      { ar: "٢٨٩٠ كم حتى اللب", en: "2,890 km to the core" },
    ],
  );

  return shuffle(qs);
}

function FinalQuiz({
  lang,
  token,
  onScore,
}: {
  lang: Lang;
  token: string | null;
  onScore: (score: number) => void;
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
        kind: "earthlayers",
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
    setIdx(0);
    setPicked(null);
    setScore(0);
    setAwarded(null);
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
    <StationShell
      icon={<GraduationCap className="h-5 w-5" />}
      title={L(lang, "الاختبار الختامي", "Final Quiz")}
    >
      {started && !done && (
        <p className="mt-1 text-sm font-bold text-dim">
          {fmtNum(lang, idx + 1)}/{fmtNum(lang, questions.length)}
        </p>
      )}

      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(
              lang,
              "٨ أسئلة عن الطبقات الأربع والحدود والموجات الزلزالية والمجال المغناطيسي — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on the four layers, their boundaries, seismic waves and the magnetic field — every correct answer earns 2 real account points.",
            )}
          </p>
          <button
            type="button"
            onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
            <Globe className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}

      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">
            {fmtStr(lang, L(lang, q.textAr, q.textEn))}
          </p>
          <div className="mt-3 grid gap-2">
            {q.options.map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button
                  key={`${opt.en}-${i}`}
                  type="button"
                  onClick={() => pick(i)}
                  disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor:
                      picked !== null && isAnswer
                        ? "var(--good)"
                        : isPicked
                          ? "var(--bad)"
                          : "var(--border)",
                    background:
                      picked !== null && isAnswer
                        ? "var(--good-soft)"
                        : isPicked
                          ? "var(--bad-soft)"
                          : "var(--bg)",
                  }}
                >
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
            {L(
              lang,
              `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, questions.length)}`,
              `You scored ${score} of ${questions.length}`,
            )}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(
                      lang,
                      `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`,
                      `You earned ${awarded} points, added to your total.`,
                    )
                  : L(lang, "مفيش نقاط المرة دي — جرّب تاني.", "No points this time — try again.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(
                  lang,
                  "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.",
                  "Sign in so correct answers turn into points.",
                )}
          </p>
          <button
            type="button"
            onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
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
export function EarthLayersScreen({
  lang,
  theme,
  onToggleTheme,
  token,
  onClose,
}: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<EarthStore>(() => loadStore());

  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);

  const update = (fn: (s: EarthStore) => EarthStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const doneCount = useMemo(
    () => CHALLENGES.filter((c) => c.done(store)).length,
    [store],
  );
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button
          type="button"
          onClick={onClose}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink"
        >
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Globe className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "رحلة طبقات الأرض", "Earth Layers Journey")}</span>
        </h1>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink"
        >
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col gap-4">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(
              lang,
              "تحت قدميك ٦٣٧١ كم حتى مركز الأرض: قشرة رقيقة، ووشاح صلب ينساب ببطء، ولب خارجي سائل يولّد المجال المغناطيسي، ولب داخلي صلب أسخن من سطح الشمس. انزل بالمسبار، واكتشف بنفسك كيف عرف العلماء كل ذلك من الموجات الزلزالية، واكسب شارة «رحّالة باطن الأرض».",
              "Beneath your feet lie 6,371 km to Earth's centre: a thin crust, a solid mantle creeping slowly, a liquid outer core generating the magnetic field, and a solid inner core hotter than the Sun's surface. Descend with the probe, discover how scientists learned all this from seismic waves, and earn the “Earth Interior Explorer” badge.",
            )}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div
                className="h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }}
              />
            </div>
            <span className="text-sm font-bold text-dim">
              {fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}
            </span>
          </div>
          {allDone && (
            <p
              className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink"
              style={{ background: "var(--gold-soft)" }}
              role="status"
            >
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(
                lang,
                "شارة «رحّالة باطن الأرض» — خلّصت التحديات الستة كلها!",
                "The “Earth Interior Explorer” badge — you finished all six challenges!",
              )}
            </p>
          )}
        </section>

        <DescentProbe
          lang={lang}
          onVisit={(layer, depthKm) =>
            update((s) => ({
              ...s,
              layersVisited: s.layersVisited.includes(layer)
                ? s.layersVisited
                : [...s.layersVisited, layer],
              maxDepthKm: Math.max(s.maxDepthKm, depthKm),
            }))
          }
        />
        <SeismicStation
          lang={lang}
          onDiscover={(key) =>
            update((s) =>
              s.seismicFound.includes(key)
                ? s
                : { ...s, seismicFound: [...s.seismicFound, key] },
            )
          }
        />
        <ClueGame
          lang={lang}
          onRight={() => update((s) => ({ ...s, cluesRight: s.cluesRight + 1 }))}
        />
        <LearnCards
          lang={lang}
          read={store.cardsRead}
          onRead={(i) =>
            update((s) =>
              s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] },
            )
          }
        />
        <FinalQuiz
          lang={lang}
          token={token}
          onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))}
        />

        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Trophy className="h-5 w-5 text-accent" />
            {L(lang, "التحديات", "Challenges")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {CHALLENGES.map((c) => {
              const done = c.done(store);
              return (
                <li
                  key={c.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5"
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: done ? "var(--good-soft)" : "var(--surface-2)",
                      color: done ? "var(--good)" : "var(--dim)",
                    }}
                  >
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
            <Thermometer className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            {L(
              lang,
              "مركز الأرض أسخن من سطح الشمس، ومع ذلك يبرد ببطء شديد منذ ٤٫٥ مليار سنة — والحرارة المتسربة منه هي محرك الصفائح والبراكين حتى اليوم.",
              "Earth's centre is hotter than the Sun's surface, yet it has been cooling extremely slowly for 4.5 billion years — and the heat leaking from it still drives the plates and volcanoes today.",
            )}
          </p>
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            {L(
              lang,
              "لو حفرت نفقًا عبر مركز الأرض وقفزت فيه (بلا هواء)، ستصل للجانب الآخر في نحو ٤٢ دقيقة متأرجحًا بالجاذبية وحدها.",
              "If you dug a tunnel through Earth's centre and jumped in (with no air), gravity alone would swing you to the other side in about 42 minutes.",
            )}
          </p>
        </section>
      </div>
    </main>
  );
}
