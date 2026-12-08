// محطة تحلية المياه — the water-desalination station.
// (Batch queue #12 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Seawater reverse osmosis, hands-on, from the pure model in
// desalinationModel.ts: (1) the treatment train — intake screens,
// coagulation + media/ultrafiltration, 5 µm cartridge filters,
// dechlorination + antiscalant, the high-pressure pump with energy
// recovery, the RO membrane itself, and remineralisation +
// disinfection — explored stage by stage and then rebuilt in order
// from shuffled cards; (2) the RO control room — feed salinity,
// applied pressure, recovery target, temperature, membrane state
// and the energy-recovery device drive osmotic pressure, net
// driving pressure, flux, permeate and brine salinity, and specific
// energy consumption in kWh/m³; (3) the brine stream — exact salt
// mass balance, tonnes of salt per day, and diffuser dilution back
// toward ambient seawater; (4) post-treatment — pH, alkalinity,
// calcium and chlorine residual balanced so the water is neither
// corrosive nor scale-forming. Six learn cards, six challenges and
// an 8-question final quiz paying real account points through
// recordChallengeResult (kind "desalination", 2 points per correct
// answer). Progress persists on the device; finishing all six
// challenges earns the «مهندس تحلية المياه» badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, Beaker, BookOpen, Check, ChevronLeft, ChevronRight, Droplets,
  Factory, Filter, Flag, Gauge, GraduationCap, Leaf, Lightbulb, Moon,
  RotateCcw, Scale, ShieldCheck, Sparkles, Sun, Trophy, Waves, X, Zap,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
  BRACKISH_TDS, DRINKING_TDS_TARGET, MEDITERRANEAN_TDS, RED_SEA_TDS,
  SEAWATER_TDS, brinePlan, brineTds, judgePostTreatment,
  osmoticPressureBar, runReverseOsmosis,
  type MembraneState, type PostTreatment, type RoInput,
} from "./desalinationModel";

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
interface DesalStore {
  trainOrdered: boolean;
  roTasks: string[]; // "noflow" | "drinking" | "efficient"
  brineDone: boolean;
  postDone: boolean;
  cardsRead: number[];
  quizBest: number;
}
const STORE_KEY = "emtehanak-desalination-v1";
const EMPTY_STORE: DesalStore = {
  trainOrdered: false, roTasks: [], brineDone: false,
  postDone: false, cardsRead: [], quizBest: 0,
};
function loadStore(): DesalStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<DesalStore>;
    const nums = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
    const strs = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    return {
      trainOrdered: p.trainOrdered === true,
      roTasks: strs(p.roTasks),
      brineDone: p.brineDone === true,
      postDone: p.postDone === true,
      cardsRead: nums(p.cardsRead),
      quizBest: typeof p.quizBest === "number" && Number.isFinite(p.quizBest)
        ? p.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}
function saveStore(s: DesalStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

interface ChallengeDef {
  id: string; ar: string; en: string;
  done: (s: DesalStore) => boolean;
  progress: (s: DesalStore) => string;
}
const RO_TASK_IDS = ["noflow", "drinking", "efficient"];
const CHALLENGES: ChallengeDef[] = [
  {
    id: "train",
    ar: "رتّب مراحل محطة التحلية السبع من المأخذ حتى الحنفية",
    en: "Put the seven desalination stages in order, from intake to tap",
    done: (s) => s.trainOrdered,
    progress: (s) => (s.trainOrdered ? "1/1" : "0/1"),
  },
  {
    id: "ro",
    ar: "في غرفة التناضح: أوقف الإنتاج تحت الضغط الأسموزي، ثم اصنع ماء شرب أقل من ٥٠٠ ملجم/لتر باسترداد ٣٥٪ على الأقل، وبطاقة ٣ كيلوواط·ساعة/م³ أو أقل مع استرجاع الطاقة",
    en: "In the RO room: stall production below osmotic pressure, then make drinking water under 500 mg/L at 35%+ recovery and 3 kWh/m³ or less with energy recovery",
    done: (s) => RO_TASK_IDS.every((x) => s.roTasks.includes(x)),
    progress: (s) =>
      `${RO_TASK_IDS.filter((x) => s.roTasks.includes(x)).length}/3`,
  },
  {
    id: "brine",
    ar: "خفّف المحلول الملحي المركز بموزّع بحري حتى لا تزيد ملوحة الخليط عن ملوحة البحر بأكثر من ٣٥٠٠ ملجم/لتر",
    en: "Dilute the brine through an offshore diffuser until the mixture is no more than 3,500 mg/L saltier than the sea",
    done: (s) => s.brineDone,
    progress: (s) => (s.brineDone ? "1/1" : "0/1"),
  },
  {
    id: "post",
    ar: "وازِن الماء النهائي: حموضة وقلوية وكالسيوم وكلور متبقٍّ كلها في النطاق الآمن",
    en: "Balance the finished water: pH, alkalinity, calcium and chlorine residual all in the safe range",
    done: (s) => s.postDone,
    progress: (s) => (s.postDone ? "1/1" : "0/1"),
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
        <span>{fmtNum(lang, min)}</span>
        <span>{fmtNum(lang, max)}</span>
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
          className="min-h-11 flex-1 rounded-2xl border-2 px-3 font-display text-sm font-bold text-ink"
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

// ------------------------------------------------------------------
// Station 1 — the treatment train.
// ------------------------------------------------------------------
interface TrainStage {
  id: string; ar: string; en: string;
  removesAr: string; removesEn: string;
  passesAr: string; passesEn: string;
  skipAr: string; skipEn: string;
}
const TRAIN: TrainStage[] = [
  {
    id: "intake",
    ar: "مصفاة المأخذ", en: "Intake screens",
    removesAr: "الأسماك والأعشاب البحرية والحطام الكبير، وتحمي الحياة البحرية من الشفط",
    removesEn: "Fish, seaweed and large debris — and protects sea life from the suction",
    passesAr: "الماء والرمل والطحالب والأملاح الذائبة كلها",
    passesEn: "Water, sand, algae and all the dissolved salts",
    skipAr: "تنسد المضخات وتتأذى الكائنات البحرية عند فوهة السحب",
    skipEn: "Pumps clog and sea creatures are harmed at the intake mouth",
  },
  {
    id: "pretreat",
    ar: "الترويب والترشيح الدقيق", en: "Coagulation & fine filtration",
    removesAr: "المواد العالقة والطحالب ومعظم البكتيريا — بالترويب ثم مرشحات رملية أو ترشيح فائق UF",
    removesEn: "Suspended solids, algae and most bacteria — coagulation, then media filters or ultrafiltration (UF)",
    passesAr: "الأملاح الذائبة؛ ملوحة الماء لا تتغير تقريبًا هنا",
    passesEn: "Dissolved salts; the water is still just as salty here",
    skipAr: "تتغطى أغشية التناضح بطبقة قاذورات (fouling) ويهبط إنتاجها",
    skipEn: "The RO membranes coat with fouling and their production collapses",
  },
  {
    id: "cartridge",
    ar: "المرشح الخرطوشي ٥ ميكرومتر", en: "5 µm cartridge filter",
    removesAr: "آخر الجسيمات الدقيقة قبل المضخة والغشاء — حارس أخير رخيص يحمي أغلى جزء في المحطة",
    removesEn: "The last fine particles before pump and membrane — a cheap final guard for the plant's priciest part",
    passesAr: "الماء والأملاح الذائبة فقط تقريبًا",
    passesEn: "Almost only water and dissolved salts",
    skipAr: "تصل الجسيمات إلى الغشاء وتخدشه أو تسد قنواته الضيقة",
    skipEn: "Particles reach the membrane and scratch it or block its narrow channels",
  },
  {
    id: "chemical",
    ar: "إزالة الكلور ومضاد الترسب", en: "Dechlorination & antiscalant",
    removesAr: "الكلور الحر (بكربون نشط أو بيسلفيت) لأن الكلور يدمر غشاء البولي أميد، ومضاد الترسب يؤخر ترسيب كربونات وكبريتات الكالسيوم",
    removesEn: "Free chlorine (activated carbon or bisulfite) because chlorine destroys the polyamide membrane; antiscalant delays calcium carbonate and sulfate scale",
    passesAr: "ماء نظيف من الجسيمات، مالح كما هو، جاهز للضغط",
    passesEn: "Particle-free water, still salty, ready to be pressurised",
    skipAr: "يأكل الكلور الغشاء كيميائيًا، وتترسب الأملاح الصلبة على سطحه",
    skipEn: "Chlorine chemically eats the membrane and hard salts crust its surface",
  },
  {
    id: "pump",
    ar: "مضخة الضغط العالي واسترجاع الطاقة", en: "High-pressure pump & energy recovery",
    removesAr: "لا تزيل شيئًا — ترفع الضغط إلى ٥٥–٧٠ بار لماء البحر، وجهاز استرجاع الطاقة يأخذ ضغط المحلول المركز الخارج ويعيد معظمه إلى الماء الداخل",
    removesEn: "Removes nothing — it raises pressure to 55–70 bar for seawater, while the energy-recovery device takes the outgoing brine's pressure and returns most of it to the incoming feed",
    passesAr: "ماء مضغوط بقوة تفوق الضغط الأسموزي بكثير",
    passesEn: "Water pressurised far above its osmotic pressure",
    skipAr: "بلا ضغط كافٍ لا يعبر الماء الغشاء أصلًا، وبلا استرجاع طاقة تتضاعف فاتورة الكهرباء تقريبًا",
    skipEn: "Without enough pressure no water crosses the membrane at all; without energy recovery the electricity bill roughly doubles",
  },
  {
    id: "membrane",
    ar: "غشاء التناضح العكسي", en: "Reverse-osmosis membrane",
    removesAr: "أكثر من ٩٩٪ من الأملاح الذائبة: يعبر الماء النقي (permeate) وتبقى الأملاح في تيار مركز (brine)",
    removesEn: "Over 99% of dissolved salts: pure water passes (permeate) and the salts stay in a concentrated stream (brine)",
    passesAr: "ماء عذب قليل الأملاح جدًا — أنقى من ماء الحنفية المعتاد",
    passesEn: "Fresh water very low in minerals — purer than ordinary tap water",
    skipAr: "لا تحلية أصلًا؛ كل المراحل السابقة كانت تجهيزًا لهذه اللحظة",
    skipEn: "No desalination at all; every earlier stage was preparation for this moment",
  },
  {
    id: "post",
    ar: "إعادة الأملاح والتطهير", en: "Remineralisation & disinfection",
    removesAr: "لا تزيل — تضيف: كالسيوم وقلوية لتوازن الماء ومنع تآكل المواسير، ثم تطهير بالكلور أو الأشعة فوق البنفسجية قبل الخزانات والشبكة",
    removesEn: "Removes nothing — it adds: calcium and alkalinity to balance the water and stop pipe corrosion, then chlorine or UV disinfection before tanks and network",
    passesAr: "ماء شرب متوازن آمن يصل إلى الحنفية",
    passesEn: "Balanced, safe drinking water on its way to the tap",
    skipAr: "ماء نقي لكنه «جائع» للأملاح: يذيب معادن المواسير ويصدئها، وبلا مطهر قد تنمو فيه الميكروبات",
    skipEn: "Pure but mineral-hungry water dissolves pipe metals and corrodes them, and microbes can regrow without disinfectant",
  },
];

function TrainStation({ lang, ordered, onOrdered }: {
  lang: Lang; ordered: boolean; onOrdered: () => void;
}) {
  const [selected, setSelected] = useState(5); // start on the membrane
  const [deck, setDeck] = useState<TrainStage[]>(() => [
    TRAIN[5] as TrainStage, TRAIN[0] as TrainStage, TRAIN[6] as TrainStage,
    TRAIN[2] as TrainStage, TRAIN[4] as TrainStage, TRAIN[1] as TrainStage,
    TRAIN[3] as TrainStage,
  ]);
  const [picked, setPicked] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const stage = TRAIN[selected] as TrainStage;
  const nextExpected = TRAIN[picked.length];

  const pickCard = (s: TrainStage) => {
    if (picked.includes(s.id) || !nextExpected) return;
    if (s.id === nextExpected.id) {
      const next = [...picked, s.id];
      setPicked(next);
      setWrongId(null);
      if (next.length === TRAIN.length) onOrdered();
    } else {
      setMistakes((m) => m + 1);
      setWrongId(s.id);
    }
  };
  const resetGame = () => {
    let d = shuffle(TRAIN);
    if (d.every((s, i) => s.id === TRAIN[i]?.id)) d = [...d].reverse();
    setDeck(d);
    setPicked([]);
    setMistakes(0);
    setWrongId(null);
  };

  return (
    <StationShell icon={<Filter className="h-5 w-5" />}
      title={L(lang, "خط المعالجة: من البحر إلى الحنفية", "The Treatment Train: Sea to Tap")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "المحطة ليست غشاءً فقط؛ الغشاء هو قلبها، لكن سبع مراحل تعمل معًا: مراحل تحميه من القاذورات والكلور، ومضخة تدفع الماء عبره، ومرحلة أخيرة توازن الماء قبل الشبكة. اضغط أي مرحلة لترى ماذا تزيل وماذا تمرر وماذا يحدث لو تخطيناها.",
          "A plant is not just a membrane; the membrane is its heart, but seven stages work together: stages that protect it from fouling and chlorine, a pump that pushes water through it, and a final stage that balances the water before the network. Tap any stage to see what it removes, what it passes, and what happens if it is skipped.")}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {TRAIN.map((s, i) => (
          <button key={s.id} type="button" aria-pressed={selected === i}
            aria-label={L(lang, `استكشف مرحلة: ${s.ar}`, `Explore stage: ${s.en}`)}
            onClick={() => setSelected(i)}
            className={`min-h-12 rounded-2xl border-2 px-3 text-start font-display text-sm font-bold text-ink ${i === TRAIN.length - 1 ? "col-span-2" : ""}`}
            style={{
              borderColor: selected === i ? "var(--accent)" : "var(--border)",
              background: selected === i ? "var(--accent-soft)" : "var(--bg)",
            }}>
            <span className="text-accent">{fmtNum(lang, i + 1)}.</span>{" "}
            {L(lang, s.ar, s.en)}
          </button>
        ))}
      </div>
      <div className="pop-in mt-3 rounded-2xl border border-line bg-bg p-3.5" key={stage.id}>
        <p className="font-display text-sm font-black text-ink">
          {fmtNum(lang, selected + 1)}. {L(lang, stage.ar, stage.en)}
        </p>
        <dl className="mt-2 flex flex-col gap-1.5 text-sm leading-relaxed">
          <div>
            <dt className="inline font-bold" style={{ color: "var(--good)" }}>
              {L(lang, "تزيل / تفعل: ", "Removes / does: ")}
            </dt>
            <dd className="inline text-dim">{L(lang, stage.removesAr, stage.removesEn)}</dd>
          </div>
          <div>
            <dt className="inline font-bold text-accent">
              {L(lang, "تمرّر: ", "Passes: ")}
            </dt>
            <dd className="inline text-dim">{L(lang, stage.passesAr, stage.passesEn)}</dd>
          </div>
          <div>
            <dt className="inline font-bold" style={{ color: "var(--bad)" }}>
              {L(lang, "لو تخطيناها: ", "If skipped: ")}
            </dt>
            <dd className="inline text-dim">{L(lang, stage.skipAr, stage.skipEn)}</dd>
          </div>
        </dl>
      </div>

      <p className="mt-4 font-display text-sm font-black text-ink">
        {L(lang, "رتّب المحطة بنفسك", "Build the Plant in Order")}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {picked.length >= TRAIN.length
          ? L(lang,
              `أحسنت! رتّبت المراحل السبع${mistakes > 0 ? ` بعد ${fmtNum(lang, mistakes)} محاولة خاطئة` : " من أول مرة"}.`,
              `Well done! You ordered all seven stages${mistakes > 0 ? ` after ${mistakes} wrong tries` : " first try"}.`)
          : L(lang,
              `اضغط المراحل بالترتيب الصحيح من المأخذ إلى الحنفية. التالية هي رقم ${fmtNum(lang, picked.length + 1)} من ${fmtNum(lang, TRAIN.length)}.`,
              `Tap the stages in the correct order from intake to tap. Next is number ${picked.length + 1} of ${TRAIN.length}.`)}
      </p>
      {picked.length > 0 && (
        <ol className="mt-2 flex flex-wrap gap-1.5">
          {picked.map((id, i) => {
            const s = TRAIN.find((x) => x.id === id) as TrainStage;
            return (
              <li key={id} className="rounded-full px-2.5 py-1 text-xs font-bold text-ink"
                style={{ background: "var(--good-soft)" }}>
                {fmtNum(lang, i + 1)}. {L(lang, s.ar, s.en)}
              </li>
            );
          })}
        </ol>
      )}
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        {deck.map((s) => {
          const used = picked.includes(s.id);
          const wrong = wrongId === s.id;
          return (
            <button key={s.id} type="button" disabled={used}
              onClick={() => pickCard(s)}
              className={`min-h-11 rounded-2xl border-2 px-3 font-display text-sm font-bold ${used ? "opacity-40" : ""}`}
              style={{
                borderColor: wrong ? "var(--bad)" : used ? "var(--good)" : "var(--border)",
                background: wrong ? "var(--bad-soft)" : used ? "var(--good-soft)" : "var(--bg)",
                color: "var(--text)",
              }}>
              {used && <Check className="me-1 inline h-4 w-4" style={{ color: "var(--good)" }} />}
              {L(lang, s.ar, s.en)}
            </button>
          );
        })}
      </div>
      {wrongId && picked.length < TRAIN.length && (
        <p className="mt-2 text-sm font-bold" style={{ color: "var(--bad)" }} role="status">
          {L(lang,
            "ليست التالية — فكّر: ماذا يجب أن يحدث للماء قبل هذه المرحلة؟",
            "Not next — think: what must happen to the water before this stage?")}
        </p>
      )}
      {(picked.length > 0 || ordered) && (
        <button type="button" onClick={resetGame}
          className="mt-3 flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-bg px-4 font-display text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" />
          {L(lang, "اخلط البطاقات والعب من جديد", "Shuffle and play again")}
        </button>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2 — the reverse-osmosis control room.
// ------------------------------------------------------------------
const SOURCE_PRESETS = [
  { id: "brackish", tds: BRACKISH_TDS, ar: "بئر قليلة الملوحة", en: "Brackish well" },
  { id: "sea", tds: SEAWATER_TDS, ar: "ماء بحر عادي", en: "Ordinary seawater" },
  { id: "med", tds: MEDITERRANEAN_TDS, ar: "البحر المتوسط", en: "Mediterranean" },
  { id: "red", tds: RED_SEA_TDS, ar: "البحر الأحمر", en: "Red Sea" },
];

function SaltDots({ count, color }: { count: number; color: string }) {
  return (
    <span className="flex flex-wrap justify-center gap-1" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
      ))}
    </span>
  );
}

function RoStation({ lang, tasks, onTask }: {
  lang: Lang; tasks: string[]; onTask: (id: string) => void;
}) {
  const [feedTds, setFeedTds] = useState(SEAWATER_TDS);
  const [pressure, setPressure] = useState(42);
  const [recoveryPct, setRecoveryPct] = useState(45);
  const [tempC, setTempC] = useState(25);
  const [membrane, setMembrane] = useState<MembraneState>("clean");
  const [erd, setErd] = useState(false);

  const input: RoInput = {
    feedTds, pressureBar: pressure, targetRecovery: recoveryPct / 100,
    tempC, membrane, energyRecovery: erd,
  };
  const r = runReverseOsmosis(input);

  // Every control change re-judges the three operating tasks.
  const apply = (next: RoInput) => {
    setFeedTds(next.feedTds);
    setPressure(next.pressureBar);
    setRecoveryPct(Math.round(next.targetRecovery * 100));
    setTempC(next.tempC ?? 25);
    setMembrane(next.membrane ?? "clean");
    setErd(next.energyRecovery === true);
    const res = runReverseOsmosis(next);
    if (next.pressureBar <= res.feedOsmoticBar) onTask("noflow");
    if (res.flowing && res.permeateTds <= DRINKING_TDS_TARGET &&
        res.actualRecovery >= 0.35) {
      onTask("drinking");
      if (next.energyRecovery && res.secKwhPerM3 !== null &&
          res.secKwhPerM3 <= 3) {
        onTask("efficient");
      }
    }
  };
  const patch = (p: Partial<RoInput>) => apply({ ...input, ...p });

  const status = !r.flowing
    ? {
        tone: "var(--bad)", bg: "var(--bad-soft)",
        ar: `المحطة متوقفة: الضغط المطبق (${fmtDec(lang, pressure, 0)} بار) لا يفوق الضغط الأسموزي لمتوسط الماء داخل الغشاء (${fmtDec(lang, r.averageOsmoticBar)} بار)، فلا يعبر ماء عذب. ارفع الضغط فوقه لتبدأ التحلية.`,
        en: `The plant is stalled: applied pressure (${pressure} bar) does not beat the average osmotic pressure inside the membrane (${r.averageOsmoticBar.toFixed(1)} bar), so no fresh water crosses. Raise the pressure above it to start desalinating.`,
      }
    : r.permeateTds > DRINKING_TDS_TARGET
      ? {
          tone: "var(--gold)", bg: "var(--gold-soft)",
          ar: `الماء يعبر لكنه ما زال مالحًا (${fmtNum(lang, r.permeateTds)} ملجم/لتر): التدفق ضعيف فيتسرب الملح بنسبة أكبر، أو الغشاء متسخ. ارفع الضغط أو نظّف الغشاء.`,
          en: `Water crosses but is still salty (${Math.round(r.permeateTds).toLocaleString()} mg/L): weak flux lets proportionally more salt leak through, or the membrane is fouled. Raise pressure or clean the membrane.`,
        }
      : r.secKwhPerM3 !== null && r.secKwhPerM3 <= 3 && erd
        ? {
            tone: "var(--good)", bg: "var(--good-soft)",
            ar: `تشغيل ممتاز: ماء شرب ${fmtNum(lang, r.permeateTds)} ملجم/لتر بطاقة ${fmtDec(lang, r.secKwhPerM3, 2)} كيلوواط·ساعة لكل متر مكعب — في نطاق محطات ماء البحر الحديثة.`,
            en: `Excellent operation: drinking water at ${Math.round(r.permeateTds)} mg/L using ${r.secKwhPerM3.toFixed(2)} kWh per cubic metre — in the range of modern seawater plants.`,
          }
        : {
            tone: "var(--gold)", bg: "var(--gold-soft)",
            ar: `ماء الشرب جاهز (${fmtNum(lang, r.permeateTds)} ملجم/لتر) لكن الطاقة ${r.secKwhPerM3 !== null ? fmtDec(lang, r.secKwhPerM3, 2) : "—"} كيلوواط·ساعة/م³ مرتفعة. جرّب تشغيل استرجاع الطاقة من المحلول المركز.`,
            en: `Drinking water is ready (${Math.round(r.permeateTds)} mg/L) but energy use is high at ${r.secKwhPerM3 !== null ? r.secKwhPerM3.toFixed(2) : "—"} kWh/m³. Try switching on brine energy recovery.`,
          };

  const taskRows = [
    {
      id: "noflow",
      ar: "اخفض الضغط تحت الضغط الأسموزي وشاهد توقف الإنتاج",
      en: "Drop pressure below osmotic pressure and watch production stall",
    },
    {
      id: "drinking",
      ar: "اصنع ماء شرب أقل من ٥٠٠ ملجم/لتر باسترداد فعلي ٣٥٪ على الأقل",
      en: "Make drinking water under 500 mg/L at 35%+ actual recovery",
    },
    {
      id: "efficient",
      ar: "حقق ذلك بطاقة ٣ كيلوواط·ساعة/م³ أو أقل مع استرجاع الطاقة",
      en: "Do it at 3 kWh/m³ or less with energy recovery on",
    },
  ];

  return (
    <StationShell icon={<Gauge className="h-5 w-5" />}
      title={L(lang, "غرفة تحكم التناضح العكسي", "The Reverse-Osmosis Control Room")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "التناضح الطبيعي يدفع الماء نحو الجانب الأكثر ملوحة. في المحطة نعكس الاتجاه: مضخة تضغط ماء البحر بقوة تفوق ضغطه الأسموزي (نحو ٢٧ بار لماء البحر العادي) فيعبر الماء النقي الغشاء وتبقى الأملاح خلفه. أنت مهندس الوردية: محطة تعليمية تدخلها ١٠٠ م³/ساعة عبر ٣٥٠٠ م² من الأغشية — ظبط الملوحة والضغط والاسترداد والحرارة وشاهد الإنتاج والطاقة.",
          "Natural osmosis pushes water toward the saltier side. In the plant we reverse it: a pump pressurises seawater beyond its osmotic pressure (about 27 bar for ordinary seawater) so pure water crosses the membrane and salts stay behind. You are the shift engineer: a teaching plant fed 100 m³/h across 3,500 m² of membrane — set salinity, pressure, recovery and temperature and watch production and energy.")}
      </p>

      <div className="mt-3 flex flex-wrap gap-2" role="group"
        aria-label={L(lang, "مصدر الماء", "Water source")}>
        {SOURCE_PRESETS.map((p) => (
          <button key={p.id} type="button" aria-pressed={feedTds === p.tds}
            onClick={() => patch({ feedTds: p.tds })}
            className="min-h-11 flex-1 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
            style={{
              borderColor: feedTds === p.tds ? "var(--accent)" : "var(--border)",
              background: feedTds === p.tds ? "var(--accent-soft)" : "var(--bg)",
            }}>
            {L(lang, p.ar, p.en)}
            <span className="block text-[11px] font-bold text-dim">
              {fmtNum(lang, p.tds)} {L(lang, "ملجم/لتر", "mg/L")}
            </span>
          </button>
        ))}
      </div>

      <SliderRow lang={lang}
        label={L(lang, "ملوحة الماء الداخل", "Feed salinity")}
        valueText={`${fmtNum(lang, feedTds)} ${L(lang, "ملجم/لتر", "mg/L")}`}
        min={1000} max={45000} step={500} value={feedTds}
        onChange={(v) => patch({ feedTds: v })} />
      <SliderRow lang={lang}
        label={L(lang, "الضغط المطبق", "Applied pressure")}
        valueText={`${fmtNum(lang, pressure)} ${L(lang, "بار", "bar")}`}
        min={5} max={80} step={1} value={pressure}
        onChange={(v) => patch({ pressureBar: v })} />
      <SliderRow lang={lang}
        label={L(lang, "الاسترداد المستهدف (نسبة الماء العذب من الداخل)", "Target recovery (fresh share of feed)")}
        valueText={fmtPct(lang, recoveryPct)}
        min={20} max={75} step={1} value={recoveryPct}
        onChange={(v) => patch({ targetRecovery: v / 100 })} />
      <SliderRow lang={lang}
        label={L(lang, "حرارة الماء", "Water temperature")}
        valueText={`${fmtNum(lang, tempC)}°${L(lang, "م", "C")}`}
        min={10} max={35} step={1} value={tempC}
        onChange={(v) => patch({ tempC: v })} />

      <p className="mt-3 text-sm font-bold text-ink">
        {L(lang, "حالة الغشاء", "Membrane state")}
      </p>
      <ToggleRow lang={lang} value={membrane}
        label={L(lang, "حالة الغشاء", "Membrane state")}
        options={[
          { id: "clean", ar: "نظيف", en: "Clean" },
          { id: "fouled", ar: "متسخ (قاذورات)", en: "Fouled" },
        ]}
        onChange={(v) => patch({ membrane: v })} />
      <p className="mt-3 text-sm font-bold text-ink">
        {L(lang, "استرجاع طاقة المحلول المركز", "Brine energy recovery")}
      </p>
      <ToggleRow lang={lang} value={erd ? "on" : "off"}
        label={L(lang, "استرجاع طاقة المحلول المركز", "Brine energy recovery")}
        options={[
          { id: "off", ar: "مطفأ", en: "Off" },
          { id: "on", ar: "يعمل (مبادل ضغط)", en: "On (pressure exchanger)" },
        ]}
        onChange={(v) => patch({ energyRecovery: v === "on" })} />

      <div className="mt-4 grid grid-cols-3 items-stretch gap-2 text-center">
        <div className="rounded-2xl border border-line p-2.5"
          style={{ background: "var(--accent-soft)" }}>
          <Waves className="mx-auto h-5 w-5 text-accent" />
          <p className="mt-1 text-[11px] font-bold text-dim">
            {L(lang, "الداخل", "Feed")}
          </p>
          <p className="font-display text-sm font-black text-ink">
            {fmtNum(lang, feedTds)}
          </p>
          <SaltDots count={Math.max(2, Math.min(18, Math.round(feedTds / 2500)))}
            color="var(--accent)" />
        </div>
        <div className="rounded-2xl border border-line bg-bg p-2.5">
          <Filter className="mx-auto h-5 w-5 text-accent" />
          <p className="mt-1 text-[11px] font-bold text-dim">
            {L(lang, "الغشاء", "Membrane")}
          </p>
          <p className="font-display text-sm font-black text-ink">
            {fmtNum(lang, pressure)} {L(lang, "بار", "bar")}
          </p>
          <p className="text-[11px] font-bold text-dim">
            {L(lang, "دفع صافٍ", "net drive")}{" "}
            {fmtDec(lang, r.netDrivingBar)} {L(lang, "بار", "bar")}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex-1 rounded-2xl border border-line p-2.5"
            style={{ background: "var(--good-soft)" }}>
            <Droplets className="mx-auto h-5 w-5" style={{ color: "var(--good)" }} />
            <p className="mt-0.5 text-[11px] font-bold text-dim">
              {L(lang, "ماء عذب", "Permeate")}
            </p>
            <p className="font-display text-sm font-black text-ink">
              {r.flowing ? fmtNum(lang, r.permeateTds) : "—"}
            </p>
            <SaltDots count={r.flowing ? Math.max(0, Math.min(6, Math.round(r.permeateTds / 150))) : 0}
              color="var(--good)" />
          </div>
          <div className="flex-1 rounded-2xl border border-line p-2.5"
            style={{ background: "var(--gold-soft)" }}>
            <Beaker className="mx-auto h-5 w-5" style={{ color: "var(--gold)" }} />
            <p className="mt-0.5 text-[11px] font-bold text-dim">
              {L(lang, "محلول مركز", "Brine")}
            </p>
            <p className="font-display text-sm font-black text-ink">
              {fmtNum(lang, r.brineTds)}
            </p>
            <SaltDots count={Math.max(2, Math.min(18, Math.round(r.brineTds / 4500)))}
              color="var(--gold)" />
          </div>
        </div>
      </div>
      <p className="mt-1.5 text-center text-[11px] font-bold text-dim">
        {L(lang, "الأرقام والنقط: الملوحة بملجم/لتر", "Numbers and dots: salinity in mg/L")}
      </p>

      <p className="pop-in mt-3 rounded-2xl p-3 text-sm font-bold leading-relaxed"
        style={{ background: status.bg, color: "var(--text)" }} role="status">
        <span style={{ color: status.tone }}>● </span>
        {L(lang, status.ar, status.en)}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Readout label={L(lang, "الضغط الأسموزي للداخل", "Feed osmotic pressure")}
          value={`${fmtDec(lang, r.feedOsmoticBar)} ${L(lang, "بار", "bar")}`} />
        <Readout label={L(lang, "متوسط الأسموزي داخل الغشاء", "Average osmotic in membrane")}
          value={`${fmtDec(lang, r.averageOsmoticBar)} ${L(lang, "بار", "bar")}`} />
        <Readout label={L(lang, "تدفق الماء عبر الغشاء", "Water flux")}
          value={`${fmtDec(lang, r.fluxLmh)} ${L(lang, "لتر/م²·ساعة", "L/m²·h")}`} />
        <Readout label={L(lang, "إنتاج الماء العذب", "Permeate production")}
          value={`${fmtDec(lang, r.permeateFlowM3h)} ${L(lang, "م³/ساعة", "m³/h")}`}
          tone={r.flowing ? "good" : "bad"} />
        <Readout label={L(lang, "الاسترداد الفعلي", "Actual recovery")}
          value={fmtPct(lang, r.actualRecovery * 100)} />
        <Readout label={L(lang, "ملوحة الماء العذب", "Permeate salinity")}
          value={r.flowing
            ? `${fmtNum(lang, r.permeateTds)} ${L(lang, "ملجم/لتر", "mg/L")}` : "—"}
          tone={r.flowing && r.permeateTds <= DRINKING_TDS_TARGET ? "good" : "bad"} />
        <Readout label={L(lang, "رفض الأملاح", "Salt rejection")}
          value={r.flowing ? fmtPct(lang, r.saltRejectionPct, 1) : "—"} />
        <Readout label={L(lang, "ملوحة المحلول المركز", "Brine salinity")}
          value={`${fmtNum(lang, r.brineTds)} ${L(lang, "ملجم/لتر", "mg/L")}`}
          tone="gold" />
        <Readout label={L(lang, "الطاقة لكل متر مكعب", "Energy per cubic metre")}
          value={r.secKwhPerM3 !== null
            ? `${fmtDec(lang, r.secKwhPerM3, 2)} ${L(lang, "كيلوواط·ساعة/م³", "kWh/m³")}` : "—"}
          tone={r.secKwhPerM3 !== null && r.secKwhPerM3 <= 3 ? "good" : "gold"} />
        <Readout label={L(lang, "قدرة المضخة الصافية", "Net pump power")}
          value={`${fmtNum(lang, r.powerKw)} ${L(lang, "كيلوواط", "kW")}`} />
      </div>
      <p className="mt-2.5 text-xs leading-relaxed text-dim">
        {L(lang,
          `خطر الترسب على الغشاء الآن: ${r.scalingRisk === "high" ? "مرتفع" : r.scalingRisk === "medium" ? "متوسط" : "منخفض"} — كلما رفعنا الاسترداد ازداد تركيز المحلول المركز واحتاج مضاد الترسب والمعالجة الأولية أكثر. نموذج تعليمي مبسط: كفاءة المضخة ٨٥٪ ومبادل الضغط ٩٥٪.`,
          `Membrane scaling risk now: ${r.scalingRisk} — the higher the recovery, the more concentrated the brine and the more antiscalant and pretreatment matter. Simplified teaching model: pump efficiency 85%, pressure exchanger 95%.`)}
      </p>

      <ul className="mt-3 flex flex-col gap-2">
        {taskRows.map((task) => {
          const done = tasks.includes(task.id);
          return (
            <li key={task.id}
              className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                style={{
                  background: done ? "var(--good-soft)" : "var(--surface-2)",
                  color: done ? "var(--good)" : "var(--dim)",
                }}>
                {done ? <Check className="h-4 w-4" /> : <Flag className="h-4 w-4" />}
              </span>
              <span className="flex-1 text-sm font-bold text-ink">
                {L(lang, task.ar, task.en)}
              </span>
            </li>
          );
        })}
      </ul>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3 — the brine stream.
// ------------------------------------------------------------------
type BrineMethod = "shore" | "diffuser" | "pond" | "well";
const BRINE_METHODS: {
  id: BrineMethod; ar: string; en: string; noteAr: string; noteEn: string;
}[] = [
  {
    id: "shore",
    ar: "مصب على الشاطئ", en: "Shore outfall",
    noteAr: "أرخص الحلول وأخطرها: يهبط المحلول الثقيل قرب الشاطئ فيخنق القاع والكائنات القاعية إن لم تخلطه التيارات بسرعة.",
    noteEn: "Cheapest and riskiest: the heavy brine sinks near shore and can smother the seabed and bottom life unless currents mix it fast.",
  },
  {
    id: "diffuser",
    ar: "موزّع بحري بعيد عن الشاطئ", en: "Offshore diffuser",
    noteAr: "أنبوب بحري بفوهات كثيرة يقذف المحلول فيختلط فورًا بأضعاف حجمه من ماء البحر؛ هذا هو الحل القياسي للمحطات الكبيرة مع مراقبة مستمرة.",
    noteEn: "An offshore pipe with many nozzles jets the brine so it instantly mixes with many times its volume of seawater; the standard solution for large plants, with continuous monitoring.",
  },
  {
    id: "pond",
    ar: "أحواض تبخير واستخراج ملح", en: "Evaporation ponds & salt recovery",
    noteAr: "لا يعود شيء إلى البحر وقد يُباع الملح، لكنه يحتاج أرضًا واسعة وبطانة تمنع تسرب الملوحة إلى المياه الجوفية — يناسب المحطات الصغيرة الداخلية أكثر.",
    noteEn: "Nothing returns to the sea and the salt may be sold, but it needs large land and a liner against groundwater salinisation — better suited to small inland plants.",
  },
  {
    id: "well",
    ar: "حقن عميق تحت الأرض", en: "Deep-well injection",
    noteAr: "يُحقن المحلول في طبقة جيولوجية عميقة معزولة إن سمحت الجيولوجيا، بعيدًا عن المياه الجوفية العذبة — حل مشروط بالمكان وليس متاحًا على كل ساحل.",
    noteEn: "Brine is injected into a deep isolated geological layer where geology allows, far from fresh groundwater — a site-dependent option, not available on every coast.",
  },
];

function BrineStation({ lang, done, onDone }: {
  lang: Lang; done: boolean; onDone: () => void;
}) {
  const [permeatePerDay, setPermeatePerDay] = useState(10000);
  const [recoveryPct, setRecoveryPct] = useState(45);
  const [sourceTds, setSourceTds] = useState(SEAWATER_TDS);
  const [dilution, setDilution] = useState(0);
  const [method, setMethod] = useState<BrineMethod>("shore");

  const plan = brinePlan(permeatePerDay, recoveryPct / 100, sourceTds, dilution);
  const target = sourceTds + 3500;
  const meetsTarget = method === "diffuser" && plan.mixedTds <= target;
  const methodNote = BRINE_METHODS.find((m) => m.id === method) as
    (typeof BRINE_METHODS)[number];

  const judge = (nextMethod: BrineMethod, nextDilution: number,
    nextRecovery: number, nextSource: number) => {
    const p = brinePlan(permeatePerDay, nextRecovery / 100, nextSource, nextDilution);
    if (nextMethod === "diffuser" && p.mixedTds <= nextSource + 3500) onDone();
  };

  const bars = [
    {
      label: L(lang, "ماء البحر", "Seawater"), value: sourceTds,
      color: "var(--accent)",
    },
    {
      label: L(lang, "المحلول المركز", "Brine"), value: plan.brineTds,
      color: "var(--gold)",
    },
    {
      label: L(lang, "الخليط بعد التخفيف", "After dilution"), value: plan.mixedTds,
      color: meetsTarget ? "var(--good)" : "var(--bad)",
    },
  ];

  return (
    <StationShell icon={<Beaker className="h-5 w-5" />}
      title={L(lang, "المحلول الملحي المركز: أين يذهب الملح؟", "The Brine: Where Does the Salt Go?")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "الملح لا يختفي في التحلية؛ كل ما أزلناه من الماء العذب يخرج في تيار المحلول المركز. عند استرداد ٤٥٪ يكون المحلول أملح من البحر بنحو الضعف. مهمتك: اختر مصيره وخفّفه حتى يقترب من ملوحة البحر قبل أن ينتشر.",
          "Salt does not vanish in desalination; everything removed from the fresh water leaves in the brine stream. At 45% recovery the brine is about twice as salty as the sea. Your job: choose its fate and dilute it back toward seawater salinity before it spreads.")}
      </p>

      <SliderRow lang={lang}
        label={L(lang, "إنتاج المحطة من الماء العذب", "Plant fresh-water production")}
        valueText={`${fmtNum(lang, permeatePerDay)} ${L(lang, "م³/يوم", "m³/day")}`}
        min={1000} max={50000} step={1000} value={permeatePerDay}
        onChange={setPermeatePerDay} />
      <SliderRow lang={lang}
        label={L(lang, "الاسترداد", "Recovery")}
        valueText={fmtPct(lang, recoveryPct)}
        min={25} max={65} step={1} value={recoveryPct}
        onChange={(v) => {
          setRecoveryPct(v);
          judge(method, dilution, v, sourceTds);
        }} />
      <div className="mt-3 flex flex-wrap gap-2" role="group"
        aria-label={L(lang, "ملوحة المصدر", "Source salinity")}>
        {SOURCE_PRESETS.slice(1).map((p) => (
          <button key={p.id} type="button" aria-pressed={sourceTds === p.tds}
            onClick={() => {
              setSourceTds(p.tds);
              judge(method, dilution, recoveryPct, p.tds);
            }}
            className="min-h-11 flex-1 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
            style={{
              borderColor: sourceTds === p.tds ? "var(--accent)" : "var(--border)",
              background: sourceTds === p.tds ? "var(--accent-soft)" : "var(--bg)",
            }}>
            {L(lang, p.ar, p.en)}
            <span className="block text-[11px] font-bold text-dim">
              {fmtNum(lang, p.tds)} {L(lang, "ملجم/لتر", "mg/L")}
            </span>
          </button>
        ))}
      </div>
      <SliderRow lang={lang}
        label={L(lang, "ماء بحر الخلط لكل حجم محلول مركز", "Seawater mixed per volume of brine")}
        valueText={`${fmtDec(lang, dilution)} : ${fmtNum(lang, 1)}`}
        min={0} max={20} step={0.5} value={dilution}
        onChange={(v) => {
          setDilution(v);
          judge(method, v, recoveryPct, sourceTds);
        }} />

      <p className="mt-3 text-sm font-bold text-ink">
        {L(lang, "مصير المحلول المركز", "Brine fate")}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2" role="group"
        aria-label={L(lang, "مصير المحلول المركز", "Brine fate")}>
        {BRINE_METHODS.map((m) => (
          <button key={m.id} type="button" aria-pressed={method === m.id}
            onClick={() => {
              setMethod(m.id);
              judge(m.id, dilution, recoveryPct, sourceTds);
            }}
            className="min-h-11 rounded-2xl border-2 px-3 font-display text-sm font-bold text-ink"
            style={{
              borderColor: method === m.id ? "var(--accent)" : "var(--border)",
              background: method === m.id ? "var(--accent-soft)" : "var(--bg)",
            }}>
            {L(lang, m.ar, m.en)}
          </button>
        ))}
      </div>
      <p className="pop-in mt-2.5 rounded-2xl border border-line bg-bg p-3 text-sm leading-relaxed text-dim"
        key={method} role="status">
        {L(lang, methodNote.noteAr, methodNote.noteEn)}
      </p>

      <div className="mt-3 flex flex-col gap-2">
        {bars.map((b) => (
          <div key={b.label} className="flex items-center gap-2">
            <span className="w-28 shrink-0 text-xs font-bold text-ink">{b.label}</span>
            <div className="h-4 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-4 rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, (b.value / 90000) * 100)}%`,
                  background: b.color,
                }} />
            </div>
            <span className="w-20 shrink-0 text-xs font-bold text-dim">
              {fmtNum(lang, b.value)}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] font-bold text-dim">
        {L(lang,
          `الملوحة بملجم/لتر — الهدف: خليط لا يتجاوز ${fmtNum(lang, target)} بالموزّع البحري.`,
          `Salinity in mg/L — target: mixture no higher than ${target.toLocaleString()} via the offshore diffuser.`)}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Readout label={L(lang, "ماء البحر الداخل", "Seawater intake")}
          value={`${fmtNum(lang, plan.feedM3PerDay)} ${L(lang, "م³/يوم", "m³/day")}`} />
        <Readout label={L(lang, "حجم المحلول المركز", "Brine volume")}
          value={`${fmtNum(lang, plan.brineM3PerDay)} ${L(lang, "م³/يوم", "m³/day")}`}
          tone="gold" />
        <Readout label={L(lang, "ملح يخرج في المحلول", "Salt leaving in brine")}
          value={`${fmtNum(lang, plan.saltTonnesPerDay)} ${L(lang, "طن/يوم", "t/day")}`}
          tone="gold" />
        <Readout label={L(lang, "زيادة الخليط عن البحر", "Mixture excess over sea")}
          value={`${fmtNum(lang, plan.excessOverSea)} ${L(lang, "ملجم/لتر", "mg/L")}`}
          tone={meetsTarget ? "good" : "bad"} />
      </div>
      <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
        <Leaf className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <span>
          {done
            ? L(lang,
                "أنجزت هدف التخفيف بالموزّع البحري. في المحطات الحقيقية تُراقب الملوحة والحرارة حول المصب باستمرار لأن المحلول أثقل من ماء البحر ويميل للهبوط إلى القاع.",
                "You met the diffuser dilution target. Real plants continuously monitor salinity and temperature around the outfall because brine is denser than seawater and tends to sink to the seabed.")
            : L(lang,
                "المحلول المركز أثقل من ماء البحر فيهبط إلى القاع؛ لذلك يهم التخفيف السريع عند المصب، لا مجرد إبعاده عن الشاطئ.",
                "Brine is denser than seawater and sinks to the seabed; that is why rapid mixing at the outfall matters, not just distance from shore.")}
        </span>
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 4 — post-treatment balance.
// ------------------------------------------------------------------
function PostStation({ lang, done, onDone }: {
  lang: Lang; done: boolean; onDone: () => void;
}) {
  const [post, setPost] = useState<PostTreatment>({
    ph: 6.2, alkalinityMgL: 5, calciumMgL: 2, chlorineMgL: 0,
  });
  const verdict = judgePostTreatment(post);
  const apply = (next: PostTreatment) => {
    setPost(next);
    if (judgePostTreatment(next).balanced) onDone();
  };
  const patch = (p: Partial<PostTreatment>) => apply({ ...post, ...p });

  const rows = [
    {
      ok: post.ph >= 7 && post.ph <= 8.5,
      label: L(lang, "الرقم الهيدروجيني ٧٫٠–٨٫٥", "pH 7.0–8.5"),
      value: fmtDec(lang, post.ph),
    },
    {
      ok: post.alkalinityMgL >= 40 && post.alkalinityMgL <= 120,
      label: L(lang, "القلوية ٤٠–١٢٠ ملجم/لتر", "Alkalinity 40–120 mg/L"),
      value: fmtNum(lang, post.alkalinityMgL),
    },
    {
      ok: post.calciumMgL >= 20 && post.calciumMgL <= 80,
      label: L(lang, "الكالسيوم ٢٠–٨٠ ملجم/لتر", "Calcium 20–80 mg/L"),
      value: fmtNum(lang, post.calciumMgL),
    },
    {
      ok: verdict.disinfection === "good",
      label: L(lang, "كلور متبقٍّ ٠٫٢–٠٫٥ ملجم/لتر", "Chlorine residual 0.2–0.5 mg/L"),
      value: fmtDec(lang, post.chlorineMgL),
    },
  ];

  return (
    <StationShell icon={<Sparkles className="h-5 w-5" />}
      title={L(lang, "المعالجة النهائية: موازنة ماء الشرب", "Post-Treatment: Balancing Drinking Water")}>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang,
          "الماء الخارج من الغشاء نقي لكنه فقير الأملاح وحمضي قليلًا، فيذيب معادن المواسير ويصدئها. لذلك تعيد المحطة إليه كالسيوم وقلوية (غالبًا بتمريره على الحجر الجيري) وتضبط حموضته وتترك فيه كلورًا متبقيًا صغيرًا يحميه في الشبكة. ظبط الأربعة في نطاقها الآمن معًا.",
          "Membrane permeate is pure but mineral-poor and slightly acidic, so it dissolves pipe metals and corrodes them. The plant therefore adds back calcium and alkalinity (often by passing it over limestone), adjusts pH, and leaves a small chlorine residual to protect it in the network. Bring all four into their safe ranges together.")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="group"
        aria-label={L(lang, "حالات جاهزة", "Preset states")}>
        <button type="button"
          onClick={() => apply({ ph: 6.2, alkalinityMgL: 5, calciumMgL: 2, chlorineMgL: 0 })}
          className="min-h-11 flex-1 rounded-2xl border-2 border-line bg-bg px-2 font-display text-sm font-bold text-ink">
          {L(lang, "خارج الغشاء مباشرة", "Raw permeate")}
        </button>
        <button type="button"
          onClick={() => apply({ ph: 7.6, alkalinityMgL: 80, calciumMgL: 45, chlorineMgL: 0.3 })}
          className="min-h-11 flex-1 rounded-2xl border-2 border-line bg-bg px-2 font-display text-sm font-bold text-ink">
          {L(lang, "ماء متوازن", "Balanced water")}
        </button>
        <button type="button"
          onClick={() => apply({ ph: 8.9, alkalinityMgL: 150, calciumMgL: 95, chlorineMgL: 0.9 })}
          className="min-h-11 flex-1 rounded-2xl border-2 border-line bg-bg px-2 font-display text-sm font-bold text-ink">
          {L(lang, "معالجة زائدة", "Over-treated")}
        </button>
      </div>
      <SliderRow lang={lang}
        label={L(lang, "الرقم الهيدروجيني pH", "pH")}
        valueText={fmtDec(lang, post.ph)}
        min={6} max={9} step={0.1} value={post.ph}
        onChange={(v) => patch({ ph: v })} />
      <SliderRow lang={lang}
        label={L(lang, "القلوية (ملجم/لتر ككربونات كالسيوم)", "Alkalinity (mg/L as CaCO₃)")}
        valueText={fmtNum(lang, post.alkalinityMgL)}
        min={0} max={160} step={5} value={post.alkalinityMgL}
        onChange={(v) => patch({ alkalinityMgL: v })} />
      <SliderRow lang={lang}
        label={L(lang, "الكالسيوم (ملجم/لتر)", "Calcium (mg/L)")}
        valueText={fmtNum(lang, post.calciumMgL)}
        min={0} max={110} step={1} value={post.calciumMgL}
        onChange={(v) => patch({ calciumMgL: v })} />
      <SliderRow lang={lang}
        label={L(lang, "الكلور المتبقي (ملجم/لتر)", "Chlorine residual (mg/L)")}
        valueText={fmtDec(lang, post.chlorineMgL)}
        min={0} max={1} step={0.1} value={post.chlorineMgL}
        onChange={(v) => patch({ chlorineMgL: v })} />

      <ul className="mt-3 flex flex-col gap-2">
        {rows.map((row) => (
          <li key={row.label}
            className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
              style={{
                background: row.ok ? "var(--good-soft)" : "var(--bad-soft)",
                color: row.ok ? "var(--good)" : "var(--bad)",
              }}>
              {row.ok ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
            </span>
            <span className="flex-1 text-sm font-bold text-ink">{row.label}</span>
            <span className="font-display text-sm font-black text-dim">{row.value}</span>
          </li>
        ))}
      </ul>
      <p className="pop-in mt-3 rounded-2xl p-3 text-sm font-bold leading-relaxed text-ink"
        style={{
          background: verdict.balanced ? "var(--good-soft)"
            : verdict.corrosive ? "var(--bad-soft)" : "var(--gold-soft)",
        }} role="status">
        {verdict.balanced
          ? L(lang,
              "ماء متوازن وآمن: لا يصدئ المواسير ولا يرسب قشورًا، وفيه مطهر متبقٍّ يحميه حتى الحنفية.",
              "Balanced, safe water: it neither corrodes pipes nor lays scale, and carries disinfectant residual to the tap.")
          : verdict.corrosive
            ? L(lang,
                "الماء «جائع» وآكل: حموضة أو قلوية أو كالسيوم منخفضة تعني أنه سيذيب معادن المواسير. أعد إليه الأملاح وارفع الرقم الهيدروجيني.",
                "The water is hungry and corrosive: low pH, alkalinity or calcium means it will dissolve pipe metals. Add minerals back and raise the pH.")
            : verdict.scaleForming
              ? L(lang,
                  "معالجة زائدة: سيرسب الماء قشورًا كلسية في المواسير والسخانات. خفف القلوية والكالسيوم والرقم الهيدروجيني.",
                  "Over-treated: the water will lay limescale in pipes and heaters. Ease back alkalinity, calcium and pH.")
              : L(lang,
                  "الأملاح متوازنة تقريبًا، لكن التطهير خارج النطاق: كلور أقل من اللازم لا يحمي الشبكة، وأكثر من اللازم يفسد الطعم.",
                  "Minerals are nearly balanced, but disinfection is out of range: too little chlorine leaves the network unprotected, too much spoils the taste.")}
        {done && !verdict.balanced
          ? L(lang, " (أنجزت التوازن من قبل — التحدي محفوظ.)",
              " (You balanced it before — the challenge stays saved.)")
          : ""}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS = [
  {
    ar: "لماذا نحلّي ماء البحر؟", en: "Why desalinate seawater?",
    bodyAr: "معظم ماء الأرض مالح، والمدن الساحلية قد تبعد عن الأنهار أو يزيد طلبها على حصتها منها. التحلية تصنع ماءً عذبًا من مصدر لا ينفد عمليًا، لكنها تستهلك طاقة وتحتاج إدارة للمحلول المركز، لذلك تكمل مصادر الماء ولا تلغي ترشيد الاستهلاك. ماء البحر العادي نحو ٣٥٠٠٠ ملجم/لتر أملاحًا، والمتوسط أملح بنحو ٣٨٠٠٠، والبحر الأحمر نحو ٤١٠٠٠.",
    bodyEn: "Most of Earth's water is salty, and coastal cities may be far from rivers or outgrow their share of them. Desalination makes fresh water from a practically endless source, but it uses energy and needs brine management, so it complements other sources rather than replacing conservation. Ordinary seawater is about 35,000 mg/L salts, the Mediterranean saltier at ~38,000, and the Red Sea about 41,000.",
  },
  {
    ar: "المعالجة الأولية تحمي الغشاء", en: "Pretreatment protects the membrane",
    bodyAr: "غشاء التناضح العكسي طبقة بولي أميد رقيقة جدًا على دعامة مسامية. الطحالب والمواد العالقة تغطيه بقاذورات، والكلور الحر يهاجمه كيميائيًا، وأملاح الكالسيوم تترسب عليه قشورًا. لذلك تسبقه مصافٍ وترويب وترشيح دقيق ومرشح خرطوشي وإزالة كلور ومضاد ترسب: معظم أعطال المحطات تبدأ من معالجة أولية ضعيفة لا من الغشاء نفسه.",
    bodyEn: "An RO membrane is an extremely thin polyamide layer on a porous support. Algae and suspended matter foul it, free chlorine attacks it chemically, and calcium salts crust it with scale. Hence the screens, coagulation, fine filtration, cartridge filter, dechlorination and antiscalant before it: most plant failures start with weak pretreatment, not the membrane itself.",
  },
  {
    ar: "الأسموزية والتناضح العكسي", en: "Osmosis and reverse osmosis",
    bodyAr: "لو فصل غشاء شبه منفذ بين ماء عذب وماء مالح، عبر الماء طبيعيًا نحو المالح ليخففه؛ والضغط اللازم لإيقاف هذا العبور هو الضغط الأسموزي، نحو ٢٧ بار لماء البحر. التناضح العكسي يطبق ضغطًا أكبر (٥٥–٧٠ بار) فيعكس الاتجاه: يعبر الماء النقي ويبقى الملح. الفرق بين الضغطين هو الدفع الصافي الذي يحدد سرعة الإنتاج.",
    bodyEn: "If a semi-permeable membrane separates fresh from salty water, water naturally crosses toward the salty side to dilute it; the pressure needed to stop that flow is the osmotic pressure, about 27 bar for seawater. Reverse osmosis applies more pressure (55–70 bar) and reverses the flow: pure water crosses and salt stays. The difference between the pressures is the net driving pressure that sets production speed.",
  },
  {
    ar: "الاسترداد والطاقة واسترجاعها", en: "Recovery, energy and getting it back",
    bodyAr: "الاسترداد هو نسبة الماء العذب إلى الداخل: محطات ماء البحر تعمل غالبًا عند ٣٥–٥٠٪، والمياه قليلة الملوحة عند نسب أعلى. رفع الاسترداد يوفر ماء البحر الداخل لكنه يركز المحلول ويزيد الترسب والضغط المطلوب. الطاقة هي أكبر كلفة تشغيل: نحو ٢٫٥–٣٫٥ كيلوواط·ساعة لكل متر مكعب في محطات ماء البحر الحديثة، لأن مبادل الضغط يستعيد معظم طاقة المحلول المركز الخارج بدل رميها.",
    bodyEn: "Recovery is fresh water divided by feed: seawater plants usually run at 35–50%, brackish plants higher. Raising recovery saves intake water but concentrates the brine and increases scaling and required pressure. Energy is the biggest running cost: about 2.5–3.5 kWh per cubic metre in modern seawater plants, because a pressure exchanger recovers most of the outgoing brine's energy instead of throwing it away.",
  },
  {
    ar: "المحلول المركز لا يختفي", en: "The brine does not disappear",
    bodyAr: "كل ملح أُزيل من الماء العذب يخرج في المحلول المركز، ومعه بقايا مواد المعالجة. المحلول أثقل من ماء البحر فيهبط إلى القاع، وإن تراكم بلا تخفيف آذى الكائنات القاعية. الحل القياسي موزّع بحري يخلطه سريعًا بأضعاف حجمه من ماء البحر مع مراقبة الملوحة، وبدائل مثل أحواض التبخير أو الحقن العميق تناسب أماكن معينة بشروطها.",
    bodyEn: "Every salt removed from the fresh water leaves in the brine, along with traces of treatment chemicals. Brine is denser than seawater and sinks; left undiluted it can harm bottom life. The standard answer is an offshore diffuser mixing it rapidly with many times its volume of seawater under salinity monitoring; evaporation ponds or deep injection suit particular places under their own conditions.",
  },
  {
    ar: "من الغشاء إلى الحنفية", en: "From membrane to tap",
    bodyAr: "الماء الخارج من الغشاء أنقى من اللازم: قليل الأملاح وحمضي قليلًا فيصدئ المواسير. تعيد المحطة كالسيوم وقلوية وتضبط الرقم الهيدروجيني وتطهر بالكلور أو الأشعة فوق البنفسجية. وهناك طرق تحلية حرارية (تبخير متعدد المراحل أو التأثيرات) تستخدم الحرارة وتناسب أماكن تتوفر فيها حرارة رخيصة، بينما يفوز التناضح العكسي غالبًا بكفاءة الطاقة في المحطات الحديثة.",
    bodyEn: "Permeate is purer than it should be: mineral-poor and slightly acidic, so it corrodes pipes. The plant adds calcium and alkalinity back, adjusts pH, and disinfects with chlorine or UV. Thermal desalination methods (multi-stage flash or multi-effect distillation) use heat and suit places with cheap heat available, while reverse osmosis usually wins on energy efficiency in modern plants.",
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
  const osmotic = osmoticPressureBar(SEAWATER_TDS);
  add(
    "ما الضغط الأسموزي التقريبي لماء بحر ملوحته ٣٥٠٠٠ ملجم/لتر؟",
    "What is the approximate osmotic pressure of 35,000 mg/L seawater?",
    { ar: `نحو ${fmtNum("ar", osmotic)} بار`, en: `About ${Math.round(osmotic)} bar` },
    [
      { ar: "نحو ٣ بار", en: "About 3 bar" },
      { ar: "نحو ٢٧٠ بار", en: "About 270 bar" },
      { ar: "صفر، لا ضغط أسموزي في البحر", en: "Zero — seawater has no osmotic pressure" },
    ],
  );
  add(
    "ضغطت ماء البحر بـ ٢٠ بار فقط على غشاء تناضح عكسي. ماذا يحدث؟",
    "You pressurise seawater at only 20 bar against an RO membrane. What happens?",
    {
      ar: "لا ينتج ماء عذب؛ الضغط أقل من الأسموزي",
      en: "No fresh water is produced; pressure is below osmotic",
    },
    [
      { ar: "ينتج ماء عذب ببطء لكن بنقاء عالٍ", en: "Fresh water is produced slowly but very pure" },
      { ar: "ينتج ماء أملح من البحر", en: "Water saltier than the sea is produced" },
      { ar: "ينفجر الغشاء فورًا", en: "The membrane bursts immediately" },
    ],
  );
  const brine55 = 100 * (1 - 0.45);
  add(
    "محطة يدخلها ١٠٠ م³/ساعة واستردادها ٤٥٪. كم حجم المحلول المركز الخارج؟",
    "A plant takes in 100 m³/h at 45% recovery. How much brine leaves?",
    { ar: `${fmtNum("ar", brine55)} م³/ساعة`, en: `${brine55} m³/h` },
    [
      { ar: "٤٥ م³/ساعة", en: "45 m³/h" },
      { ar: "١٠٠ م³/ساعة", en: "100 m³/h" },
      { ar: "١٠ م³/ساعة", en: "10 m³/h" },
    ],
  );
  const brineAt50 = brineTds(SEAWATER_TDS, 300, 0.5);
  add(
    "عند استرداد ٥٠٪ من ماء بحر ٣٥٠٠٠ ملجم/لتر، ملوحة المحلول المركز تقارب؟",
    "At 50% recovery from 35,000 mg/L seawater, brine salinity is about?",
    { ar: `${fmtNum("ar", brineAt50)} ملجم/لتر`, en: `${Math.round(brineAt50).toLocaleString()} mg/L` },
    [
      { ar: "٣٥٠٠٠ ملجم/لتر كما هي", en: "35,000 mg/L, unchanged" },
      { ar: "١٧٥٠٠ ملجم/لتر", en: "17,500 mg/L" },
      { ar: "٥٠٠ ملجم/لتر", en: "500 mg/L" },
    ],
  );
  const withErd = runReverseOsmosis({
    feedTds: SEAWATER_TDS, pressureBar: 60, targetRecovery: 0.45,
    energyRecovery: true,
  });
  const withoutErd = runReverseOsmosis({
    feedTds: SEAWATER_TDS, pressureBar: 60, targetRecovery: 0.45,
    energyRecovery: false,
  });
  add(
    "ما فائدة جهاز استرجاع الطاقة (مبادل الضغط) في المحطة؟",
    "What does the energy-recovery device (pressure exchanger) do?",
    {
      ar: `يستعيد ضغط المحلول المركز فيخفض الطاقة من نحو ${fmtDec("ar", withoutErd.secKwhPerM3 ?? 0)} إلى نحو ${fmtDec("ar", withErd.secKwhPerM3 ?? 0)} كيلوواط·ساعة/م³`,
      en: `Recovers brine pressure, cutting energy from about ${(withoutErd.secKwhPerM3 ?? 0).toFixed(1)} to about ${(withErd.secKwhPerM3 ?? 0).toFixed(1)} kWh/m³`,
    },
    [
      { ar: "يزيد ملوحة الماء العذب قليلًا", en: "Slightly raises permeate salinity" },
      { ar: "يغني عن المعالجة الأولية", en: "Replaces pretreatment" },
      { ar: "يحوّل المحلول المركز إلى ماء عذب", en: "Turns brine into fresh water" },
    ],
  );
  add(
    "لماذا نزيل الكلور الحر قبل غشاء التناضح العكسي؟",
    "Why is free chlorine removed before the RO membrane?",
    {
      ar: "لأنه يهاجم غشاء البولي أميد كيميائيًا ويدمره",
      en: "Because it chemically attacks and destroys the polyamide membrane",
    },
    [
      { ar: "لأنه يرفع الضغط الأسموزي", en: "Because it raises osmotic pressure" },
      { ar: "لأنه يجعل الماء حلو الطعم", en: "Because it makes water taste sweet" },
      { ar: "لأنه يسد مصفاة المأخذ", en: "Because it blocks the intake screens" },
    ],
  );
  add(
    "ما مهمة المعالجة الأولية (ترويب وترشيح دقيق ومرشح خرطوشي)؟",
    "What is pretreatment (coagulation, fine filtration, cartridge filter) for?",
    {
      ar: "حماية الغشاء من القاذورات والجسيمات قبل وصول الماء إليه",
      en: "Protecting the membrane from fouling and particles before water reaches it",
    },
    [
      { ar: "إزالة معظم الأملاح الذائبة", en: "Removing most dissolved salts" },
      { ar: "رفع ضغط الماء إلى ٦٠ بار", en: "Raising water pressure to 60 bar" },
      { ar: "تخفيف المحلول المركز في البحر", en: "Diluting brine in the sea" },
    ],
  );
  add(
    "لماذا نعيد الكالسيوم والقلوية إلى الماء بعد الغشاء؟",
    "Why are calcium and alkalinity added back after the membrane?",
    {
      ar: "لأن الماء النقي فقير الأملاح يصدئ المواسير؛ التوازن يحمي الشبكة",
      en: "Because mineral-poor pure water corrodes pipes; balance protects the network",
    },
    [
      { ar: "لزيادة ملوحته حتى يقترب من ماء البحر", en: "To raise its salinity toward seawater" },
      { ar: "لأنه شرط لعمل الغشاء", en: "Because the membrane needs it to work" },
      { ar: "لتلوين الماء قليلًا", en: "To tint the water slightly" },
    ],
  );
  const salt = brinePlan(10000, 0.45, SEAWATER_TDS, 0).saltTonnesPerDay;
  add(
    "محطة تنتج ١٠٠٠٠ م³/يوم باسترداد ٤٥٪ من ماء البحر. كم ملحًا يخرج يوميًا في المحلول المركز تقريبًا؟",
    "A plant makes 10,000 m³/day at 45% recovery from seawater. About how much salt leaves daily in the brine?",
    { ar: `نحو ${fmtNum("ar", salt)} طن`, en: `About ${Math.round(salt).toLocaleString()} tonnes` },
    [
      { ar: "نحو ٨ أطنان", en: "About 8 tonnes" },
      { ar: "نحو ٨٠ طنًا", en: "About 80 tonnes" },
      { ar: "لا يخرج ملح؛ يختفي في الغشاء", en: "No salt leaves; it vanishes in the membrane" },
    ],
  );
  add(
    "أي ترتيب صحيح لمراحل المحطة؟",
    "Which stage order is correct for the plant?",
    {
      ar: "مصفاة مأخذ ← معالجة أولية ← مضخة ضغط عالٍ ← غشاء ← إعادة أملاح وتطهير",
      en: "Intake screens → pretreatment → high-pressure pump → membrane → remineralisation & disinfection",
    },
    [
      {
        ar: "غشاء ← مصفاة مأخذ ← مضخة ضغط عالٍ ← تطهير",
        en: "Membrane → intake screens → high-pressure pump → disinfection",
      },
      {
        ar: "مضخة ضغط عالٍ ← إعادة أملاح ← غشاء ← معالجة أولية",
        en: "High-pressure pump → remineralisation → membrane → pretreatment",
      },
      {
        ar: "تطهير ← غشاء ← مصفاة مأخذ ← معالجة أولية",
        en: "Disinfection → membrane → intake screens → pretreatment",
      },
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
        kind: "desalination",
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
              "٨ أسئلة عن الضغط الأسموزي والاسترداد والطاقة والمحلول المركز — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on osmotic pressure, recovery, energy and brine — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Droplets className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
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
export function WaterDesalinationScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<DesalStore>(() => loadStore());
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);
  const update = (fn: (s: DesalStore) => DesalStore) => {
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
          <Droplets className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محطة تحلية المياه", "Water Desalination Station")}</span>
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
              "من ماء بحر ملوحته ٣٥ ألف ملجم/لتر إلى ماء شرب أقل من ٥٠٠: رتّب مراحل الترشيح والمعالجة، وشغّل غرفة التناضح العكسي بالضغط والملوحة والطاقة، وتتبّع المحلول الملحي المركز حتى يعود إلى البحر، ثم وازِن الماء النهائي. ادخل المحطة واكسب شارة «مهندس تحلية المياه».",
              "From 35,000 mg/L seawater to drinking water under 500: order the filtration and treatment stages, run the reverse-osmosis room by pressure, salinity and energy, track the brine back to the sea, then balance the finished water. Enter the station and earn the “Water Desalination Engineer” badge.")}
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
                "شارة «مهندس تحلية المياه» — خلّصت التحديات الستة كلها!",
                "The “Water Desalination Engineer” badge — you finished all six challenges!")}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><Filter className="h-3.5 w-3.5" /> {L(lang, "مراحل الترشيح", "Filtration stages")}</span>
            <span className="flex items-center gap-1"><Gauge className="h-3.5 w-3.5" /> {L(lang, "الضغط الأسموزي", "Osmotic pressure")}</span>
            <span className="flex items-center gap-1"><Zap className="h-3.5 w-3.5" /> {L(lang, "طاقة لكل متر مكعب", "Energy per m³")}</span>
            <span className="flex items-center gap-1"><Beaker className="h-3.5 w-3.5" /> {L(lang, "المحلول المركز", "Brine")}</span>
            <span className="flex items-center gap-1"><Scale className="h-3.5 w-3.5" /> {L(lang, "موازنة الماء", "Water balance")}</span>
          </p>
        </section>

        <TrainStation lang={lang} ordered={store.trainOrdered}
          onOrdered={() => update((s) =>
            s.trainOrdered ? s : { ...s, trainOrdered: true })} />
        <RoStation lang={lang} tasks={store.roTasks}
          onTask={(id) => update((s) =>
            s.roTasks.includes(id) ? s : { ...s, roTasks: [...s.roTasks, id] })} />
        <BrineStation lang={lang} done={store.brineDone}
          onDone={() => update((s) =>
            s.brineDone ? s : { ...s, brineDone: true })} />
        <PostStation lang={lang} done={store.postDone}
          onDone={() => update((s) =>
            s.postDone ? s : { ...s, postDone: true })} />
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
                "متر مكعب واحد من ماء البحر يحمل نحو ٣٥ كيلوجرامًا من الملح — التحلية لا تدمر هذا الملح، بل تفصله: ماء عذب في اتجاه، ومحلول مركز في الاتجاه الآخر.",
                "One cubic metre of seawater carries about 35 kilograms of salt — desalination does not destroy that salt, it separates it: fresh water one way, brine the other.")}
            </span>
          </p>
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(lang,
                "أرقام المحطة نموذج تعليمي مبسط بقيم نموذجية لمحطات التناضح العكسي، لا تصميمًا هندسيًا لمحطة حقيقية.",
                "The station's numbers are a simplified teaching model with typical reverse-osmosis values, not an engineering design for a real plant.")}
            </span>
          </p>
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <Factory className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(lang,
                "على سواحل مصر على المتوسط والبحر الأحمر تعمل محطات تحلية تخدم مدنًا ساحلية بعيدة عن النيل — وكلما ارتفعت ملوحة المصدر ارتفع الضغط والطاقة اللازمان، كما رأيت بنفسك في غرفة التحكم.",
                "Along Egypt's Mediterranean and Red Sea coasts, desalination plants serve coastal cities far from the Nile — and the saltier the source, the more pressure and energy are needed, as you saw yourself in the control room.")}
            </span>
          </p>
        </section>
      </div>
    </main>
  );
}
