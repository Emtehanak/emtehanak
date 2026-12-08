// مختبر التربة والزراعة — the soil & agriculture lab.
// (Batch queue #13 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Soil science hands-on, from the pure model in soilModel.ts:
// (1) texture — slide sand and clay (silt is the remainder) and
// watch the USDA-style class, field capacity, wilting point,
// plant-available water, drainage, aeration and nutrient holding
// change, from droughty sand through balanced loam to heavy clay;
// (2) pH — slide acidity and watch N/P/K/iron availability peak
// near 6.5, phosphorus lock up at both extremes, iron vanish in
// alkali and aluminium turn toxic in strong acid, with the lime or
// sulfur dose per feddan to correct it; (3) the crop field — pick
// wheat, maize, tomato, potato, cotton or faba bean, dose NPK,
// set pH and irrigation (flood / sprinkler / drip efficiency) and
// see Liebig's limiting factor cap the yield in tonnes per feddan,
// plus a deficiency-symptom diagnosis game; (4) the irrigation
// bucket — eight weeks of root-zone water balance on sand, loam or
// clay, balancing stress weeks against drainage losses. Six learn
// cards, six challenges and an 8-question final quiz paying real
// account points through recordChallengeResult (kind "soil",
// 2 points per correct answer). Progress persists on the device;
// finishing all six challenges earns the «خبير التربة والزراعة»
// badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, Beaker, BookOpen, Check, ChevronLeft, ChevronRight, Droplets,
  Flag, FlaskConical, GraduationCap, Layers, Leaf, Lightbulb, Moon,
  RotateCcw, Scale, ShieldCheck, Sprout, Sun, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
  CROPS, IRRIGATION_EFFICIENCY, amendmentFor, classifyPh,
  classifyTexture, growCrop, phAvailability, runBucket, textureProps,
  type CropId, type IrrigationMethod, type TextureClass,
} from "./soilModel";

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
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface SoilStore {
  textureTasks: string[]; // "loam" | "sand" | "clay"
  phTasks: string[]; // "acid" | "optimal" | "alkaline"
  cropDone: boolean;
  bucketDone: boolean;
  cardsRead: number[];
  quizBest: number;
}
const STORE_KEY = "emtehanak-soil-v1";
const EMPTY_STORE: SoilStore = {
  textureTasks: [], phTasks: [], cropDone: false,
  bucketDone: false, cardsRead: [], quizBest: 0,
};
function loadStore(): SoilStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<SoilStore>;
    const nums = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
    const strs = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    return {
      textureTasks: strs(p.textureTasks),
      phTasks: strs(p.phTasks),
      cropDone: p.cropDone === true,
      bucketDone: p.bucketDone === true,
      cardsRead: nums(p.cardsRead),
      quizBest: typeof p.quizBest === "number" && Number.isFinite(p.quizBest)
        ? p.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}
function saveStore(s: SoilStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

interface ChallengeDef {
  id: string; ar: string; en: string;
  done: (s: SoilStore) => boolean;
  progress: (s: SoilStore) => string;
}
const TEXTURE_TASK_IDS = ["loam", "sand", "clay"];
const PH_TASK_IDS = ["acid", "optimal", "alkaline"];
const CHALLENGES: ChallengeDef[] = [
  {
    id: "texture",
    ar: "اصنع بمنزلقات القوام ثلاث ترب: طميية متوازنة، ورملية، وطينية ثقيلة",
    en: "Build three soils with the texture sliders: balanced loam, sand, and heavy clay",
    done: (s) => TEXTURE_TASK_IDS.every((x) => s.textureTasks.includes(x)),
    progress: (s) =>
      `${TEXTURE_TASK_IDS.filter((x) => s.textureTasks.includes(x)).length}/3`,
  },
  {
    id: "ph",
    ar: "زر ثلاث مناطق حموضة: حمضية قوية، ومثالية حول ٦٫٥، وقلوية — وشاهد توفر العناصر يتغير",
    en: "Visit three pH zones: strongly acid, ideal near 6.5, and alkaline — and watch nutrient availability change",
    done: (s) => PH_TASK_IDS.every((x) => s.phTasks.includes(x)),
    progress: (s) =>
      `${PH_TASK_IDS.filter((x) => s.phTasks.includes(x)).length}/3`,
  },
  {
    id: "crop",
    ar: "حقّق ٩٠٪ على الأقل من محصول أي نبات بالتسميد والري المتوازنين دون نيتروجين زائد",
    en: "Reach at least 90% of any crop's potential with balanced fertiliser and irrigation, with no excess nitrogen",
    done: (s) => s.cropDone,
    progress: (s) => (s.cropDone ? "1/1" : "0/1"),
  },
  {
    id: "bucket",
    ar: "اسقِ ثمانية أسابيع بلا أسبوع إجهاد واحد، وتصريف لا يزيد عن ٢٠ مم، وماء مضاف لا يزيد عن ٣٦٠ مم",
    en: "Irrigate eight weeks with no stress week, drainage of 20 mm or less, and no more than 360 mm applied",
    done: (s) => s.bucketDone,
    progress: (s) => (s.bucketDone ? "1/1" : "0/1"),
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

function SliderRow({ lang, label, valueText, min, max, step, value, onChange }: {
  lang: Lang; label: string; valueText: string;
  min: number; max: number; step: number; value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="mt-3 block">
      <span className="flex items-baseline justify-between gap-2 text-sm font-bold text-ink">
        <span>{label}</span>
        <span className="shrink-0 font-display text-accent" dir="auto">{valueText}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1.5 h-8 w-full accent-[var(--accent)]" />
      <span className="flex justify-between text-[11px] font-bold text-dim" dir="ltr">
        <span>{fmtDec(lang, min, step < 1 ? 1 : 0)}</span>
        <span>{fmtDec(lang, max, step < 1 ? 1 : 0)}</span>
      </span>
    </label>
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

function ScoreBar({ lang, label, pct, invert }: {
  lang: Lang; label: string; pct: number; invert?: boolean;
}) {
  const good = invert ? pct <= 35 : pct >= 65;
  const bad = invert ? pct >= 75 : pct <= 30;
  return (
    <div className="mt-2">
      <p className="flex items-baseline justify-between text-xs font-bold text-dim">
        <span>{label}</span>
        <span className="font-display text-ink">{fmtPct(lang, pct)}</span>
      </p>
      <div className="mt-1 h-2.5 rounded-full" style={{ background: "var(--surface-2)" }}>
        <div className="h-2.5 rounded-full transition-all duration-300"
          style={{
            width: `${Math.max(0, Math.min(100, pct))}%`,
            background: good ? "var(--good)" : bad ? "var(--bad)" : "var(--gold)",
          }} />
      </div>
    </div>
  );
}

function ToggleRow<T extends string>({ lang, value, options, onChange, label }: {
  lang: Lang;
  value: T;
  options: { id: T; ar: string; en: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="mt-3 flex gap-2" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className="min-h-11 flex-1 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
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
// Station 1 — soil texture.
// ------------------------------------------------------------------
const TEXTURE_INFO: Record<TextureClass, { ar: string; en: string; descAr: string; descEn: string }> = {
  sand: {
    ar: "رملية", en: "Sand",
    descAr: "حبيبات كبيرة ومسام واسعة: تصرّف الماء بسرعة وتتهوى ممتازًا لكنها عطشى وفقيرة العناصر، تحتاج ريًا متكررًا بكميات صغيرة وتسميدًا مقسمًا.",
    descEn: "Large grains and wide pores: drains fast and breathes well but is thirsty and nutrient-poor — it needs frequent small irrigations and split fertiliser doses.",
  },
  loamySand: {
    ar: "رملية طميية", en: "Loamy sand",
    descAr: "رمل خفّت حدته بقليل من الطمي والطين: أسهل في الخدمة من الرمل الخالص لكنها ما زالت سريعة الجفاف.",
    descEn: "Sand softened by a little silt and clay: easier to work than pure sand but still dries out quickly.",
  },
  sandyLoam: {
    ar: "طميية رملية", en: "Sandy loam",
    descAr: "توازن يميل للرمل: دافئة وسهلة الحرث وتصرف جيدًا، وتناسب البطاطس والخضروات المبكرة مع ري منتظم.",
    descEn: "A sand-leaning balance: warm, easy to till and free-draining — good for potatoes and early vegetables with regular irrigation.",
  },
  loam: {
    ar: "طميية متوازنة", en: "Loam",
    descAr: "التربة التي يحلم بها الفلاح: رمل وطمي وطين بنسب متوازنة، تحتفظ بالماء والعناصر وتصرّف الفائض وتتهوى في وقت واحد.",
    descEn: "The soil farmers dream of: sand, silt and clay in balance, holding water and nutrients while still draining the excess and breathing.",
  },
  siltLoam: {
    ar: "طميية غرينية", en: "Silt loam",
    descAr: "غنية بالغرين الناعم: تحتفظ بماء كثير وخصبة، لكن سطحها قد يتقشر ويتصلب بعد المطر أو الري الغزير.",
    descEn: "Rich in fine silt: holds plenty of water and is fertile, but its surface can crust and seal after rain or heavy irrigation.",
  },
  silt: {
    ar: "غرينية", en: "Silt",
    descAr: "غرين شبه خالص كطمي النيل: ناعمة وخصبة ومشبعة بالماء، لكنها تنضغط وتتقشر وتحتاج إدارة حذرة.",
    descEn: "Almost pure silt, like Nile alluvium: smooth, fertile and water-holding, but it compacts and crusts and needs careful handling.",
  },
  clayLoam: {
    ar: "طميية طينية", en: "Clay loam",
    descAr: "طين واضح مع توازن جيد: خصبة وقوية الاحتفاظ بالماء والعناصر، وأثقل في الحرث من الطميية.",
    descEn: "Clearly clayey yet balanced: fertile with strong water and nutrient holding, heavier to plough than loam.",
  },
  clay: {
    ar: "طينية ثقيلة", en: "Clay",
    descAr: "حبيبات مجهرية ومسام ضيقة: تخزن ماء وعناصر أكثر من غيرها لكنها بطيئة الصرف والتهوية، تتشقق جافة وتلتصق مبللة.",
    descEn: "Microscopic particles and narrow pores: stores the most water and nutrients but drains and breathes slowly, cracking when dry and sticking when wet.",
  },
};

function TextureStation({ lang, tasks, onTask }: {
  lang: Lang; tasks: string[]; onTask: (id: string) => void;
}) {
  const [sand, setSand] = useState(55);
  const [clay, setClay] = useState(15);
  const silt = Math.max(0, 100 - sand - clay);
  const tex = { sand, silt, clay };
  const cls = classifyTexture(tex);
  const props = textureProps(tex);
  const info = TEXTURE_INFO[cls];

  const apply = (nextSand: number, nextClay: number) => {
    const s = Math.max(0, Math.min(95, nextSand));
    const c = Math.max(0, Math.min(95 - s, nextClay));
    setSand(s);
    setClay(c);
    const nextCls = classifyTexture({ sand: s, silt: 100 - s - c, clay: c });
    if (nextCls === "loam") onTask("loam");
    if (nextCls === "sand") onTask("sand");
    if (nextCls === "clay") onTask("clay");
  };

  return (
    <StationShell icon={<Layers className="h-5 w-5" />}
      title={L(lang, "قوام التربة: رمل وغرين وطين", "Soil Texture: Sand, Silt & Clay")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "التربة المعدنية خليط من ثلاث حبيبات: الرمل كبير (٢–٠٫٠٥ مم)، والغرين متوسط (٠٫٠٥–٠٫٠٠٢ مم)، والطين مجهري (أقل من ٠٫٠٠٢ مم). النسب بينها هي «القوام»، وهو يقرر كم ماء تحتفظ التربة وكم تصرّف وكم تتنفس. حرّك الرمل والطين، والغرين هو الباقي حتى ١٠٠٪.",
          "Mineral soil is a mix of three particles: sand is coarse (2–0.05 mm), silt medium (0.05–0.002 mm), clay microscopic (under 0.002 mm). Their proportions are the texture, and texture decides how much water the soil holds, drains and breathes. Slide sand and clay; silt is the remainder to 100%.")}
      </p>
      <SliderRow lang={lang}
        label={L(lang, "نسبة الرمل", "Sand share")}
        valueText={fmtPct(lang, sand)}
        min={0} max={95} step={1} value={sand}
        onChange={(v) => apply(v, clay)} />
      <SliderRow lang={lang}
        label={L(lang, "نسبة الطين", "Clay share")}
        valueText={fmtPct(lang, clay)}
        min={0} max={95} step={1} value={clay}
        onChange={(v) => apply(sand, v)} />

      <div className="mt-3 flex h-9 overflow-hidden rounded-2xl border border-line"
        role="img"
        aria-label={L(lang,
          `رمل ${fmtPct(lang, sand)}، غرين ${fmtPct(lang, silt)}، طين ${fmtPct(lang, clay)}`,
          `Sand ${sand}%, silt ${silt}%, clay ${clay}%`)}>
        <div className="flex items-center justify-center text-[11px] font-black text-ink transition-all duration-300"
          style={{ width: `${sand}%`, background: "var(--gold-soft)" }}>
          {sand >= 14 ? `${L(lang, "رمل", "Sand")} ${fmtPct(lang, sand)}` : ""}
        </div>
        <div className="flex items-center justify-center text-[11px] font-black text-ink transition-all duration-300"
          style={{ width: `${silt}%`, background: "var(--accent-soft)" }}>
          {silt >= 14 ? `${L(lang, "غرين", "Silt")} ${fmtPct(lang, silt)}` : ""}
        </div>
        <div className="flex items-center justify-center text-[11px] font-black transition-all duration-300"
          style={{ width: `${clay}%`, background: "var(--bad-soft)", color: "var(--bad)" }}>
          {clay >= 14 ? `${L(lang, "طين", "Clay")} ${fmtPct(lang, clay)}` : ""}
        </div>
      </div>

      <div className="pop-in mt-3 rounded-2xl border border-line bg-bg p-3.5" key={cls}>
        <p className="font-display text-base font-black text-ink">
          {L(lang, `التربة: ${info.ar}`, `Soil: ${info.en}`)}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang, info.descAr, info.descEn)}
        </p>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Readout label={L(lang, "السعة الحقلية (ماء محتفظ به)", "Field capacity (water held)")}
          value={fmtPct(lang, props.fieldCapacityPct)} />
        <Readout label={L(lang, "نقطة الذبول", "Wilting point")}
          value={fmtPct(lang, props.wiltingPointPct)} />
        <Readout label={L(lang, "الماء المتاح للنبات", "Plant-available water")}
          value={fmtPct(lang, props.availableWaterPct)}
          tone={props.availableWaterPct >= 11 ? "good" : props.availableWaterPct <= 7 ? "bad" : "gold"} />
      </div>
      <ScoreBar lang={lang} label={L(lang, "الصرف (تصريف الفائض)", "Drainage")} pct={props.drainage} />
      <ScoreBar lang={lang} label={L(lang, "التهوية (هواء للجذور)", "Aeration (air for roots)")} pct={props.aeration} />
      <ScoreBar lang={lang} label={L(lang, "الاحتفاظ بالعناصر الغذائية", "Nutrient holding")} pct={props.nutrientHolding} />
      <ScoreBar lang={lang} label={L(lang, "سهولة الحرث والخدمة", "Ease of tillage")} pct={props.workability} />

      <TaskList lang={lang} doneIds={tasks} rows={[
        { id: "loam", ar: "اصنع تربة طميية متوازنة", en: "Make a balanced loam" },
        { id: "sand", ar: "اصنع تربة رملية (رمل ٨٥٪ فأكثر)", en: "Make a sand (85%+ sand)" },
        { id: "clay", ar: "اصنع تربة طينية ثقيلة (طين ٤٠٪ فأكثر)", en: "Make a heavy clay (40%+ clay)" },
      ]} />
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2 — pH and nutrient availability.
// ------------------------------------------------------------------
const PH_CLASS_INFO: Record<string, { ar: string; en: string }> = {
  strongAcid: { ar: "حمضية قوية", en: "Strongly acid" },
  acid: { ar: "حمضية", en: "Acid" },
  slightAcid: { ar: "حمضية خفيفة", en: "Slightly acid" },
  neutral: { ar: "متعادلة", en: "Neutral" },
  alkaline: { ar: "قلوية", en: "Alkaline" },
  strongAlkaline: { ar: "قلوية قوية", en: "Strongly alkaline" },
};

function PhStation({ lang, tasks, onTask }: {
  lang: Lang; tasks: string[]; onTask: (id: string) => void;
}) {
  const [ph, setPh] = useState(7.8);
  const [clayLevel, setClayLevel] = useState<"light" | "medium" | "heavy">("medium");
  const clayPct = clayLevel === "light" ? 10 : clayLevel === "heavy" ? 55 : 28;
  const avail = phAvailability(ph);
  const cls = classifyPh(ph);
  const amend = amendmentFor(ph, clayPct);

  const apply = (next: number) => {
    setPh(next);
    if (next <= 5) onTask("acid");
    if (next >= 6 && next <= 7) onTask("optimal");
    if (next >= 8) onTask("alkaline");
  };

  const status = avail.aluminiumToxicity > 0.3
    ? {
        tone: "var(--bad)", bg: "var(--bad-soft)",
        ar: "خطر: عند هذه الحموضة يذوب الألومنيوم ويصبح سامًا للجذور، والفوسفور يرتبط بالحديد والألومنيوم فلا يصل للنبات. العلاج الجير.",
        en: "Danger: at this acidity aluminium dissolves and poisons roots, and phosphorus binds to iron and aluminium so plants cannot reach it. The cure is lime.",
      }
    : ph >= 8
      ? {
          tone: "var(--gold)", bg: "var(--gold-soft)",
          ar: "في القلوية يختفي الحديد والمنجنيز والزنك من متناول النبات فتصفر الأوراق الحديثة بين العروق (اصفرار نقص الحديد)، ويرتبط الفوسفور بالكالسيوم.",
          en: "In alkali, iron, manganese and zinc leave the plant's reach, so young leaves yellow between the veins (iron chlorosis), and phosphorus binds to calcium.",
        }
      : ph >= 6 && ph <= 7
        ? {
            tone: "var(--good)", bg: "var(--good-soft)",
            ar: "المنطقة الذهبية لمعظم المحاصيل: النيتروجين والفوسفور والبوتاسيوم والحديد كلها متاحة معًا تقريبًا.",
            en: "The golden zone for most crops: nitrogen, phosphorus, potassium and iron are nearly all available at once.",
          }
        : {
            tone: "var(--gold)", bg: "var(--gold-soft)",
            ar: "قريب من المثالي لكن ليس تمامًا: بعض العناصر تبدأ في التراجع. معظم المحاصيل تفضل ٦–٧.",
            en: "Near ideal but not quite: some nutrients are starting to slip. Most crops prefer 6–7.",
          };

  return (
    <StationShell icon={<FlaskConical className="h-5 w-5" />}
      title={L(lang, "حموضة التربة وتوفر العناصر", "Soil pH & Nutrient Availability")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "الرقم الهيدروجيني pH مقياس لوغاريتمي: كل درجة كاملة تعني عشرة أضعاف الحموضة. السماد وحده لا يكفي؛ فعند حموضة خاطئة تُحبس العناصر في التربة ولا تصل للجذور مهما أضفت. حرّك المنزلق وشاهد التوفر.",
          "pH is a logarithmic scale: each whole unit is a tenfold change in acidity. Fertiliser alone is not enough — at the wrong pH nutrients are locked in the soil and never reach the roots, however much you add. Slide and watch availability.")}
      </p>
      <SliderRow lang={lang}
        label={L(lang, "الرقم الهيدروجيني pH", "Soil pH")}
        valueText={`${fmtDec(lang, ph)} · ${L(lang, PH_CLASS_INFO[cls]?.ar ?? "", PH_CLASS_INFO[cls]?.en ?? "")}`}
        min={3.5} max={9.5} step={0.1} value={ph}
        onChange={apply} />
      <div className="relative mt-1 h-3.5 rounded-full" aria-hidden="true"
        style={{
          background: "linear-gradient(to right, #c93a3a, #e07b2a, #e0c33a, #3fae5a, #2a9db8, #3a5ac9)",
        }}>
        <span className="absolute top-1/2 h-6 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-ink transition-all duration-150"
          style={{ left: `${((ph - 3.5) / 6) * 100}%`, background: "var(--text)" }} />
      </div>
      <p className="mt-1 flex justify-between text-[11px] font-bold text-dim" dir="ltr">
        <span>{fmtDec(lang, 3.5)} {L(lang, "حمضي", "acid")}</span>
        <span>{fmtDec(lang, 7)} {L(lang, "متعادل", "neutral")}</span>
        <span>{fmtDec(lang, 9.5)} {L(lang, "قلوي", "alkaline")}</span>
      </p>

      <ScoreBar lang={lang} label={L(lang, "توفر النيتروجين N", "Nitrogen (N) availability")} pct={avail.nitrogen * 100} />
      <ScoreBar lang={lang} label={L(lang, "توفر الفوسفور P", "Phosphorus (P) availability")} pct={avail.phosphorus * 100} />
      <ScoreBar lang={lang} label={L(lang, "توفر البوتاسيوم K", "Potassium (K) availability")} pct={avail.potassium * 100} />
      <ScoreBar lang={lang} label={L(lang, "توفر الحديد Fe", "Iron (Fe) availability")} pct={avail.iron * 100} />
      {avail.aluminiumToxicity > 0.05 && (
        <ScoreBar lang={lang} invert
          label={L(lang, "خطر سمية الألومنيوم", "Aluminium toxicity risk")}
          pct={avail.aluminiumToxicity * 100} />
      )}

      <p className="mt-3 rounded-2xl p-3 text-sm font-bold leading-relaxed"
        style={{ background: status.bg, color: status.tone }} role="status">
        {L(lang, status.ar, status.en)}
      </p>

      <p className="mt-4 text-sm font-bold text-ink">
        {L(lang, "ثقل التربة (نسبة الطين) يغيّر جرعة الإصلاح", "Soil heaviness (clay) changes the correction dose")}
      </p>
      <ToggleRow lang={lang} value={clayLevel}
        label={L(lang, "ثقل التربة", "Soil heaviness")}
        options={[
          { id: "light", ar: "خفيفة رملية", en: "Light sandy" },
          { id: "medium", ar: "متوسطة", en: "Medium" },
          { id: "heavy", ar: "ثقيلة طينية", en: "Heavy clay" },
        ]}
        onChange={setClayLevel} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Readout
          label={L(lang, "الإصلاح للوصول إلى ٦٫٥", "Correction to reach 6.5")}
          value={amend.kind === "none"
            ? L(lang, "لا يحتاج إصلاحًا", "None needed")
            : amend.kind === "lime"
              ? L(lang, `جير ${fmtNum(lang, amend.amountKgPerFeddan)} كجم/فدان`,
                  `Lime ${amend.amountKgPerFeddan.toLocaleString()} kg/feddan`)
              : L(lang, `كبريت ${fmtNum(lang, amend.amountKgPerFeddan)} كجم/فدان`,
                  `Sulfur ${amend.amountKgPerFeddan.toLocaleString()} kg/feddan`)}
          tone={amend.kind === "none" ? "good" : "gold"} />
        <Readout
          label={L(lang, "متوسط توفر NPK", "Average NPK availability")}
          value={fmtPct(lang, avail.overall * 100)}
          tone={avail.overall >= 0.85 ? "good" : avail.overall <= 0.55 ? "bad" : "gold"} />
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang,
          "الطين «يخزّن» الحموضة (قدرة تنظيمية) فيحتاج جيرًا أكثر لكل درجة، والكبريت يعمل ببطء لأن بكتيريا التربة تؤكسده إلى حمض. الجرعات تعليمية تقريبية.",
          "Clay buffers acidity, so it needs more lime per unit change; sulfur works slowly because soil bacteria oxidise it into acid. Doses are teaching approximations.")}
      </p>

      <TaskList lang={lang} doneIds={tasks} rows={[
        { id: "acid", ar: "انزل إلى pH ٥ أو أقل وشاهد سمية الألومنيوم", en: "Drop to pH 5 or below and see aluminium toxicity" },
        { id: "optimal", ar: "قف في المنطقة الذهبية ٦–٧", en: "Stand in the golden zone, 6–7" },
        { id: "alkaline", ar: "اصعد إلى pH ٨ أو أكثر وشاهد اختفاء الحديد", en: "Rise to pH 8 or above and watch iron vanish" },
      ]} />
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3 — the crop field: NPK, pH, irrigation and yield.
// ------------------------------------------------------------------
const CROP_INFO: Record<CropId, { ar: string; en: string; unitAr: string; unitEn: string }> = {
  wheat: { ar: "قمح", en: "Wheat", unitAr: "طن حبوب/فدان", unitEn: "t grain/feddan" },
  maize: { ar: "ذرة", en: "Maize", unitAr: "طن حبوب/فدان", unitEn: "t grain/feddan" },
  tomato: { ar: "طماطم", en: "Tomato", unitAr: "طن ثمار/فدان", unitEn: "t fruit/feddan" },
  potato: { ar: "بطاطس", en: "Potato", unitAr: "طن درنات/فدان", unitEn: "t tubers/feddan" },
  cotton: { ar: "قطن", en: "Cotton", unitAr: "طن قطن زهر/فدان", unitEn: "t seed cotton/feddan" },
  faba: { ar: "فول بلدي", en: "Faba bean", unitAr: "طن بذور/فدان", unitEn: "t seed/feddan" },
};
const CROP_IDS: CropId[] = ["wheat", "maize", "tomato", "potato", "cotton", "faba"];
const LIMITING_INFO: Record<string, { ar: string; en: string }> = {
  n: { ar: "النيتروجين N — أوراق صفراء ونمو ضعيف", en: "Nitrogen (N) — yellowing leaves, weak growth" },
  p: { ar: "الفوسفور P — جذور وإزهار ضعيفان", en: "Phosphorus (P) — weak roots and flowering" },
  k: { ar: "البوتاسيوم K — حواف أوراق محترقة وثمر رديء", en: "Potassium (K) — scorched leaf edges, poor fruit" },
  water: { ar: "الماء — الري أقل من حاجة المحصول أو أكثر بكثير", en: "Water — irrigation far from the crop's need" },
  ph: { ar: "الحموضة pH — خارج نطاق المحصول المفضل", en: "pH — outside the crop's preferred range" },
};

interface CropState {
  crop: CropId; fertN: number; fertP: number; fertK: number;
  ph: number; irrigationMm: number; method: IrrigationMethod;
}

function CropStation({ lang, done, onDone }: {
  lang: Lang; done: boolean; onDone: () => void;
}) {
  const [state, setState] = useState<CropState>({
    crop: "wheat", fertN: 20, fertP: 10, fertK: 0,
    ph: 6.5, irrigationMm: 400, method: "flood",
  });
  const crop = CROPS[state.crop];
  const r = growCrop(state);

  const apply = (next: CropState) => {
    setState(next);
    const res = growCrop(next);
    if (res.yieldFraction >= 0.9 && res.excessN <= 0) onDone();
  };
  const patch = (p: Partial<CropState>) => apply({ ...state, ...p });

  const plantHeight = 26 + r.yieldFraction * 74; // px, visual only
  const leafTone = r.factorN >= 0.85 ? "var(--good)" : r.factorN >= 0.6 ? "var(--gold)" : "var(--bad)";

  return (
    <StationShell icon={<Sprout className="h-5 w-5" />}
      title={L(lang, "حقل المحصول: تسميد وري وحصاد", "The Crop Field: Fertiliser, Irrigation & Harvest")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "أنت مهندس الحقل لفدان واحد (٤٢٠٠ م²). التربة نفسها تمدّ المحصول بقليل من العناصر، وأنت تضيف السماد والماء. تذكّر قانون ليبج: العنصر الأندر هو سقف المحصول، فالنيتروجين الزائد لا يعوّض بوتاسيومًا ناقصًا. والفول البلدي بقولي يثبّت نيتروجينه بنفسه من الهواء.",
          "You are the field engineer for one feddan (4,200 m²). The soil itself supplies a little of each nutrient; you add fertiliser and water. Remember Liebig's law: the scarcest factor caps the yield, so extra nitrogen cannot replace missing potassium. Faba bean is a legume that fixes its own nitrogen from the air.")}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2" role="group"
        aria-label={L(lang, "اختر المحصول", "Choose the crop")}>
        {CROP_IDS.map((id) => (
          <button key={id} type="button" aria-pressed={state.crop === id}
            onClick={() => patch({ crop: id })}
            className="min-h-11 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
            style={{
              borderColor: state.crop === id ? "var(--accent)" : "var(--border)",
              background: state.crop === id ? "var(--accent-soft)" : "var(--bg)",
            }}>
            {L(lang, CROP_INFO[id].ar, CROP_INFO[id].en)}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs font-bold leading-relaxed text-dim">
        {L(lang,
          `حاجة ${CROP_INFO[state.crop].ar} للموسم: نيتروجين ${fmtNum(lang, crop.needN)}، فوسفور ${fmtNum(lang, crop.needP)}، بوتاسيوم ${fmtNum(lang, crop.needK)} كجم/فدان، وماء ${fmtNum(lang, crop.waterMm)} مم، وحموضة مفضلة ${fmtDec(lang, crop.phLow)}–${fmtDec(lang, crop.phHigh)}، والمحصول الممكن ${fmtDec(lang, crop.potentialTPerFeddan)} ${CROP_INFO[state.crop].unitAr}.`,
          `${CROP_INFO[state.crop].en} needs per season: N ${crop.needN}, P ${crop.needP}, K ${crop.needK} kg/feddan, water ${crop.waterMm} mm, preferred pH ${crop.phLow.toFixed(1)}–${crop.phHigh.toFixed(1)}, potential ${crop.potentialTPerFeddan} ${CROP_INFO[state.crop].unitEn}.`)}
      </p>

      <SliderRow lang={lang}
        label={L(lang, "سماد النيتروجين N (كجم/فدان)", "Nitrogen fertiliser (kg/feddan)")}
        valueText={`${fmtNum(lang, state.fertN)} ${L(lang, "كجم", "kg")}`}
        min={0} max={220} step={5} value={state.fertN}
        onChange={(v) => patch({ fertN: v })} />
      <SliderRow lang={lang}
        label={L(lang, "سماد الفوسفور P₂O₅ (كجم/فدان)", "Phosphorus fertiliser P₂O₅ (kg/feddan)")}
        valueText={`${fmtNum(lang, state.fertP)} ${L(lang, "كجم", "kg")}`}
        min={0} max={120} step={5} value={state.fertP}
        onChange={(v) => patch({ fertP: v })} />
      <SliderRow lang={lang}
        label={L(lang, "سماد البوتاسيوم K₂O (كجم/فدان)", "Potassium fertiliser K₂O (kg/feddan)")}
        valueText={`${fmtNum(lang, state.fertK)} ${L(lang, "كجم", "kg")}`}
        min={0} max={180} step={6} value={state.fertK}
        onChange={(v) => patch({ fertK: v })} />
      <SliderRow lang={lang}
        label={L(lang, "حموضة تربة الحقل pH", "Field soil pH")}
        valueText={fmtDec(lang, state.ph)}
        min={4.5} max={8.5} step={0.1} value={state.ph}
        onChange={(v) => patch({ ph: v })} />
      <SliderRow lang={lang}
        label={L(lang, "ماء الري المضاف في الموسم (مم)", "Irrigation applied per season (mm)")}
        valueText={`${fmtNum(lang, state.irrigationMm)} ${L(lang, "مم", "mm")}`}
        min={150} max={1100} step={10} value={state.irrigationMm}
        onChange={(v) => patch({ irrigationMm: v })} />
      <p className="mt-3 text-sm font-bold text-ink">
        {L(lang, "طريقة الري (كفاءتها: كم يصل فعلًا للجذور)", "Irrigation method (how much truly reaches roots)")}
      </p>
      <ToggleRow lang={lang} value={state.method}
        label={L(lang, "طريقة الري", "Irrigation method")}
        options={[
          { id: "flood", ar: `غمر ${fmtPct(lang, IRRIGATION_EFFICIENCY.flood * 100)}`, en: `Flood ${IRRIGATION_EFFICIENCY.flood * 100}%` },
          { id: "sprinkler", ar: `رش ${fmtPct(lang, IRRIGATION_EFFICIENCY.sprinkler * 100)}`, en: `Sprinkler ${IRRIGATION_EFFICIENCY.sprinkler * 100}%` },
          { id: "drip", ar: `تنقيط ${fmtPct(lang, IRRIGATION_EFFICIENCY.drip * 100)}`, en: `Drip ${IRRIGATION_EFFICIENCY.drip * 100}%` },
        ]}
        onChange={(v) => patch({ method: v })} />

      <div className="mt-4 flex items-end gap-3 rounded-2xl border border-line bg-bg p-3.5">
        <div className="flex w-16 shrink-0 flex-col items-center" aria-hidden="true">
          <Leaf className="transition-all duration-500"
            style={{ color: leafTone, width: 22 + r.yieldFraction * 22, height: 22 + r.yieldFraction * 22 }} />
          <div className="w-1.5 rounded-full transition-all duration-500"
            style={{ height: plantHeight, background: leafTone }} />
          <div className="h-2.5 w-14 rounded-full" style={{ background: "var(--gold-soft)" }} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl font-black text-ink">
            {fmtDec(lang, r.yieldTPerFeddan, r.yieldTPerFeddan < 5 ? 2 : 1)}{" "}
            <span className="text-sm font-bold text-dim">
              {L(lang, CROP_INFO[state.crop].unitAr, CROP_INFO[state.crop].unitEn)}
            </span>
          </p>
          <p className="text-sm font-bold" style={{
            color: r.yieldFraction >= 0.9 ? "var(--good)" : r.yieldFraction >= 0.65 ? "var(--gold)" : "var(--bad)",
          }}>
            {fmtPct(lang, r.yieldFraction * 100)}{" "}
            {L(lang, "من المحصول الممكن", "of potential yield")}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-dim">
            {L(lang, "العامل المحدِّد الآن: ", "Limiting factor now: ")}
            <span className="font-bold text-ink">
              {L(lang, LIMITING_INFO[r.limiting]?.ar ?? "", LIMITING_INFO[r.limiting]?.en ?? "")}
            </span>
          </p>
          {r.excessN > 0 && (
            <p className="mt-1 text-sm font-bold leading-relaxed" style={{ color: "var(--bad)" }} role="status">
              {L(lang,
                `نيتروجين زائد ${fmtNum(lang, r.excessN)} كجم/فدان: لن يرفع المحصول، وسيتسرّب مع ماء الصرف ملوثًا المياه الجوفية.`,
                `Excess nitrogen ${Math.round(r.excessN)} kg/feddan: it will not raise yield and will leach into groundwater.`)}
            </p>
          )}
          {done && r.yieldFraction >= 0.9 && r.excessN <= 0 && (
            <p className="mt-1 flex items-center gap-1.5 text-sm font-black" style={{ color: "var(--good)" }} role="status">
              <Check className="h-4 w-4" />
              {L(lang, "حصاد ممتاز بلا هدر نيتروجين — التحدي اكتمل!", "Excellent harvest with no nitrogen waste — challenge complete!")}
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Readout label={L(lang, "الماء الفعلي الواصل للجذور", "Water truly reaching roots")}
          value={`${fmtNum(lang, r.effectiveWaterMm)} ${L(lang, "مم", "mm")}`} />
        <Readout label={L(lang, "إنتاجية الماء", "Water productivity")}
          value={`${fmtDec(lang, r.waterProductivityKgPerM3, 2)} ${L(lang, "كجم/م³", "kg/m³")}`} />
        <Readout label={L(lang, "العامل الأندر (ليبج)", "Scarcest factor (Liebig)")}
          value={fmtPct(lang, Math.min(r.factorN, r.factorP, r.factorK, r.factorWater, r.factorPh) * 100)}
          tone={r.yieldFraction >= 0.9 ? "good" : "gold"} />
      </div>
      <ScoreBar lang={lang} label={L(lang, "كفاية النيتروجين", "Nitrogen sufficiency")} pct={r.factorN * 100} />
      <ScoreBar lang={lang} label={L(lang, "كفاية الفوسفور", "Phosphorus sufficiency")} pct={r.factorP * 100} />
      <ScoreBar lang={lang} label={L(lang, "كفاية البوتاسيوم", "Potassium sufficiency")} pct={r.factorK * 100} />
      <ScoreBar lang={lang} label={L(lang, "كفاية الماء", "Water sufficiency")} pct={r.factorWater * 100} />
      <ScoreBar lang={lang} label={L(lang, "ملاءمة الحموضة", "pH suitability")} pct={r.factorPh * 100} />

      <DiagnosisGame lang={lang} />
    </StationShell>
  );
}

// Deficiency-symptom diagnosis: read the leaf, name the element.
const DIAGNOSIS_CASES = [
  {
    ar: "الأوراق القديمة السفلية تصفر كلها بالتساوي والنمو بطيء، والحديثة خضراء.",
    en: "Older lower leaves yellow evenly and growth is slow; new leaves stay green.",
    answer: "n",
    whyAr: "النيتروجين عنصر متحرك: النبات يسحبه من الأوراق القديمة للحديثة فتصفر القديمة أولًا.",
    whyEn: "Nitrogen is mobile: the plant pulls it from old leaves to new ones, so old leaves yellow first.",
  },
  {
    ar: "الأوراق داكنة مائلة للبنفسجي، والجذور قصيرة والإزهار متأخر.",
    en: "Leaves are dark and purplish, roots short, flowering delayed.",
    answer: "p",
    whyAr: "نقص الفوسفور يراكم صبغات الأنثوسيانين البنفسجية ويضعف الجذور والطاقة.",
    whyEn: "Phosphorus shortage builds purple anthocyanin pigments and weakens roots and energy transfer.",
  },
  {
    ar: "حواف الأوراق القديمة محترقة بنية كأنها جفت، والثمار صغيرة رديئة.",
    en: "Edges of older leaves are scorched brown as if dried, fruit small and poor.",
    answer: "k",
    whyAr: "البوتاسيوم ينظم فتح الثغور والماء؛ نقصه يحرق حواف الأوراق ويضعف جودة الثمر.",
    whyEn: "Potassium regulates stomata and water; its shortage scorches leaf edges and ruins fruit quality.",
  },
  {
    ar: "الأوراق الحديثة صفراء بين عروق خضراء واضحة، والقديمة سليمة، والتربة قلوية.",
    en: "Young leaves are yellow between clearly green veins, old leaves fine, soil alkaline.",
    answer: "fe",
    whyAr: "الحديد غير متحرك ويختفي في القلوية، فتصفر الأوراق الحديثة بين العروق.",
    whyEn: "Iron is immobile and vanishes in alkaline soil, so young leaves yellow between the veins.",
  },
  {
    ar: "اصفرار بين عروق الأوراق القديمة أولًا مع بقاء العروق خضراء.",
    en: "Yellowing between the veins of older leaves first, veins staying green.",
    answer: "mg",
    whyAr: "المغنيسيوم قلب جزيء الكلوروفيل ومتحرك، فنقصه يظهر بين عروق الأوراق القديمة.",
    whyEn: "Magnesium sits at the heart of chlorophyll and is mobile, so shortage shows between old-leaf veins.",
  },
  {
    ar: "طرف ثمرة الطماطم المقابل للعنق أسود غائر رغم أن التربة فيها كالسيوم.",
    en: "The blossom end of tomato fruit is black and sunken although the soil has calcium.",
    answer: "ca",
    whyAr: "عفن الطرف الزهري: الكالسيوم يتحرك مع الماء فقط، فالري المتذبذب يمنعه من الوصول لطرف الثمرة.",
    whyEn: "Blossom-end rot: calcium moves only with water, so uneven irrigation starves the fruit tip.",
  },
];
const DIAGNOSIS_OPTIONS = [
  { id: "n", ar: "نيتروجين N", en: "Nitrogen N" },
  { id: "p", ar: "فوسفور P", en: "Phosphorus P" },
  { id: "k", ar: "بوتاسيوم K", en: "Potassium K" },
  { id: "fe", ar: "حديد Fe", en: "Iron Fe" },
  { id: "mg", ar: "مغنيسيوم Mg", en: "Magnesium Mg" },
  { id: "ca", ar: "كالسيوم Ca", en: "Calcium Ca" },
];

function DiagnosisGame({ lang }: { lang: Lang }) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const current = DIAGNOSIS_CASES[idx];

  const pick = (id: string) => {
    if (picked !== null || !current) return;
    setPicked(id);
    if (id === current.answer) setScore((s) => s + 1);
  };
  const next = () => {
    setPicked(null);
    if (idx + 1 >= DIAGNOSIS_CASES.length) setFinished(true);
    else setIdx(idx + 1);
  };
  const restart = () => {
    setIdx(0); setPicked(null); setScore(0); setFinished(false);
  };

  return (
    <div className="mt-5 border-t border-line pt-4">
      <p className="flex items-center gap-2 font-display text-sm font-black text-ink">
        <Beaker className="h-4 w-4 text-accent" />
        {L(lang, "عيادة الأوراق: شخّص نقص العنصر", "Leaf Clinic: Diagnose the Deficiency")}
        <span className="ms-auto text-dim" dir="ltr">
          {fmtStr(lang, `${Math.min(idx + 1, DIAGNOSIS_CASES.length)}/${DIAGNOSIS_CASES.length}`)}
        </span>
      </p>
      {finished ? (
        <div className="pop-in mt-3 text-center">
          <p className="font-display text-base font-bold text-ink">
            {L(lang,
              `شخّصت ${fmtNum(lang, score)} من ${fmtNum(lang, DIAGNOSIS_CASES.length)} حالات صح`,
              `You diagnosed ${score} of ${DIAGNOSIS_CASES.length} cases correctly`)}
          </p>
          <button type="button" onClick={restart}
            className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-bg px-4 font-display text-sm font-bold text-ink">
            <RotateCcw className="h-4 w-4" />
            {L(lang, "العب من جديد", "Play again")}
          </button>
        </div>
      ) : current ? (
        <div className="pop-in mt-2" key={idx}>
          <p className="text-sm leading-relaxed text-dim">{L(lang, current.ar, current.en)}</p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {DIAGNOSIS_OPTIONS.map((o) => {
              const isAnswer = o.id === current.answer;
              const isPicked = picked === o.id;
              return (
                <button key={o.id} type="button" disabled={picked !== null}
                  onClick={() => pick(o.id)}
                  className="min-h-11 rounded-2xl border-2 px-3 font-display text-sm font-bold text-ink"
                  style={{
                    borderColor: picked !== null && isAnswer ? "var(--good)"
                      : isPicked ? "var(--bad)" : "var(--border)",
                    background: picked !== null && isAnswer ? "var(--good-soft)"
                      : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  {L(lang, o.ar, o.en)}
                  {picked !== null && isAnswer && (
                    <Check className="ms-1.5 inline h-4 w-4" style={{ color: "var(--good)" }} />
                  )}
                  {isPicked && !isAnswer && (
                    <X className="ms-1.5 inline h-4 w-4" style={{ color: "var(--bad)" }} />
                  )}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <>
              <p className="mt-2.5 rounded-2xl p-3 text-sm font-bold leading-relaxed"
                style={{
                  background: picked === current.answer ? "var(--good-soft)" : "var(--bad-soft)",
                  color: picked === current.answer ? "var(--good)" : "var(--bad)",
                }} role="status">
                {L(lang, current.whyAr, current.whyEn)}
              </p>
              <button type="button" onClick={next}
                className="mt-2.5 flex min-h-11 w-full items-center justify-center rounded-2xl bg-accent px-4 font-display text-sm font-bold text-white">
                {idx + 1 >= DIAGNOSIS_CASES.length
                  ? L(lang, "شاهد النتيجة", "See the result")
                  : L(lang, "الحالة التالية", "Next case")}
              </button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------
// Station 4 — the irrigation bucket (8-week water balance).
// ------------------------------------------------------------------
const BUCKET_SOILS = [
  { id: "sand", ar: "رملية", en: "Sandy", texture: { sand: 90, silt: 5, clay: 5 } },
  { id: "loam", ar: "طميية", en: "Loam", texture: { sand: 40, silt: 40, clay: 20 } },
  { id: "clay", ar: "طينية", en: "Clay", texture: { sand: 20, silt: 20, clay: 60 } },
] as const;

function BucketStation({ lang, done, onDone }: {
  lang: Lang; done: boolean; onDone: () => void;
}) {
  const [soilId, setSoilId] = useState<(typeof BUCKET_SOILS)[number]["id"]>("loam");
  const [et, setEt] = useState(35);
  const [weekly, setWeekly] = useState(25);
  const [method, setMethod] = useState<IrrigationMethod>("flood");
  const soil = BUCKET_SOILS.find((s) => s.id === soilId) ?? BUCKET_SOILS[1];
  const input = {
    texture: soil.texture, rootDepthMm: 600,
    weeklyEtMm: et, weeklyIrrigationMm: weekly, method,
  };
  const r = runBucket(input);
  const stressLine = r.capacityMm - r.readilyAvailableMm;

  const apply = (next: typeof input) => {
    const res = runBucket(next);
    if (res.stressWeeks === 0 && res.totalDrainageMm <= 20 && res.totalAppliedMm <= 360) {
      onDone();
    }
  };

  const status = r.stressWeeks > 0
    ? {
        tone: "var(--bad)", bg: "var(--bad-soft)",
        ar: `المحصول عطش في ${fmtNum(lang, r.stressWeeks)} من الأسابيع الثمانية: الرطوبة نزلت تحت خط الإجهاد. زوّد الماء أو حسّن كفاءة الطريقة.`,
        en: `The crop thirsted in ${r.stressWeeks} of the eight weeks: moisture fell below the stress line. Add water or improve method efficiency.`,
      }
    : r.totalDrainageMm > 20
      ? {
          tone: "var(--gold)", bg: "var(--gold-soft)",
          ar: `لا عطش، لكن ${fmtNum(lang, r.totalDrainageMm)} مم تسرّبت تحت الجذور حاملة النترات معها. قلّل الجرعة أو اسقِ بكميات أصغر وأقرب.`,
          en: `No thirst, but ${Math.round(r.totalDrainageMm)} mm drained below the roots carrying nitrate with it. Reduce the dose or water smaller and oftener.`,
        }
      : r.totalAppliedMm > 360
        ? {
            tone: "var(--gold)", bg: "var(--gold-soft)",
            ar: "رطوبة مثالية لكن بماء كثير. جرّب التنقيط: كفاءته الأعلى تصل بالماء نفسه إلى الجذور بكمية مضافة أقل.",
            en: "Perfect moisture but with too much water. Try drip: its higher efficiency reaches the roots with less applied.",
          }
        : {
            tone: "var(--good)", bg: "var(--good-soft)",
            ar: "ريّ متوازن: لا عطش ولا هدر. هكذا تُدار المياه في الحقل الذكي.",
            en: "Balanced irrigation: no thirst, no waste. This is how a smart field manages water.",
          };

  return (
    <StationShell icon={<Droplets className="h-5 w-5" />}
      title={L(lang, "دلو الري: ثمانية أسابيع من الماء", "The Irrigation Bucket: Eight Weeks of Water")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "منطقة الجذور (٦٠ سم) دلوٌ سعته الماء المتاح للنبات بين السعة الحقلية ونقطة الذبول. كل أسبوع يضيف الري ويخصم البخر-نتح، وما فاض عن السعة يتصرف تحت الجذور، وإذا نزلت الرطوبة تحت نصف المتاح بدأ إجهاد العطش. الرمل دلّوه صغير، والطميية والطينية أكبر.",
          "The root zone (60 cm) is a bucket whose capacity is plant-available water between field capacity and wilting point. Each week irrigation adds and evapotranspiration subtracts; overflow drains below the roots, and below half the available water, thirst stress begins. Sand's bucket is small; loam and clay hold far more.")}
      </p>
      <p className="mt-3 text-sm font-bold text-ink">{L(lang, "تربة الحقل", "Field soil")}</p>
      <ToggleRow lang={lang} value={soilId}
        label={L(lang, "تربة الحقل", "Field soil")}
        options={BUCKET_SOILS.map((s) => ({ id: s.id, ar: s.ar, en: s.en }))}
        onChange={(v) => {
          setSoilId(v);
          const next = BUCKET_SOILS.find((s) => s.id === v) ?? BUCKET_SOILS[1];
          apply({ ...input, texture: next.texture });
        }} />
      <SliderRow lang={lang}
        label={L(lang, "البخر-نتح الأسبوعي للمحصول (مم)", "Weekly crop evapotranspiration (mm)")}
        valueText={`${fmtNum(lang, et)} ${L(lang, "مم/أسبوع", "mm/week")}`}
        min={20} max={50} step={1} value={et}
        onChange={(v) => { setEt(v); apply({ ...input, weeklyEtMm: v }); }} />
      <SliderRow lang={lang}
        label={L(lang, "ماء الري المضاف أسبوعيًا (مم)", "Irrigation applied weekly (mm)")}
        valueText={`${fmtNum(lang, weekly)} ${L(lang, "مم/أسبوع", "mm/week")}`}
        min={0} max={80} step={1} value={weekly}
        onChange={(v) => { setWeekly(v); apply({ ...input, weeklyIrrigationMm: v }); }} />
      <p className="mt-3 text-sm font-bold text-ink">{L(lang, "طريقة الري", "Irrigation method")}</p>
      <ToggleRow lang={lang} value={method}
        label={L(lang, "طريقة الري", "Irrigation method")}
        options={[
          { id: "flood", ar: "غمر", en: "Flood" },
          { id: "sprinkler", ar: "رش", en: "Sprinkler" },
          { id: "drip", ar: "تنقيط", en: "Drip" },
        ]}
        onChange={(v) => { setMethod(v); apply({ ...input, method: v }); }} />

      <div className="mt-4 grid grid-cols-4 gap-2">
        <Readout label={L(lang, "سعة الدلو (ماء متاح)", "Bucket capacity (available)")}
          value={`${fmtNum(lang, r.capacityMm)} ${L(lang, "مم", "mm")}`} />
        <Readout label={L(lang, "الماء المضاف الكلي", "Total applied")}
          value={`${fmtNum(lang, r.totalAppliedMm)} ${L(lang, "مم", "mm")}`}
          tone={r.totalAppliedMm <= 360 ? "good" : "gold"} />
        <Readout label={L(lang, "المتصرف تحت الجذور", "Drained below roots")}
          value={`${fmtNum(lang, r.totalDrainageMm)} ${L(lang, "مم", "mm")}`}
          tone={r.totalDrainageMm <= 20 ? "good" : "bad"} />
        <Readout label={L(lang, "أسابيع الإجهاد", "Stress weeks")}
          value={`${fmtNum(lang, r.stressWeeks)}/${fmtNum(lang, 8)}`}
          tone={r.stressWeeks === 0 ? "good" : "bad"} />
      </div>

      <div className="mt-4 flex items-end gap-1.5" role="img"
        aria-label={L(lang,
          `رطوبة الأسابيع الثمانية بالمم: ${r.weeks.map((w) => fmtNum(lang, w.moistureMm)).join("، ")}`,
          `Eight weeks of moisture in mm: ${r.weeks.map((w) => Math.round(w.moistureMm)).join(", ")}`)}>
        {r.weeks.map((w, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-[10px] font-black text-dim">{fmtNum(lang, w.moistureMm)}</span>
            <div className="relative w-full rounded-t-lg transition-all duration-300"
              style={{
                height: `${14 + (w.moistureMm / Math.max(1, r.capacityMm)) * 74}px`,
                background: w.stressed ? "var(--bad)" : "var(--accent)",
                opacity: w.stressed ? 0.85 : 0.75,
              }} />
            <span className="text-[10px] font-bold text-dim">
              {L(lang, `أ${fmtNum(lang, i + 1)}`, `W${i + 1}`)}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-1.5 text-center text-[11px] font-bold text-dim">
        {L(lang,
          `رطوبة نهاية كل أسبوع (مم) — خط الإجهاد عند ${fmtNum(lang, stressLine)} مم، والأعمدة الحمراء أسابيع عطش`,
          `End-of-week moisture (mm) — stress line at ${Math.round(stressLine)} mm, red bars are thirsty weeks`)}
      </p>

      <p className="mt-3 rounded-2xl p-3 text-sm font-bold leading-relaxed"
        style={{ background: status.bg, color: status.tone }} role="status">
        {L(lang, status.ar, status.en)}
        {done && r.stressWeeks === 0 && r.totalDrainageMm <= 20 && r.totalAppliedMm <= 360
          ? L(lang, " التحدي اكتمل!", " Challenge complete!") : ""}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS = [
  {
    ar: "مم تتكون التربة؟", en: "What is soil made of?",
    bodyAr: "التربة الصحية تقريبًا نصفها مسام (هواء وماء) ونصفها مواد صلبة: نحو ٤٥٪ معدنية (رمل وغرين وطين من تفتت الصخور) و٥٪ مادة عضوية من بقايا النبات والحيوان. المادة العضوية رغم قلتها تربط الحبيبات في تجمعات، وتحتفظ بالماء والعناصر، وتغذي كائنات التربة. طمي النيل الذي بنى زراعة مصر غرينٌ حملته الفيضانات آلاف السنين.",
    bodyEn: "Healthy soil is roughly half pore space (air and water) and half solids: about 45% mineral (sand, silt and clay from weathered rock) and 5% organic matter from plant and animal remains. That small organic share binds particles into aggregates, holds water and nutrients, and feeds soil life. The Nile silt that built Egyptian farming is alluvium carried by floods for thousands of years.",
  },
  {
    ar: "القوام يقرر الماء والهواء", en: "Texture decides water and air",
    bodyAr: "حبيبات الطين مجهرية وسطحها ضخم، فتحتفظ بالماء والعناصر بقوة لكن مسامها ضيقة بطيئة الصرف والتهوية. الرمل عكسه تمامًا. والطميية المتوازنة تجمع الميزتين. الماء المتاح للنبات هو ما بين السعة الحقلية (بعد صرف الفائض) ونقطة الذبول (حيث يعجز النبات عن الشفط)، وهو أكبر ما يكون في الترب الغرينية والطميية لا في الطين الثقيل رغم احتفاظه الكلي الأعلى.",
    bodyEn: "Clay particles are microscopic with a huge surface area, so they hold water and nutrients strongly but their pores are narrow, slow to drain and breathe. Sand is the opposite. Balanced loam combines both virtues. Plant-available water lies between field capacity (after excess drains) and wilting point (where plants can no longer suck), and it peaks in silty and loamy soils — not in heavy clay, despite clay's higher total holding.",
  },
  {
    ar: "الحموضة بوابة العناصر", en: "pH is the nutrient gate",
    bodyAr: "عند pH ٦–٧ تتوفر معظم العناصر معًا. في الحموضة القوية يذوب الألومنيوم سامًا ويرتبط الفوسفور بالحديد، وفي القلوية يرتبط الفوسفور بالكالسيوم ويختفي الحديد والزنك فتصفر الأوراق الحديثة. الجير يرفع pH والكبريت يخفضه ببطء. أراضي مصر القديمة غالبًا قلوية قليلًا (٧٫٥–٨) بفعل كربونات الكالسيوم، لذلك يظهر نقص الحديد والزنك فيها كثيرًا.",
    bodyEn: "At pH 6–7 most nutrients are available together. In strong acid, aluminium dissolves toxically and phosphorus binds to iron; in alkali, phosphorus binds to calcium and iron and zinc vanish, yellowing young leaves. Lime raises pH, sulfur lowers it slowly. Egypt's old lands are often slightly alkaline (7.5–8) from calcium carbonate, which is why iron and zinc deficiency show up so often there.",
  },
  {
    ar: "NPK وقانون الأندر", en: "NPK and the law of the scarcest",
    bodyAr: "النيتروجين للأوراق والبروتين، والفوسفور للجذور والإزهار ونقل الطاقة، والبوتاسيوم لتنظيم الماء وجودة الثمر ومقاومة الأمراض. قانون ليبج: المحصول يقف عند العنصر الأندر، فلا يعوّض فائض عنصرٍ نقصَ آخر. والاستجابة للسماد متناقصة: أول كمية تعطي أكبر زيادة، ثم تقل الفائدة حتى تنعدم وتبدأ الخسارة والتلوث. البقوليات كالفول تثبّت نيتروجين الهواء ببكتيريا العقد الجذرية فتخصّب الأرض لمن بعدها.",
    bodyEn: "Nitrogen builds leaves and protein, phosphorus roots, flowers and energy transfer, potassium water regulation, fruit quality and disease resistance. Liebig's law: yield stops at the scarcest element, so a surplus of one never replaces a shortage of another. Fertiliser response diminishes: the first dose gives the biggest gain, then returns fade until only cost and pollution remain. Legumes like faba bean fix air nitrogen with root-nodule bacteria, enriching the soil for the next crop.",
  },
  {
    ar: "الري: كفاءة لا كمية فقط", en: "Irrigation: efficiency, not just amount",
    bodyAr: "من كل ١٠٠ لتر ري غمر يصل للجذور نحو ٥٥ فقط، والباقي يتبخر أو يتصرف أو يجري سطحيًا؛ الرش يوصل نحو ٧٥ والتنقيط نحو ٩٠ لأنه يضع الماء عند الجذر قطرة قطرة. الري الزائد لا يفيد: يخنق الجذور بلا هواء ويغسل النترات إلى المياه الجوفية. والري الناقص في مراحل حساسة كالإزهار يضرب المحصول أكثر من نقصه في غيرها. في بلد يعتمد على النيل، إنتاجية كل متر مكعب هي السؤال الحقيقي.",
    bodyEn: "Of every 100 litres of flood irrigation only about 55 reach the roots; the rest evaporates, drains or runs off. Sprinklers deliver about 75 and drip about 90, placing water drop by drop at the root. Excess irrigation does not help: it suffocates roots and washes nitrate into groundwater. Shortage at sensitive stages like flowering hurts yield far more than at other times. In a Nile-dependent country, productivity per cubic metre is the real question.",
  },
  {
    ar: "حماية التربة: ملوحة وتعرية ودورة زراعية", en: "Protecting soil: salinity, erosion, rotation",
    bodyAr: "الري بماء مالح أو صرف ضعيف يراكم الأملاح حتى تحرق الجذور، والغسيل مع صرف جيد هو العلاج. التعرية بالرياح والماء تجرف الطبقة السطحية الخصبة التي تكونت في قرون خلال سنوات. والدورة الزراعية — تناوب بقولي وحبوب وخضروات — تكسر دورات الآفات وتعيد النيتروجين وتوازن استهلاك العناصر، وهي حكمة مصرية قديمة ما زالت أساس الزراعة المستدامة.",
    bodyEn: "Irrigating with salty water or poor drainage accumulates salts until they burn roots; leaching with good drainage is the cure. Wind and water erosion strip the fertile topsoil that took centuries to form within a few years. Crop rotation — alternating legumes, cereals and vegetables — breaks pest cycles, returns nitrogen and balances nutrient use: ancient Egyptian wisdom that remains the basis of sustainable farming.",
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
  add(
    "تربة فيها رمل ٤٠٪ وطين ٢٠٪. كم نسبة الغرين؟",
    "A soil has 40% sand and 20% clay. What is the silt share?",
    { ar: "٤٠٪", en: "40%" },
    [
      { ar: "٢٠٪", en: "20%" },
      { ar: "٦٠٪", en: "60%" },
      { ar: "١٠٠٪", en: "100%" },
    ],
  );
  const loamProps = textureProps({ sand: 40, silt: 40, clay: 20 });
  add(
    "الماء المتاح للنبات في تربة هو الفرق بين ماذا وماذا؟",
    "Plant-available water in a soil is the difference between what and what?",
    {
      ar: `السعة الحقلية ونقطة الذبول (في الطميية نحو ${fmtNum("ar", loamProps.availableWaterPct)}٪)`,
      en: `Field capacity and wilting point (about ${Math.round(loamProps.availableWaterPct)}% in loam)`,
    },
    [
      { ar: "نسبة الرمل ونسبة الطين", en: "Sand share and clay share" },
      { ar: "حموضة التربة وقلويتها", en: "Soil acidity and alkalinity" },
      { ar: "ماء الري وماء المطر", en: "Irrigation water and rainwater" },
    ],
  );
  add(
    "أي تربة تصرّف الماء أسرع وتجف أولًا؟",
    "Which soil drains fastest and dries first?",
    { ar: "الرملية", en: "Sandy soil" },
    [
      { ar: "الطينية الثقيلة", en: "Heavy clay" },
      { ar: "الطميية المتوازنة", en: "Balanced loam" },
      { ar: "الغرينية", en: "Silt soil" },
    ],
  );
  const alkIron = phAvailability(8.5).iron;
  add(
    "تربة قلوية pH ٨٫٥ والأوراق الحديثة صفراء بين عروق خضراء. النقص الأرجح؟",
    "Alkaline soil at pH 8.5, young leaves yellow between green veins. The likely deficiency?",
    {
      ar: `الحديد — توفره هنا نحو ${fmtPct("ar", alkIron * 100)} فقط`,
      en: `Iron — its availability here is only about ${Math.round(alkIron * 100)}%`,
    },
    [
      { ar: "النيتروجين، لأنه يصفر الأوراق الحديثة أولًا", en: "Nitrogen, because it yellows young leaves first" },
      { ar: "البوتاسيوم، لأنه يحرق العروق", en: "Potassium, because it scorches veins" },
      { ar: "لا نقص؛ هذا لون طبيعي", en: "No deficiency; this is a normal colour" },
    ],
  );
  add(
    "تربة حمضية pH ٤٫٥. ما الإصلاح الصحيح؟",
    "An acid soil at pH 4.5. What is the correct correction?",
    { ar: "إضافة الجير لرفع pH", en: "Add lime to raise pH" },
    [
      { ar: "إضافة الكبريت لرفع pH", en: "Add sulfur to raise pH" },
      { ar: "إضافة سماد نيتروجين فقط", en: "Add nitrogen fertiliser only" },
      { ar: "الري الغزير لغسل الحموضة", en: "Heavy irrigation to wash out acidity" },
    ],
  );
  add(
    "محصول ينقصه البوتاسيوم بشدة. ماذا يفعل نيتروجين إضافي كثير؟",
    "A crop is severely short of potassium. What will lots of extra nitrogen do?",
    {
      ar: "لا يعوّض النقص؛ المحصول يقف عند العنصر الأندر (قانون ليبج)",
      en: "It cannot replace the shortage; yield stops at the scarcest element (Liebig's law)",
    },
    [
      { ar: "يعوّض البوتاسيوم تمامًا", en: "Fully replaces the potassium" },
      { ar: "يحوّل النيتروجين إلى بوتاسيوم في التربة", en: "Turns nitrogen into potassium in the soil" },
      { ar: "يضاعف المحصول", en: "Doubles the yield" },
    ],
  );
  add(
    "لماذا يحتاج الفول البلدي سماد نيتروجين قليلًا جدًا؟",
    "Why does faba bean need very little nitrogen fertiliser?",
    {
      ar: "بكتيريا العقد الجذرية تثبّت نيتروجين الهواء له",
      en: "Root-nodule bacteria fix air nitrogen for it",
    },
    [
      { ar: "لأنه لا يحتاج نيتروجين أصلًا", en: "Because it needs no nitrogen at all" },
      { ar: "لأنه يمتص النيتروجين من ماء الري فقط", en: "Because it absorbs nitrogen only from irrigation water" },
      { ar: "لأن بذوره كبيرة", en: "Because its seeds are large" },
    ],
  );
  const dripEff = Math.round(500 * IRRIGATION_EFFICIENCY.drip);
  const floodEff = Math.round(500 * IRRIGATION_EFFICIENCY.flood);
  add(
    "أضفت ٥٠٠ مم ريًا. كم يصل للجذور بالتنقيط مقابل الغمر تقريبًا؟",
    "You apply 500 mm of irrigation. About how much reaches roots by drip versus flood?",
    {
      ar: `تنقيط ${fmtNum("ar", dripEff)} مم، غمر ${fmtNum("ar", floodEff)} مم`,
      en: `Drip ${dripEff} mm, flood ${floodEff} mm`,
    },
    [
      { ar: "كلاهما ٥٠٠ مم", en: "Both 500 mm" },
      { ar: `تنقيط ${fmtNum("ar", floodEff)} مم، غمر ${fmtNum("ar", dripEff)} مم`, en: `Drip ${floodEff} mm, flood ${dripEff} mm` },
      { ar: "تنقيط ١٠٠ مم، غمر ٤٥٠ مم", en: "Drip 100 mm, flood 450 mm" },
    ],
  );
  add(
    "أوراق قديمة صفراء كلها والأحدث خضراء. النقص الأرجح؟",
    "Older leaves are fully yellow, newer ones green. The likely deficiency?",
    { ar: "النيتروجين، لأنه متحرك ويُسحب للأوراق الحديثة", en: "Nitrogen, because it is mobile and pulled to new leaves" },
    [
      { ar: "الحديد، لأنه يظهر في القديمة أولًا", en: "Iron, because it shows in old leaves first" },
      { ar: "الكالسيوم، لأنه يصفر الأوراق كلها", en: "Calcium, because it yellows whole leaves" },
      { ar: "الفوسفور، لأنه يصفر بلا بنفسجي", en: "Phosphorus, because it yellows without purple" },
    ],
  );
  add(
    "ما خطر التسميد النيتروجيني الزائد عن حاجة المحصول؟",
    "What is the danger of nitrogen fertiliser beyond the crop's need?",
    {
      ar: "يتسرّب نترات مع ماء الصرف ملوثًا المياه الجوفية دون زيادة محصول",
      en: "It leaches as nitrate into groundwater with no yield gain",
    },
    [
      { ar: "يحوّل التربة إلى رمل", en: "It turns soil into sand" },
      { ar: "يوقف المطر", en: "It stops the rain" },
      { ar: "لا خطر؛ الزائد يختفي", en: "No danger; the excess vanishes" },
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
        kind: "soil",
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
              "٨ أسئلة عن القوام والحموضة وNPK والري — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on texture, pH, NPK and irrigation — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Sprout className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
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
export function SoilLabScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<SoilStore>(() => loadStore());
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);
  const update = (fn: (s: SoilStore) => SoilStore) => {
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
          <Sprout className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر التربة والزراعة", "Soil & Agriculture Lab")}</span>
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
              "من حبيبة رمل إلى حصاد فدان: اصنع التربة بقوامها، وظبط حموضتها حتى تتاح العناصر، وسمّد واسقِ ستة محاصيل مصرية حتى الحصاد، ووازِن دلو الري ثمانية أسابيع بلا عطش ولا هدر. ادخل المختبر واكسب شارة «خبير التربة والزراعة».",
              "From a grain of sand to a feddan's harvest: build soil by its texture, tune its pH until nutrients unlock, fertilise and irrigate six Egyptian crops to harvest, and balance the irrigation bucket for eight weeks with no thirst and no waste. Enter the lab and earn the “Soil & Agriculture Expert” badge.")}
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
                "شارة «خبير التربة والزراعة» — خلّصت التحديات الستة كلها!",
                "The “Soil & Agriculture Expert” badge — you finished all six challenges!")}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><Layers className="h-3.5 w-3.5" /> {L(lang, "قوام التربة", "Soil texture")}</span>
            <span className="flex items-center gap-1"><FlaskConical className="h-3.5 w-3.5" /> {L(lang, "الحموضة pH", "Soil pH")}</span>
            <span className="flex items-center gap-1"><Leaf className="h-3.5 w-3.5" /> {L(lang, "عناصر NPK", "NPK nutrients")}</span>
            <span className="flex items-center gap-1"><Droplets className="h-3.5 w-3.5" /> {L(lang, "كفاءة الري", "Irrigation efficiency")}</span>
            <span className="flex items-center gap-1"><Scale className="h-3.5 w-3.5" /> {L(lang, "قانون ليبج", "Liebig's law")}</span>
          </p>
        </section>

        <TextureStation lang={lang} tasks={store.textureTasks}
          onTask={(id) => update((s) =>
            s.textureTasks.includes(id) ? s : { ...s, textureTasks: [...s.textureTasks, id] })} />
        <PhStation lang={lang} tasks={store.phTasks}
          onTask={(id) => update((s) =>
            s.phTasks.includes(id) ? s : { ...s, phTasks: [...s.phTasks, id] })} />
        <CropStation lang={lang} done={store.cropDone}
          onDone={() => update((s) =>
            s.cropDone ? s : { ...s, cropDone: true })} />
        <BucketStation lang={lang} done={store.bucketDone}
          onDone={() => update((s) =>
            s.bucketDone ? s : { ...s, bucketDone: true })} />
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
                "ملعقة صغيرة من تربة خصبة فيها كائنات حية أكثر من سكان الأرض: بكتيريا وفطريات وديدان تصنع الخصوبة التي نعيش عليها.",
                "A teaspoon of fertile soil holds more living organisms than Earth has people: bacteria, fungi and worms manufacturing the fertility we live on.")}
            </span>
          </p>
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(lang,
                "أرقام المختبر نموذج تعليمي مبسط بقيم نموذجية للمحاصيل المصرية، لا توصية تسميد لحقل حقيقي؛ الحقل الحقيقي يبدأ بتحليل تربة.",
                "The lab's numbers are a simplified teaching model with typical Egyptian crop values, not a fertiliser prescription for a real field; a real field starts with a soil test.")}
            </span>
          </p>
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <Sprout className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(lang,
                "مصر تزرع نحو تسعة ملايين فدان بماء النيل، فكل نقطة كفاءة في الري والتسميد تعني غذاء أكثر بالماء نفسه.",
                "Egypt farms about nine million feddans with Nile water, so every point of irrigation and fertiliser efficiency means more food from the same water.")}
            </span>
          </p>
        </section>
      </div>
    </main>
  );
}
