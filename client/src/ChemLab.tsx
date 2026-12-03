// معمل الكيمياء الافتراضي — virtual chemistry lab.
//
// A safe mixing bench: the student picks any two of twelve familiar
// school-lab substances (client/src/chemLabData.ts — built-in
// curriculum content), presses «اخلط» and watches what really happens
// in the beaker — fizzing gas, a colour change, a precipitate
// settling, the thermometer climbing on an invisible neutralisation,
// or iron quietly stealing copper from its blue solution. Every mix
// ends with the observation, the balanced equation where one exists,
// a plain explanation, and a real-lab safety note where the real
// substances deserve respect. Reactions with a visible effect are
// collected as «discoveries» on the device (localStorage), turning the
// bench into a small discovery hunt. Everything is virtual: nothing
// real is touched, spilled or breathed.

import { useEffect, useMemo, useRef, useState } from "react";
import {
Beaker, BookOpenCheck, ChevronLeft, ChevronRight, Eye, FlaskConical,
Lightbulb, Moon, Play, RotateCcw, ShieldAlert, Sparkles, Sun,
Thermometer, Trophy, X,
} from "lucide-react";
import {
KIND_LABEL, PRESETS, REACTIONS, SUBSTANCES, TOTAL_DISCOVERIES,
pairKey, reactionFor, substanceById,
type ChemEffect, type Reaction,
} from "./chemLabData";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const STORE_KEY = "emtehanak.chemLab.v1";
const ROOM_TEMP = 25;

interface LabStore { found: string[]; mixes: number }

function loadStore(): LabStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") {
      const p = parsed as { found?: unknown; mixes?: unknown };
      return {
        found: Array.isArray(p.found) ? p.found.filter((x): x is string => typeof x === "string") : [],
        mixes: typeof p.mixes === "number" && Number.isFinite(p.mixes) ? p.mixes : 0,
      };
    }
  } catch { /* private mode */ }
  return { found: [], mixes: 0 };
}

function saveStore(s: LabStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

const EFFECT_LABEL: Record<ChemEffect, { ar: string; en: string }> = {
  fizz: { ar: "فوران وغاز", en: "Fizzing gas" },
  slowFizz: { ar: "فقاعات بطيئة وغاز", en: "Slow bubbles & gas" },
  color: { ar: "تغيّر لون", en: "Colour change" },
  precipitate: { ar: "تكوّن راسب", en: "Precipitate forms" },
  temp: { ar: "حرارة التعادل", en: "Neutralisation heat" },
  coat: { ar: "إزاحة وترسّب فلز", en: "Displacement & metal coat" },
  none: { ar: "لا تفاعل ملحوظ", en: "No visible reaction" },
};

/** Deterministic pseudo-random from a seed string, for bubble layout. */
function seeded(seed: string, salt: number): number {
  let h = salt * 2654435761;
  for (let i = 0; i < seed.length; i++) h = (h ^ (seed.charCodeAt(i) * (i + 7))) >>> 0;
  h = (h * 2246822519) >>> 0;
  return ((h ^ (h >> 13)) >>> 0) / 4294967295;
}

type Phase = "idle" | "mixing" | "done";

export function ChemLabScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [slotA, setSlotA] = useState<string | null>(null);
  const [slotB, setSlotB] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<Reaction | null>(null);
  const [resultPair, setResultPair] = useState<string | null>(null);
  const [isNewDiscovery, setIsNewDiscovery] = useState(false);
  const [shownTemp, setShownTemp] = useState(ROOM_TEMP);
  const [store, setStore] = useState<LabStore>(loadStore);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const benchRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  // Thermometer easing toward the mixture's real temperature.
  const targetTemp = phase === "done" && result ? ROOM_TEMP + result.tempDelta : ROOM_TEMP;
  useEffect(() => {
    if (shownTemp === targetTemp) return;
    const id = setInterval(() => {
      setShownTemp((cur) => {
        const diff = targetTemp - cur;
        if (Math.abs(diff) <= 0.5) { clearInterval(id); return targetTemp; }
        return cur + Math.sign(diff);
      });
    }, 130);
    return () => clearInterval(id);
  }, [targetTemp, shownTemp]);

  const foundSet = useMemo(() => new Set(store.found), [store.found]);

  const pickSubstance = (id: string) => {
    if (phase === "mixing") return;
    setPhase("idle");
    setResult(null);
    setResultPair(null);
    setIsNewDiscovery(false);
    if (slotA === id) { setSlotA(null); return; }
    if (slotB === id) { setSlotB(null); return; }
    if (!slotA) setSlotA(id);
    else setSlotB(id);
  };

  const startMix = (a: string, b: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setSlotA(a);
    setSlotB(b);
    const r = reactionFor(a, b);
    const key = pairKey(a, b);
    setPhase("mixing");
    setResult(null);
    setResultPair(null);
    setIsNewDiscovery(false);
    timerRef.current = setTimeout(() => {
      setResult(r);
      setResultPair(key);
      setPhase("done");
      setStore((prev) => {
        const isDiscovery = r.effect !== "none";
        const fresh = isDiscovery && !prev.found.includes(key);
        setIsNewDiscovery(fresh);
        const next: LabStore = {
          found: fresh ? [...prev.found, key] : prev.found,
          mixes: prev.mixes + 1,
        };
        saveStore(next);
        return next;
      });
    }, 1900);
  };

  const mix = () => { if (slotA && slotB) startMix(slotA, slotB); };

  const resetBench = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setSlotA(null);
    setSlotB(null);
    setPhase("idle");
    setResult(null);
    setResultPair(null);
    setIsNewDiscovery(false);
  };

  const runPreset = (a: string, b: string) => {
    benchRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    startMix(a, b);
  };

  // ---- beaker state ----
  const subA = slotA ? substanceById(slotA) : null;
  const subB = slotB ? substanceById(slotB) : null;
  const bothSolid = !!subA && !!subB && subA.form !== "liquid" && subB.form !== "liquid";
  const liquidColor = phase === "done" && result
    ? result.resultColor
    : subB ? subB.color : subA ? subA.color : "transparent";
  const liquidHeight = !subA ? 0
    : phase === "done" && bothSolid ? 14
    : subB ? 52
    : subA.form === "liquid" ? 30 : 8;
  const showBubbles = phase === "mixing"
    ? !!(slotA && slotB && ["fizz", "slowFizz"].includes(reactionFor(slotA, slotB).effect))
    : phase === "done" && !!result && (result.effect === "fizz" || result.effect === "slowFizz");
  const showFoam = phase === "done" && result?.effect === "fizz";
  const showSteam = phase === "done" && !!result && result.tempDelta >= 4;
  const sediment = phase === "done" ? result?.sediment : undefined;
  const solidSub = [subA, subB].find((s) => s && s.form !== "liquid") ?? null;
  const solidCoated = phase === "done" && result?.effect === "coat";
  const chalkShrunk = phase === "done" && solidSub?.id === "caco3" && !!result && result.effect === "fizz";
  const bubbleSeed = resultPair ?? (slotA && slotB ? pairKey(slotA, slotB) : "bench");
  const bubbleCount = phase === "done" && result?.effect === "slowFizz" ? 6 : 14;

  const slotChip = (sub: typeof subA, label: string, clear: () => void) => (
    <div className="flex min-h-11 flex-1 items-center gap-2 rounded-2xl border-2 border-line bg-surface px-3 py-1.5">
      {sub ? (
        <>
          <span className="h-4 w-4 shrink-0 rounded-full border border-line" style={{ background: sub.color }} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold leading-tight">{lang === "ar" ? sub.nameAr : sub.nameEn}</span>
            <span className="block text-[11px] leading-tight text-dim" dir="ltr" style={{ textAlign: lang === "ar" ? "right" : "left" }}>{sub.formula}</span>
          </span>
          <button type="button" onClick={clear} disabled={phase === "mixing"}
            aria-label={L(lang, `إزالة ${sub.nameAr}`, `Remove ${sub.nameEn}`)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-dim disabled:opacity-40">
            <X className="h-4 w-4" />
          </button>
        </>
      ) : (
        <span className="text-sm font-semibold text-dim">{label}</span>
      )}
    </div>
  );

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <FlaskConical className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "معمل الكيمياء الافتراضي", "Virtual Chemistry Lab")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {/* ---- intro + safety ---- */}
      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="text-sm leading-relaxed text-ink">
          {L(lang,
            "اختر أي مادتين من رف المعمل واخلطهما في الكأس: قد يفور غاز، أو يتغير اللون، أو يتكوّن راسب، أو ترتفع الحرارة من تفاعل لا تراه العين. كل نتيجة هنا تفاعل حقيقي بمعادلته وشرحه.",
            "Pick any two substances from the lab shelf and mix them in the beaker: a gas may fizz out, the colour may change, a precipitate may form, or the temperature may rise from a reaction the eye cannot see. Every result here is a real reaction, with its equation and explanation.")}
        </p>
        <p className="mt-3 flex items-start gap-2 rounded-2xl px-3 py-2 text-[13px] font-semibold leading-relaxed"
          style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {L(lang,
            "هنا كل شيء افتراضي وآمن تماماً. أما في المعمل الحقيقي فلا تخلط أي مواد من عندك أبداً: نظارات واقية، وإشراف المعلم، ولا لمس ولا شمّ مباشر لأي مادة.",
            "Here everything is virtual and completely safe. In a real lab, never mix substances on your own: safety goggles, a teacher present, and never touch or directly smell any substance.")}
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Trophy className="h-4 w-4" />
            {L(lang, `اكتشفت ${store.found.length} من ${TOTAL_DISCOVERIES} تفاعلاً`, `${store.found.length} of ${TOTAL_DISCOVERIES} reactions discovered`)}
          </span>
          {store.mixes > 0 && (
            <span className="rounded-full bg-surface2 px-3 py-1">
              {L(lang, `${store.mixes} تجربة خلط`, `${store.mixes} mixes tried`)}
            </span>
          )}
        </p>
        <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
          aria-valuenow={store.found.length} aria-valuemin={0} aria-valuemax={TOTAL_DISCOVERIES}
          aria-label={L(lang, "تقدم اكتشاف التفاعلات", "Reaction discovery progress")}>
          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${TOTAL_DISCOVERIES ? (store.found.length / TOTAL_DISCOVERIES) * 100 : 0}%`, background: "var(--accent)" }} />
        </div>
      </div>

      {/* ---- the bench ---- */}
      <div ref={benchRef} className="scroll-mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <div className="flex items-stretch gap-2">
          {slotChip(subA, L(lang, "المادة الأولى — اخترها من الرف", "First substance — pick from the shelf"), () => pickSubstance(slotA!))}
          <span className="flex items-center font-display text-xl font-black text-dim" aria-hidden>+</span>
          {slotChip(subB, L(lang, "المادة الثانية", "Second substance"), () => pickSubstance(slotB!))}
        </div>

        {(subA || subB) && phase !== "done" && (
          <p className="mt-2.5 text-[13px] leading-relaxed text-dim">
            {[subA, subB].filter(Boolean).map((s) => `${lang === "ar" ? s!.nameAr : s!.nameEn} (${lang === "ar" ? KIND_LABEL[s!.kind].ar : KIND_LABEL[s!.kind].en}): ${lang === "ar" ? s!.descAr : s!.descEn}`).join(" · ")}
          </p>
        )}

        {/* beaker + thermometer */}
        <div className="relative mx-auto mt-2 flex w-fit items-end gap-3 px-2 pb-1 pt-6">
          {showSteam && (
            <div className="pointer-events-none absolute -top-1 left-1/2 flex -translate-x-1/2 gap-3" aria-hidden>
              {[0, 1].map((i) => (
                <span key={i} className="anim-chem-steam block h-5 w-2.5 rounded-full bg-dim/40 blur-[3px]"
                  style={{ animationDelay: `${i * 0.9}s` }} />
              ))}
            </div>
          )}
          <div className="relative h-52 w-44" role="img"
            aria-label={phase === "done" && result
              ? (lang === "ar" ? result.obsAr : result.obsEn)
              : L(lang, "كأس المعمل", "The lab beaker")}>
            {/* liquid + contents, clipped to the glass interior so
                nothing ever spills past the beaker walls */}
            <div className="absolute inset-0" aria-hidden
              style={{ clipPath: "polygon(41% 15%, 86% 15%, 80% 91%, 48% 91%)" }}>
              <div className="absolute inset-x-0 overflow-hidden transition-all duration-1000"
                style={{ bottom: "9%", height: `${liquidHeight}%`, background: liquidColor }}>
                {showFoam && (
                  <div className="anim-chem-foam absolute inset-x-0 top-0 h-3.5 bg-white/70 blur-[2px]" />
                )}
                {showBubbles && (
                  <div className="absolute inset-0">
                    {Array.from({ length: bubbleCount }, (_, i) => {
                      const r1 = seeded(bubbleSeed, i * 3 + 1);
                      const r2 = seeded(bubbleSeed, i * 3 + 2);
                      const r3 = seeded(bubbleSeed, i * 3 + 3);
                      return (
                        <span key={i} className="anim-chem-bubble absolute bottom-1 rounded-full border border-white/80 bg-white/40"
                          style={{
                            insetInlineStart: `${8 + r1 * 78}%`,
                            width: `${5 + r2 * 8}px`,
                            height: `${5 + r2 * 8}px`,
                            animationDuration: `${(phase === "mixing" ? 0.9 : 1.5) + r3 * 0.9}s`,
                            animationDelay: `${r2 * 1.4}s`,
                          }} />
                      );
                    })}
                  </div>
                )}
                {sediment && (
                  <div className="absolute inset-x-0 bottom-0 h-4 transition-all duration-1000"
                    style={{ background: sediment, clipPath: "polygon(0 30%, 100% 10%, 100% 100%, 0 100%)" }} />
                )}
              </div>
              {/* solid piece (iron filings / chalk) resting on the bottom */}
              {solidSub && (
                <div className="absolute transition-all duration-1000"
                  style={{ bottom: "9.5%", left: "63.5%", transform: `translateX(-50%) scale(${chalkShrunk ? 0.55 : 1})`, opacity: chalkShrunk ? 0.75 : 1 }}>
                  {solidSub.id === "iron" ? (
                    <div className="h-4 w-16 rounded-t-full transition-colors duration-1000"
                      style={{ background: solidCoated ? "#b87333" : "#5d5d66" }} />
                  ) : (
                    <div className="h-6 w-11 rounded-md border border-line bg-[#f2efe7] shadow-sm" />
                  )}
                </div>
              )}
            </div>
            {/* glass */}
            <svg viewBox="0 0 176 208" className="absolute inset-0 h-full w-full" aria-hidden>
              <path d="M28 14 L62 14 L70 30 L82 178 Q84 194 100 194 L128 194 Q144 194 146 178 L154 30 L166 14 L148 14"
                fill="none" stroke="var(--dim)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" opacity="0.75" />
              <path d="M154 30 L146 178" fill="none" stroke="var(--dim)" strokeWidth="2" opacity="0.25" />
            </svg>
          </div>
          {/* thermometer */}
          <div className="flex flex-col items-center gap-1 pb-1" aria-hidden>
            <div className="relative h-36 w-3.5 overflow-hidden rounded-full border-2 border-line bg-surface2">
              <div className="absolute inset-x-0 bottom-0 transition-all duration-500"
                style={{
                  height: `${Math.min(100, Math.max(4, ((shownTemp - 10) / 30) * 100))}%`,
                  background: shownTemp > ROOM_TEMP ? "var(--bad)" : shownTemp < ROOM_TEMP ? "#3a7bd5" : "var(--gold)",
                }} />
            </div>
            <span className="flex items-center gap-0.5 text-[13px] font-black tabular-nums">
              <Thermometer className="h-3.5 w-3.5 text-dim" />
              {shownTemp}°
            </span>
          </div>
        </div>

        {phase === "done" && result?.gasFormula && (
          <p className="pop-in mx-auto -mt-1 w-fit rounded-full bg-accentsoft px-3.5 py-1.5 text-sm font-bold text-accent">
            {L(lang, `الغاز المتصاعد: ${result.gasAr} (${result.gasFormula})`, `Gas released: ${result.gasEn} (${result.gasFormula})`)}
          </p>
        )}
        {phase === "mixing" && (
          <p className="mt-1 text-center text-sm font-bold text-dim" role="status">
            {L(lang, "جارٍ الخلط… راقب الكأس وميزان الحرارة", "Mixing… watch the beaker and the thermometer")}
          </p>
        )}

        <div className="mt-3 flex gap-2">
          <button type="button" onClick={mix} disabled={!slotA || !slotB || phase === "mixing"}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-black text-white transition disabled:opacity-40">
            <Play className="h-5 w-5" fill="currentColor" />
            {phase === "mixing" ? L(lang, "جارٍ الخلط…", "Mixing…") : L(lang, "اخلط المادتين", "Mix the two")}
          </button>
          <button type="button" onClick={resetBench} disabled={phase === "mixing" || (!slotA && !slotB)}
            aria-label={L(lang, "كأس جديد: إفراغ طاولة المعمل", "New beaker: clear the bench")}
            className="flex min-h-12 w-12 items-center justify-center rounded-2xl border-2 border-line bg-surface text-dim transition disabled:opacity-40">
            <RotateCcw className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* ---- result ---- */}
      {phase === "done" && result && subA && subB && (
        <section className="pop-in mt-4 rounded-3xl border-2 p-4 shadow-sm"
          style={{ borderColor: result.effect === "none" ? "var(--border)" : "var(--accent)", background: "var(--surface)" }}
          aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-black"
              style={result.effect === "none"
                ? { background: "var(--surface-2)", color: "var(--dim)" }
                : { background: "var(--accent-soft)", color: "var(--accent)" }}>
              <Sparkles className="h-4 w-4" />
              {lang === "ar" ? EFFECT_LABEL[result.effect].ar : EFFECT_LABEL[result.effect].en}
            </span>
            <span className="text-sm font-bold text-dim">
              {lang === "ar" ? subA.nameAr : subA.nameEn} + {lang === "ar" ? subB.nameAr : subB.nameEn}
            </span>
            {isNewDiscovery && (
              <span className="flex items-center gap-1 rounded-full px-3 py-1 text-sm font-black"
                style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                <Trophy className="h-4 w-4" />
                {L(lang, "اكتشاف جديد!", "New discovery!")}
              </span>
            )}
          </div>

          <h2 className="mt-3 flex items-center gap-1.5 font-display text-base font-black">
            <Eye className="h-5 w-5 text-accent" />
            {L(lang, "ماذا تلاحظ؟", "What do you observe?")}
          </h2>
          <p className="mt-1 text-sm leading-relaxed">{lang === "ar" ? result.obsAr : result.obsEn}</p>
          {result.tempDelta !== 0 && (
            <p className="mt-1.5 flex items-center gap-1.5 text-sm font-bold" style={{ color: result.tempDelta > 0 ? "var(--bad)" : "#3a7bd5" }}>
              <Thermometer className="h-4 w-4" />
              {result.tempDelta > 0
                ? L(lang, `الحرارة: من ${ROOM_TEMP}° إلى ${ROOM_TEMP + result.tempDelta}° (تفاعل طارد للحرارة)`, `Temperature: ${ROOM_TEMP}° → ${ROOM_TEMP + result.tempDelta}° (exothermic)`)
                : L(lang, `الحرارة: من ${ROOM_TEMP}° إلى ${ROOM_TEMP + result.tempDelta}° (تفاعل ماص للحرارة)`, `Temperature: ${ROOM_TEMP}° → ${ROOM_TEMP + result.tempDelta}° (endothermic)`)}
            </p>
          )}

          {result.eq && (
            <div className="mt-3 overflow-x-auto rounded-2xl bg-surface2 px-4 py-3 text-center" dir="ltr">
              <span className="whitespace-nowrap font-display text-[15px] font-black tracking-wide">{result.eq}</span>
            </div>
          )}

          <h3 className="mt-4 flex items-center gap-1.5 font-display text-base font-black">
            <Lightbulb className="h-5 w-5" style={{ color: "var(--gold)" }} />
            {L(lang, "ماذا حدث ولماذا؟", "What happened, and why?")}
          </h3>
          <p className="mt-1 text-sm leading-relaxed">{lang === "ar" ? result.explainAr : result.explainEn}</p>

          {(result.noteAr || result.noteEn) && (
            <p className="mt-3 flex items-start gap-2 rounded-2xl px-3 py-2 text-[13px] font-semibold leading-relaxed"
              style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              {lang === "ar" ? result.noteAr : result.noteEn}
            </p>
          )}
        </section>
      )}

      {/* ---- the shelf ---- */}
      <h2 className="mt-6 flex items-center gap-2 font-display text-lg font-black">
        <Beaker className="h-5 w-5 text-accent" />
        {L(lang, "رف المواد", "The substance shelf")}
      </h2>
      <p className="mt-1 text-sm text-dim">
        {L(lang, "اضغط مادة لتضعها في الكأس، واضغطها مرة أخرى لإخراجها. بعض الثنائيات تتفاعل وبعضها لا — اكتشف بنفسك.", "Tap a substance to put it in the beaker; tap it again to take it out. Some pairs react and some do not — discover which yourself.")}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="group" aria-label={L(lang, "مواد المعمل", "Lab substances")}>
        {SUBSTANCES.map((s) => {
          const slot = slotA === s.id ? 1 : slotB === s.id ? 2 : 0;
          const discoveredWith = SUBSTANCES.some((o) => o.id !== s.id && foundSet.has(pairKey(s.id, o.id)));
          return (
            <button key={s.id} type="button" onClick={() => pickSubstance(s.id)} disabled={phase === "mixing"}
              aria-pressed={slot > 0}
              className="relative flex min-h-[74px] flex-col items-start gap-1 rounded-2xl border-2 p-3 text-start transition disabled:opacity-50"
              style={slot > 0
                ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                : { borderColor: "var(--border)", background: "var(--surface)" }}>
              {slot > 0 && (
                <span className="absolute -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-accent font-display text-xs font-black text-white"
                  style={{ insetInlineEnd: "-0.4rem" }} aria-hidden>{slot}</span>
              )}
              <span className="flex w-full items-center gap-2">
                <span className="h-5 w-5 shrink-0 rounded-full border border-line shadow-inner" style={{ background: s.color }} aria-hidden />
                <span className="min-w-0 flex-1 truncate text-sm font-bold leading-tight">{lang === "ar" ? s.nameAr : s.nameEn}</span>
              </span>
              <span className="flex w-full items-center justify-between gap-1">
                <span className="text-xs font-semibold text-dim" dir="ltr">{s.formula}</span>
                <span className="rounded-full bg-surface2 px-2 py-0.5 text-[11px] font-bold text-dim">
                  {lang === "ar" ? KIND_LABEL[s.kind].ar : KIND_LABEL[s.kind].en}
                </span>
              </span>
              {discoveredWith && (
                <span className="sr-only">{L(lang, "لها تفاعل مكتشف", "Has a discovered reaction")}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* ---- guided experiments ---- */}
      <h2 className="mt-7 flex items-center gap-2 font-display text-lg font-black">
        <BookOpenCheck className="h-5 w-5 text-accent" />
        {L(lang, "تجارب مشهورة جرّبها", "Famous experiments to try")}
      </h2>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        {PRESETS.map((p) => {
          const done = foundSet.has(pairKey(p.a, p.b));
          return (
            <button key={p.id} type="button" onClick={() => runPreset(p.a, p.b)} disabled={phase === "mixing"}
              className="flex min-h-[76px] flex-col items-start gap-1 rounded-2xl border-2 border-line bg-surface p-3.5 text-start shadow-sm transition disabled:opacity-50">
              <span className="flex w-full items-center gap-2">
                <FlaskConical className="h-4.5 w-4.5 shrink-0 text-accent" />
                <span className="min-w-0 flex-1 truncate font-display text-[15px] font-black">{lang === "ar" ? p.nameAr : p.nameEn}</span>
                {done && (
                  <span className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black"
                    style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                    <Trophy className="h-3 w-3" />
                    {L(lang, "اكتشفتها", "Discovered")}
                  </span>
                )}
              </span>
              <span className="text-[13px] leading-relaxed text-dim">{lang === "ar" ? p.hintAr : p.hintEn}</span>
              <span className="text-xs font-bold text-accent">
                {(lang === "ar" ? substanceById(p.a).nameAr : substanceById(p.a).nameEn)} + {(lang === "ar" ? substanceById(p.b).nameAr : substanceById(p.b).nameEn)}
              </span>
            </button>
          );
        })}
      </div>

      {/* ---- discovery journal ---- */}
      <h2 className="mt-7 flex items-center gap-2 font-display text-lg font-black">
        <Trophy className="h-5 w-5" style={{ color: "var(--gold)" }} />
        {L(lang, "سجل اكتشافاتي", "My discovery journal")}
      </h2>
      {store.found.length === 0 ? (
        <p className="mt-2 rounded-2xl border border-dashed border-line bg-surface px-4 py-3.5 text-sm leading-relaxed text-dim">
          {L(lang,
            `لم تكتشف أي تفاعل بعد. هناك ${TOTAL_DISCOVERIES} تفاعلاً حقيقياً يختبئ بين المواد الاثنتي عشرة — ابدأ بالخل وصودا الخبز!`,
            `No reactions discovered yet. ${TOTAL_DISCOVERIES} real reactions are hiding among the twelve substances — start with vinegar and baking soda!`)}
        </p>
      ) : (
        <>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {store.found.map((key) => {
              const [x = "", y = ""] = key.split("|");
              const r = REACTIONS[key];
              if (!r) return null;
              return (
                <button key={key} type="button" disabled={phase === "mixing"}
                  onClick={() => runPreset(x, y)}
                  className="flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2 text-start shadow-sm transition disabled:opacity-50"
                  aria-label={L(lang, "إعادة تجربة", "Replay experiment")}>
                  <Sparkles className="h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
                  <span className="min-w-0 flex-1 truncate text-sm font-bold">
                    {(lang === "ar" ? substanceById(x).nameAr : substanceById(x).nameEn)} + {(lang === "ar" ? substanceById(y).nameAr : substanceById(y).nameEn)}
                  </span>
                  <span className="shrink-0 rounded-full bg-accentsoft px-2 py-0.5 text-[11px] font-black text-accent">
                    {lang === "ar" ? EFFECT_LABEL[r.effect].ar : EFFECT_LABEL[r.effect].en}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-sm font-semibold text-dim">
            {store.found.length >= TOTAL_DISCOVERIES
              ? L(lang, "مذهل! اكتشفت كل التفاعلات في المعمل — كيميائي حقيقي.", "Amazing! You discovered every reaction in the lab — a true chemist.")
              : L(lang, `تبقّى ${TOTAL_DISCOVERIES - store.found.length} تفاعلاً بانتظارك. تلميح: الكاشف البنفسجي يحب أن يجرّب كل شيء، والقواعد تخفي حرارة لا تُرى.`, `${TOTAL_DISCOVERIES - store.found.length} reactions still waiting. Hint: the purple indicator loves to try everything, and bases hide invisible heat.`)}
          </p>
        </>
      )}
    </main>
  );
}
