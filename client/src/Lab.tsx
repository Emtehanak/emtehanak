// Interactive lab (المختبر التفاعلي): forty-five hands-on experiments
// the student drives directly — thirty school experiments (drag a
// triangle's corners, swing a pendulum, Ohm's law, a lever, density,
// magnets, reflection, plant growth, color mixing, a spring, moon
// phases, a friction ramp, sound waves, the water cycle and a complete
// solar system with full planet data, plus seasons, day & night, states
// of matter, pH, electromagnets, pulleys, pressure, wave properties,
// refraction, shadows, gears, gas expansion, series/parallel circuits,
// a prism and air pressure) plus fifteen university-level experiments
// presented "for knowledge" (a function plotter, projectile motion,
// vector addition, the derivative as a tangent slope, exponential
// growth/decay, Riemann integrals, limits, complex numbers, matrix
// transformations, the normal distribution, Fourier series, the
// binomial distribution, least-squares regression, Lissajous curves
// and damped oscillation). Everything is computed live in the browser
// from the student's own gestures; nothing here is a video or a
// picture pretending to be interactive.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import {
Activity, ArrowDownUp, BatteryCharging, Beaker, Bell, ChevronLeft,
ChevronRight, Clock, CloudRain, Cog, Compass, Crosshair, Dices,
Droplets, FlaskConical, Gauge, Globe, GraduationCap, LayoutGrid,
Layers, Lightbulb, Magnet, Moon, Mountain, Orbit, Palette, Rainbow,
Repeat, Rocket, Scale, Settings, Sigma, Sprout, Sun,
Sunset, Target, Thermometer, Timer, TrendingDown, TrendingUp,
Triangle, Waves, Wind, Zap, type LucideIcon,
} from "lucide-react";
import { t, type DictKey, type Lang } from "./i18n";

type ExpId =
  | "triangle" | "pendulum" | "water" | "solar" | "ohm" | "lever"
  | "density" | "magnet" | "reflect" | "plant" | "colors" | "spring"
  | "moon" | "ramp" | "sound"
  | "seasons" | "daynight" | "states" | "ph" | "electromagnet"
  | "pulley" | "pressure" | "waves" | "refraction" | "shadow"
  | "gears" | "balloon" | "circuits2" | "prism" | "airpressure"
  | "graph" | "projectile" | "vectors" | "deriv" | "expo"
  | "integral" | "limits" | "complex" | "matrix" | "normal"
  | "fourier" | "binomial" | "regression" | "lissajous" | "damped";

interface ExpDef { id: ExpId; key: string; icon: LucideIcon }

const SCHOOL_EXPS: ExpDef[] = [
  { id: "triangle", key: "labExpTriangle", icon: Triangle },
  { id: "pendulum", key: "labExpPendulum", icon: Timer },
  { id: "solar", key: "labExpSolar", icon: Orbit },
  { id: "water", key: "labExpWater", icon: Droplets },
  { id: "ohm", key: "labExpOhm", icon: Zap },
  { id: "lever", key: "labExpLever", icon: Scale },
  { id: "density", key: "labExpDensity", icon: Waves },
  { id: "magnet", key: "labExpMagnet", icon: Magnet },
  { id: "reflect", key: "labExpReflect", icon: Sun },
  { id: "plant", key: "labExpPlant", icon: Sprout },
  { id: "colors", key: "labExpColors", icon: Palette },
  { id: "spring", key: "labExpSpring", icon: ArrowDownUp },
  { id: "moon", key: "labExpMoon", icon: Moon },
  { id: "ramp", key: "labExpRamp", icon: Mountain },
  { id: "sound", key: "labExpSound", icon: Activity },
  { id: "seasons", key: "labExpSeasons", icon: Globe },
  { id: "daynight", key: "labExpDayNight", icon: Clock },
  { id: "states", key: "labExpStates", icon: Thermometer },
  { id: "ph", key: "labExpPh", icon: Beaker },
  { id: "electromagnet", key: "labExpElectromagnet", icon: BatteryCharging },
  { id: "pulley", key: "labExpPulley", icon: Cog },
  { id: "pressure", key: "labExpPressure", icon: Gauge },
  { id: "waves", key: "labExpWaves", icon: Waves },
  { id: "refraction", key: "labExpRefraction", icon: Droplets },
  { id: "shadow", key: "labExpShadow", icon: Sunset },
  { id: "gears", key: "labExpGears", icon: Settings },
  { id: "balloon", key: "labExpBalloon", icon: Wind },
  { id: "circuits2", key: "labExpCircuits2", icon: Lightbulb },
  { id: "prism", key: "labExpPrism", icon: Rainbow },
  { id: "airpressure", key: "labExpAirPressure", icon: CloudRain },
];

const UNI_EXPS: ExpDef[] = [
  { id: "graph", key: "labExpGraph", icon: Sigma },
  { id: "projectile", key: "labExpProjectile", icon: Rocket },
  { id: "vectors", key: "labExpVectors", icon: TrendingUp },
  { id: "deriv", key: "labExpDeriv", icon: Sigma },
  { id: "expo", key: "labExpExp", icon: TrendingUp },
  { id: "integral", key: "labExpIntegral", icon: Layers },
  { id: "limits", key: "labExpLimits", icon: Crosshair },
  { id: "complex", key: "labExpComplex", icon: Compass },
  { id: "matrix", key: "labExpMatrix", icon: LayoutGrid },
  { id: "normal", key: "labExpNormal", icon: Bell },
  { id: "fourier", key: "labExpFourier", icon: Activity },
  { id: "binomial", key: "labExpBinomial", icon: Dices },
  { id: "regression", key: "labExpRegression", icon: Target },
  { id: "lissajous", key: "labExpLissajous", icon: Repeat },
  { id: "damped", key: "labExpDamped", icon: TrendingDown },
];

function toSvgCoords(e: ReactPointerEvent, svg: SVGSVGElement, vbW: number, vbH: number): { x: number; y: number } {
  const rect = svg.getBoundingClientRect();
  const scale = Math.min(rect.width / vbW, rect.height / vbH);
  const offX = (rect.width - vbW * scale) / 2;
  const offY = (rect.height - vbH * scale) / 2;
  return {
    x: (e.clientX - rect.left - offX) / scale,
    y: (e.clientY - rect.top - offY) / scale,
  };
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

// Shared experiment shell: hint line on top, the interactive scene,
// then whatever controls/readouts the experiment renders as children.
function ExpShell({ lang, hintKey, children }: { lang: Lang; hintKey: DictKey; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <p className="mb-3 text-sm leading-relaxed text-dim">{t(lang, hintKey)}</p>
      {children}
    </section>
  );
}

function LabSlider({ id, label, min, max, step, value, display, onChange }: {
  id: string; label: string; min: number; max: number; step: number;
  value: number; display: string; onChange: (v: number) => void;
}) {
  return (
    <div className="mt-3">
      <label className="block text-sm font-bold text-dim" htmlFor={id}>
        {label}: <span className="text-ink">{display}</span>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--accent)]" />
    </div>
  );
}

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-surface2 px-3 py-2 text-center">
      <div className="text-[11px] font-bold text-dim">{label}</div>
      <div className="font-display text-sm font-black">{value}</div>
    </div>
  );
}

export function LabScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const [exp, setExp] = useState<ExpId | null>(null);
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const current = [...SCHOOL_EXPS, ...UNI_EXPS].find((e) => e.id === exp);

  const renderCards = (defs: ExpDef[]) => (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {defs.map((d) => (
        <button key={d.id} type="button" onClick={() => setExp(d.id)}
          className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl border border-line bg-surface p-3 text-center shadow-sm">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accentsoft text-accent">
            <d.icon className="h-5.5 w-5.5" />
          </span>
          <span className="text-sm font-bold leading-tight">{t(lang, d.key as DictKey)}</span>
        </button>
      ))}
    </div>
  );

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={() => (exp ? setExp(null) : onClose())}
          aria-label={exp ? t(lang, "labAllExps") : t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <FlaskConical className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{exp && current ? t(lang, current.key as DictKey) : t(lang, "labTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!exp && (
        <>
          <p className="mb-4 text-sm leading-relaxed text-dim">{t(lang, "labIntro")}</p>
          <h2 className="mb-2 font-display text-base font-black">
            {t(lang, "labSchoolSection")} · {SCHOOL_EXPS.length}
          </h2>
          {renderCards(SCHOOL_EXPS)}
          <h2 className="mb-1 mt-6 flex items-center gap-2 font-display text-base font-black">
            <GraduationCap className="h-5 w-5 text-gold" />
            {t(lang, "labUniSection")} · {UNI_EXPS.length}
          </h2>
          <p className="mb-2 text-sm leading-relaxed text-dim">{t(lang, "labUniDesc")}</p>
          {renderCards(UNI_EXPS)}
        </>
      )}

      {exp === "triangle" && <TriangleExp lang={lang} />}
      {exp === "pendulum" && <PendulumExp lang={lang} />}
      {exp === "water" && <WaterExp lang={lang} />}
      {exp === "solar" && <SolarExp lang={lang} />}
      {exp === "ohm" && <OhmExp lang={lang} />}
      {exp === "lever" && <LeverExp lang={lang} />}
      {exp === "density" && <DensityExp lang={lang} />}
      {exp === "magnet" && <MagnetExp lang={lang} />}
      {exp === "reflect" && <ReflectExp lang={lang} />}
      {exp === "plant" && <PlantExp lang={lang} />}
      {exp === "colors" && <ColorsExp lang={lang} />}
      {exp === "spring" && <SpringExp lang={lang} />}
      {exp === "moon" && <MoonExp lang={lang} />}
      {exp === "ramp" && <RampExp lang={lang} />}
      {exp === "sound" && <SoundExp lang={lang} />}
      {exp === "seasons" && <SeasonsExp lang={lang} />}
      {exp === "daynight" && <DayNightExp lang={lang} />}
      {exp === "states" && <StatesExp lang={lang} />}
      {exp === "ph" && <PhExp lang={lang} />}
      {exp === "electromagnet" && <ElectromagnetExp lang={lang} />}
      {exp === "pulley" && <PulleyExp lang={lang} />}
      {exp === "pressure" && <PressureExp lang={lang} />}
      {exp === "waves" && <WavesExp lang={lang} />}
      {exp === "refraction" && <RefractionExp lang={lang} />}
      {exp === "shadow" && <ShadowExp lang={lang} />}
      {exp === "gears" && <GearsExp lang={lang} />}
      {exp === "balloon" && <BalloonExp lang={lang} />}
      {exp === "circuits2" && <Circuits2Exp lang={lang} />}
      {exp === "prism" && <PrismExp lang={lang} />}
      {exp === "airpressure" && <AirPressureExp lang={lang} />}
      {exp === "graph" && <GraphExp lang={lang} />}
      {exp === "projectile" && <ProjectileExp lang={lang} />}
      {exp === "vectors" && <VectorsExp lang={lang} />}
      {exp === "deriv" && <DerivExp lang={lang} />}
      {exp === "expo" && <ExpoExp lang={lang} />}
      {exp === "integral" && <IntegralExp lang={lang} />}
      {exp === "limits" && <LimitsExp lang={lang} />}
      {exp === "complex" && <ComplexExp lang={lang} />}
      {exp === "matrix" && <MatrixExp lang={lang} />}
      {exp === "normal" && <NormalExp lang={lang} />}
      {exp === "fourier" && <FourierExp lang={lang} />}
      {exp === "binomial" && <BinomialExp lang={lang} />}
      {exp === "regression" && <RegressionExp lang={lang} />}
      {exp === "lissajous" && <LissajousExp lang={lang} />}
      {exp === "damped" && <DampedExp lang={lang} />}
    </main>
  );
}

// ---------------- triangle explorer ----------------

function angleAt(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const v1 = { x: a.x - p.x, y: a.y - p.y };
  const v2 = { x: b.x - p.x, y: b.y - p.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const m1 = Math.hypot(v1.x, v1.y) || 1;
  const m2 = Math.hypot(v2.x, v2.y) || 1;
  return Math.round((Math.acos(clamp(dot / (m1 * m2), -1, 1)) * 180) / Math.PI);
}

function TriangleExp({ lang }: { lang: Lang }) {
  const [pts, setPts] = useState([{ x: 160, y: 36 }, { x: 52, y: 196 }, { x: 272, y: 196 }]);
  const dragRef = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const angles = [
    angleAt(pts[0]!, pts[1]!, pts[2]!),
    angleAt(pts[1]!, pts[0]!, pts[2]!),
    angleAt(pts[2]!, pts[0]!, pts[1]!),
  ];
  const colors = ["var(--accent)", "var(--gold)", "#7c5cd6"];

  const onMove = (e: ReactPointerEvent) => {
    const i = dragRef.current;
    if (i === null || !svgRef.current) return;
    const c = toSvgCoords(e, svgRef.current, 320, 240);
    setPts((prev) => prev.map((p, j) => (j === i ? { x: clamp(c.x, 16, 304), y: clamp(c.y, 16, 224) } : p)));
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <p className="mb-3 text-sm leading-relaxed text-dim">{t(lang, "labTriangleHint")}</p>
      <svg ref={svgRef} viewBox="0 0 320 240" className="w-full touch-none select-none"
        role="img" aria-label={t(lang, "labExpTriangle")}
        onPointerMove={onMove}
        onPointerUp={() => { dragRef.current = null; }}
        onPointerLeave={() => { dragRef.current = null; }}>
        <polygon points={pts.map((p) => `${p.x},${p.y}`).join(" ")}
          fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
        {pts.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="17" fill="transparent"
              onPointerDown={(e) => { dragRef.current = i; (e.target as Element).setPointerCapture?.(e.pointerId); }}
              style={{ cursor: "grab", touchAction: "none" }} />
            <circle cx={p.x} cy={p.y} r="10" fill={colors[i]} stroke="#fff" strokeWidth="2.5" pointerEvents="none" />
            <text x={p.x} y={p.y - 20} textAnchor="middle" fontSize="14" fontWeight="800" fill={colors[i]}>
              {angles[i]}°
            </text>
          </g>
        ))}
      </svg>
      <div className="mt-3 flex items-center justify-center gap-2 text-center">
        {angles.map((a, i) => (
          <span key={i} className="rounded-full px-3 py-1.5 font-display text-sm font-bold text-white" style={{ background: colors[i] }}>
            {a}°
          </span>
        ))}
        <span className="font-display text-lg font-black">= {angles.reduce((s, a) => s + a, 0)}°</span>
      </div>
      <p className="mt-2 text-center text-xs font-bold text-dim">{t(lang, "labAngleSum")}: 180°</p>
    </section>
  );
}

// ---------------- pendulum ----------------

function PendulumExp({ lang }: { lang: Lang }) {
  const [lengthPx, setLengthPx] = useState(120); // 60..160 px ≙ 0.6..1.6 m
  const [angle, setAngle] = useState(0.6);       // radians, live
  const swingRef = useRef<{ amp: number; start: number }>({ amp: 0.6, start: performance.now() });
  const dragRef = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const meters = lengthPx / 100;
  const period = 2 * Math.PI * Math.sqrt(meters / 9.8);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      if (!dragRef.current) {
        const { amp, start } = swingRef.current;
        const tSec = (performance.now() - start) / 1000;
        setAngle(amp * Math.cos((2 * Math.PI * tSec) / period));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [period]);

  const pivot = { x: 160, y: 28 };
  const bob = {
    x: pivot.x + lengthPx * Math.sin(angle),
    y: pivot.y + lengthPx * Math.cos(angle),
  };

  const onDrag = (e: ReactPointerEvent) => {
    if (!dragRef.current || !svgRef.current) return;
    const c = toSvgCoords(e, svgRef.current, 320, 240);
    const theta = Math.atan2(c.x - pivot.x, c.y - pivot.y);
    setAngle(clamp(theta, -1.2, 1.2));
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <p className="mb-3 text-sm leading-relaxed text-dim">{t(lang, "labPendulumHint")}</p>
      <svg ref={svgRef} viewBox="0 0 320 240" className="w-full touch-none select-none"
        role="img" aria-label={t(lang, "labExpPendulum")}
        onPointerMove={onDrag}
        onPointerUp={() => {
          if (dragRef.current) {
            dragRef.current = false;
            swingRef.current = { amp: angle, start: performance.now() };
          }
        }}>
        <line x1="70" y1={pivot.y} x2="250" y2={pivot.y} stroke="var(--border)" strokeWidth="6" strokeLinecap="round" />
        <line x1={pivot.x} y1={pivot.y} x2={bob.x} y2={bob.y} stroke="var(--dim)" strokeWidth="2.5" />
        <circle cx={pivot.x} cy={pivot.y} r="6" fill="var(--ink)" />
        <circle cx={bob.x} cy={bob.y} r="26" fill="transparent"
          onPointerDown={(e) => { dragRef.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); }}
          style={{ cursor: "grab", touchAction: "none" }} />
        <circle cx={bob.x} cy={bob.y} r="16" fill="var(--gold)" stroke="#fff" strokeWidth="2.5" pointerEvents="none" />
      </svg>
      <label className="mt-2 block text-sm font-bold text-dim" htmlFor="lab-pendulum-length">
        {t(lang, "labPendulumLength")}: {meters.toFixed(1)} m
      </label>
      <input id="lab-pendulum-length" type="range" min={60} max={160} step={5} value={lengthPx}
        onChange={(e) => setLengthPx(Number(e.target.value))}
        className="w-full accent-[var(--accent)]" />
      <p className="mt-2 text-center font-display text-lg font-bold">
        {t(lang, "labPendulumPeriod")}: {period.toFixed(2)} {t(lang, "labSecondsUnit")}
      </p>
    </section>
  );
}

// ---------------- water cycle ----------------

type WaterStage = "evap" | "cond" | "rain" | "collect";

function WaterExp({ lang }: { lang: Lang }) {
  const [stage, setStage] = useState<WaterStage>("evap");
  const stages: { id: WaterStage; nameKey: DictKey; descKey: DictKey }[] = [
    { id: "evap", nameKey: "labWaterEvap", descKey: "labWaterEvapDesc" },
    { id: "cond", nameKey: "labWaterCond", descKey: "labWaterCondDesc" },
    { id: "rain", nameKey: "labWaterRain", descKey: "labWaterRainDesc" },
    { id: "collect", nameKey: "labWaterCollect", descKey: "labWaterCollectDesc" },
  ];
  const hl = (s: WaterStage) => (stage === s ? 1 : 0.35);
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <p className="mb-3 text-sm leading-relaxed text-dim">{t(lang, "labWaterHint")}</p>
      <svg viewBox="0 0 320 200" className="w-full select-none" role="img" aria-label={t(lang, "labExpWater")}>
        {/* sea */}
        <path d="M0 158 Q 80 146 160 158 T 320 158 V200 H0 Z" fill="#2e7fc2" opacity={hl("collect")} />
        {/* sun + evaporation arrows */}
        <g opacity={hl("evap")}>
          <circle cx="52" cy="36" r="20" fill="var(--gold)" />
          <path d="M120 150 q6 -18 0 -34 M150 152 q-6 -18 0 -34 M180 150 q6 -18 0 -34" stroke="var(--gold)" strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
        {/* cloud */}
        <g opacity={hl("cond")}>
          <ellipse cx="212" cy="44" rx="46" ry="20" fill="var(--surface-2)" stroke="var(--dim)" strokeWidth="1.5" />
          <ellipse cx="188" cy="54" rx="34" ry="15" fill="var(--surface-2)" />
          <ellipse cx="238" cy="54" rx="34" ry="15" fill="var(--surface-2)" />
        </g>
        {/* rain */}
        <g opacity={hl("rain")} stroke="#2e7fc2" strokeWidth="3" strokeLinecap="round">
          <line x1="186" y1="76" x2="180" y2="94" />
          <line x1="212" y1="78" x2="206" y2="96" />
          <line x1="238" y1="76" x2="232" y2="94" />
          <line x1="199" y1="98" x2="193" y2="116" />
          <line x1="225" y1="98" x2="219" y2="116" />
        </g>
        {/* river flowing to the sea */}
        <path d="M238 118 q-14 16 -34 20 q-22 4 -30 16" stroke="#2e7fc2" strokeWidth="6" fill="none" strokeLinecap="round" opacity={hl("collect")} />
        {/* hills */}
        <path d="M0 158 Q 60 128 120 150 T 320 140 V200 H0 Z" fill="var(--good)" opacity="0.25" />
      </svg>
      <div className="mt-3 grid grid-cols-4 gap-1.5" role="tablist" aria-label={t(lang, "labExpWater")}>
        {stages.map((s, i) => (
          <button key={s.id} type="button" role="tab" aria-selected={stage === s.id}
            onClick={() => setStage(s.id)}
            className={`flex flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-[11px] font-bold leading-tight ${stage === s.id ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/25 font-display text-[11px]">{i + 1}</span>
            {t(lang, s.nameKey)}
          </button>
        ))}
      </div>
      <p className="mt-3 rounded-2xl bg-surface2 px-4 py-3 text-sm leading-relaxed">
        {t(lang, stages.find((s) => s.id === stage)!.descKey)}
      </p>
      <p className="mt-2 flex items-center justify-center gap-1.5 text-xs font-bold text-dim">
        <CloudRain className="h-4 w-4" /> {t(lang, "labWaterEvap")} ← {t(lang, "labWaterCond")} ← {t(lang, "labWaterRain")} ← {t(lang, "labWaterCollect")}
      </p>
    </section>
  );
}

// ---------------- solar system (complete, with full planet data) ----------------

// Real reference data (NASA planetary fact sheets, rounded for school
// use): diameter in km, mean distance from the sun in millions of km,
// orbital period, rotation period, confirmed moon counts, mean
// temperature in °C and surface gravity relative to Earth.
interface PlanetDef {
  nameKey: DictKey; factKey: DictKey;
  orbit: number; size: number; color: string; periodSec: number;
  diameterKm: number; distanceMkm: number;
  yearValue: number; yearUnit: "d" | "y";
  dayValue: number; dayUnit: "h" | "d";
  moons: number; tempC: number; gravity: number;
  dwarf?: boolean;
}

const PLANETS: PlanetDef[] = [
  { nameKey: "labPlanetMercury", factKey: "labPlanetMercuryFact", orbit: 27, size: 3.2, color: "#b08968", periodSec: 5, diameterKm: 4879, distanceMkm: 57.9, yearValue: 88, yearUnit: "d", dayValue: 59, dayUnit: "d", moons: 0, tempC: 167, gravity: 0.38 },
  { nameKey: "labPlanetVenus", factKey: "labPlanetVenusFact", orbit: 40, size: 5.2, color: "#e0a83a", periodSec: 8, diameterKm: 12104, distanceMkm: 108.2, yearValue: 225, yearUnit: "d", dayValue: 243, dayUnit: "d", moons: 0, tempC: 464, gravity: 0.9 },
  { nameKey: "labPlanetEarth", factKey: "labPlanetEarthFact", orbit: 54, size: 5.6, color: "#2e7fc2", periodSec: 12, diameterKm: 12742, distanceMkm: 149.6, yearValue: 365.25, yearUnit: "d", dayValue: 24, dayUnit: "h", moons: 1, tempC: 15, gravity: 1 },
  { nameKey: "labPlanetMars", factKey: "labPlanetMarsFact", orbit: 68, size: 4.2, color: "#c93a3a", periodSec: 18, diameterKm: 6779, distanceMkm: 227.9, yearValue: 687, yearUnit: "d", dayValue: 24.6, dayUnit: "h", moons: 2, tempC: -63, gravity: 0.38 },
  { nameKey: "labPlanetJupiter", factKey: "labPlanetJupiterFact", orbit: 88, size: 10.5, color: "#d99a4e", periodSec: 32, diameterKm: 139820, distanceMkm: 778.6, yearValue: 11.9, yearUnit: "y", dayValue: 9.9, dayUnit: "h", moons: 95, tempC: -108, gravity: 2.5 },
  { nameKey: "labPlanetSaturn", factKey: "labPlanetSaturnFact", orbit: 108, size: 8.6, color: "#cbb26a", periodSec: 46, diameterKm: 116460, distanceMkm: 1434, yearValue: 29.4, yearUnit: "y", dayValue: 10.7, dayUnit: "h", moons: 146, tempC: -139, gravity: 1.07 },
  { nameKey: "labPlanetUranus", factKey: "labPlanetUranusFact", orbit: 126, size: 6.6, color: "#7fd1c8", periodSec: 66, diameterKm: 50724, distanceMkm: 2871, yearValue: 84, yearUnit: "y", dayValue: 17.2, dayUnit: "h", moons: 28, tempC: -197, gravity: 0.89 },
  { nameKey: "labPlanetNeptune", factKey: "labPlanetNeptuneFact", orbit: 141, size: 6.4, color: "#4a6fd4", periodSec: 88, diameterKm: 49244, distanceMkm: 4495, yearValue: 164.8, yearUnit: "y", dayValue: 16.1, dayUnit: "h", moons: 16, tempC: -201, gravity: 1.14 },
  { nameKey: "labPlanetPluto", factKey: "labPlanetPlutoFact", orbit: 152, size: 2.2, color: "#cbb9a6", periodSec: 110, diameterKm: 2377, distanceMkm: 5906, yearValue: 248, yearUnit: "y", dayValue: 153, dayUnit: "h", moons: 5, tempC: -229, gravity: 0.06, dwarf: true },
];

const fmtNum = (n: number) => n.toLocaleString("en-US");

function SolarExp({ lang }: { lang: Lang }) {
  const [now, setNow] = useState(() => performance.now());
  const [selected, setSelected] = useState<number>(2); // Earth first; -1 = the sun
  useEffect(() => {
    let raf = 0;
    const loop = () => { setNow(performance.now()); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const cx = 160;
  const cy = 158;
  const tSec = now / 1000;
  const sel = selected >= 0 ? PLANETS[selected]! : null;
  const unit = (v: number, u: "d" | "y" | "h") =>
    `${v} ${t(lang, u === "d" ? "labUnitDays" : u === "y" ? "labUnitYears" : "labUnitHours")}`;
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <p className="mb-3 text-sm leading-relaxed text-dim">{t(lang, "labSolarHint")}</p>
      <svg viewBox="0 0 320 316" className="w-full select-none" role="img" aria-label={t(lang, "labExpSolar")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}>
        {PLANETS.map((p) => (
          <circle key={p.nameKey} cx={cx} cy={cy} r={p.orbit} fill="none" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 4" />
        ))}
        {/* asteroid belt between Mars and Jupiter */}
        {Array.from({ length: 26 }, (_, i) => {
          const a = (i / 26) * Math.PI * 2 + (i % 5) * 0.13;
          const r = 77 + (i % 4);
          return <circle key={i} cx={cx + r * Math.cos(a)} cy={cy + r * Math.sin(a)} r="1.1" fill="var(--dim)" opacity="0.55" />;
        })}
        <g onClick={() => setSelected(-1)} style={{ cursor: "pointer" }}>
          <circle cx={cx} cy={cy} r="24" fill="transparent" />
          <circle cx={cx} cy={cy} r="15" fill="var(--gold)"
            stroke={selected === -1 ? "var(--ink)" : "none"} strokeWidth="2" />
        </g>
        {PLANETS.map((p, i) => {
          const ang = (tSec / p.periodSec) * Math.PI * 2 + i * 1.1;
          const x = cx + p.orbit * Math.cos(ang);
          const y = cy + p.orbit * Math.sin(ang);
          return (
            <g key={p.nameKey} onClick={() => setSelected(i)} style={{ cursor: "pointer" }}>
              <circle cx={x} cy={y} r={p.size + 9} fill="transparent" />
              {p.nameKey === "labPlanetSaturn" && (
                <ellipse cx={x} cy={y} rx={p.size + 7} ry={p.size * 0.45} fill="none" stroke={p.color} strokeWidth="2.5" />
              )}
              {p.nameKey === "labPlanetUranus" && (
                <ellipse cx={x} cy={y} rx={p.size * 0.45} ry={p.size + 6} fill="none" stroke={p.color} strokeWidth="1.8" opacity="0.8" />
              )}
              <circle cx={x} cy={y} r={p.size} fill={p.color}
                stroke={selected === i ? "var(--ink)" : "none"} strokeWidth="2" />
            </g>
          );
        })}
      </svg>
      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
        <button type="button" aria-pressed={selected === -1} onClick={() => setSelected(-1)}
          className="min-h-10 rounded-full border-2 px-3.5 text-sm font-bold"
          style={selected === -1
            ? { background: "var(--gold)", borderColor: "transparent", color: "#fff" }
            : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
          {t(lang, "labSun")}
        </button>
        {PLANETS.map((p, i) => (
          <button key={p.nameKey} type="button" aria-pressed={selected === i}
            onClick={() => setSelected(i)}
            className={`min-h-10 rounded-full border-2 px-3.5 text-sm font-bold ${selected === i ? "border-transparent text-white" : ""}`}
            style={selected === i
              ? { background: p.color }
              : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
            {t(lang, p.nameKey)}
          </button>
        ))}
      </div>

      {sel === null ? (
        <div className="mt-3">
          <p className="rounded-2xl bg-surface2 px-4 py-3 text-sm leading-relaxed">
            <b>{t(lang, "labSun")}:</b> {t(lang, "labSunFact")}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <StatChip label={t(lang, "labStatDiameter")} value={`${fmtNum(1392700)} ${t(lang, "labUnitKm")}`} />
            <StatChip label={t(lang, "labStatTemp")} value="5,500°C" />
            <StatChip label={t(lang, "labSunCore")} value="15,000,000°C" />
            <StatChip label={t(lang, "labSunMass")} value="99.86%" />
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <p className="rounded-2xl bg-surface2 px-4 py-3 text-sm leading-relaxed">
            <b>{t(lang, sel.nameKey)}</b>
            {sel.dwarf && <span className="mx-1 rounded-full bg-goldsoft px-2 py-0.5 text-[11px] font-black text-gold">{t(lang, "labDwarfTag")}</span>}
            : {t(lang, sel.factKey)}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <StatChip label={t(lang, "labStatDiameter")} value={`${fmtNum(sel.diameterKm)} ${t(lang, "labUnitKm")}`} />
            <StatChip label={t(lang, "labStatDistance")} value={`${fmtNum(sel.distanceMkm)} ${t(lang, "labUnitMillionKm")}`} />
            <StatChip label={t(lang, "labStatYear")} value={unit(sel.yearValue, sel.yearUnit)} />
            <StatChip label={t(lang, "labStatDay")} value={unit(sel.dayValue, sel.dayUnit)} />
            <StatChip label={t(lang, "labStatMoons")} value={`${sel.moons}`} />
            <StatChip label={t(lang, "labStatTemp")} value={`${sel.tempC}°C`} />
            <StatChip label={t(lang, "labStatGravity")} value={`${sel.gravity} ${t(lang, "labGravityVsEarth")}`} />
            <StatChip label={t(lang, "labStatVsEarth")} value={`${(sel.diameterKm / 12742).toFixed(sel.diameterKm >= 12742 ? 1 : 2)}×`} />
          </div>
        </div>
      )}
    </section>
  );
}

// ---------------- Ohm's law circuit ----------------

function OhmExp({ lang }: { lang: Lang }) {
  const [volts, setVolts] = useState(6);
  const [ohms, setOhms] = useState(6);
  const amps = volts / ohms;
  const watts = volts * amps;
  const glow = clamp(watts / 24, 0, 1); // halo strength from bulb power
  return (
    <ExpShell lang={lang} hintKey="labOhmHint">
      <svg viewBox="0 0 320 190" className="w-full select-none" role="img" aria-label={t(lang, "labExpOhm")}>
        {/* wire loop */}
        <rect x="45" y="35" width="230" height="120" rx="10" fill="none" stroke="var(--dim)" strokeWidth="3" />
        {/* battery on the left side */}
        <rect x="30" y="78" width="30" height="34" rx="4" fill="var(--surface)" stroke="var(--dim)" strokeWidth="2" />
        <line x1="45" y1="70" x2="45" y2="78" stroke="var(--dim)" strokeWidth="4" />
        <text x="45" y="97" textAnchor="middle" fontSize="13" fontWeight="900" fill="var(--gold)">+</text>
        <text x="45" y="110" textAnchor="middle" fontSize="13" fontWeight="900" fill="var(--dim)">−</text>
        {/* resistor zigzag on the bottom side */}
        <path d="M110 155 l10 -12 l12 24 l12 -24 l12 24 l12 -24 l12 24 l10 -12" fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round" />
        {/* bulb on the top side, halo grows with power */}
        <circle cx="160" cy="35" r={16 + glow * 22} fill="var(--gold)" opacity={0.12 + glow * 0.3} />
        <circle cx="160" cy="35" r="15" fill="var(--gold)" opacity={0.25 + glow * 0.75} stroke="var(--dim)" strokeWidth="2" />
        <path d="M154 42 l4 -8 l4 6 l4 -6 l4 8" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        <text x="255" y="30" fontSize="12" fontWeight="800" fill="var(--dim)">Ω {ohms}</text>
        <text x="70" y="130" fontSize="12" fontWeight="800" fill="var(--dim)">{volts} V</text>
      </svg>
      <LabSlider id="lab-ohm-v" label={t(lang, "labOhmVoltage")} min={1.5} max={12} step={0.5} value={volts}
        display={`${volts}`} onChange={setVolts} />
      <LabSlider id="lab-ohm-r" label={t(lang, "labOhmResistance")} min={1} max={20} step={1} value={ohms}
        display={`${ohms}`} onChange={setOhms} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labOhmCurrent")} value={`${amps.toFixed(2)} ${t(lang, "labOhmAmp")}`} />
        <StatChip label={t(lang, "labOhmPower")} value={`${watts.toFixed(1)} ${t(lang, "labOhmWatt")}`} />
      </div>
      <p className="mt-2 text-center font-display text-base font-black" dir="ltr">I = V ÷ R = {volts} ÷ {ohms} = {amps.toFixed(2)} A</p>
    </ExpShell>
  );
}

// ---------------- lever & balance ----------------

function LeverExp({ lang }: { lang: Lang }) {
  const [mL, setML] = useState(4);
  const [dL, setDL] = useState(2);
  const [mR, setMR] = useState(2);
  const [dR, setDR] = useState(4);
  const tL = mL * dL;
  const tR = mR * dR;
  const tilt = clamp((tR - tL) * 1.1, -17, 17);
  const balanced = tL === tR;
  const beamY = 92;
  const weight = (side: -1 | 1, dist: number, mass: number, color: string) => {
    const x = 160 + side * dist * 30;
    const w = 22 + mass * 1.6;
    return (
      <g key={`${side}`}>
        <rect x={x - w / 2} y={beamY - 8 - mass * 3.4} width={w} height={mass * 3.4 + 4} rx="3" fill={color} stroke="#fff" strokeWidth="1.5" />
        <text x={x} y={beamY - 14} textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">{mass}</text>
      </g>
    );
  };
  return (
    <ExpShell lang={lang} hintKey="labLeverHint">
      <svg viewBox="0 0 320 190" className="w-full select-none" role="img" aria-label={t(lang, "labExpLever")}>
        <g transform={`rotate(${tilt} 160 ${beamY})`}>
          <rect x="22" y={beamY - 5} width="276" height="7" rx="3.5" fill="var(--gold)" />
          {weight(-1, dL, mL, "var(--accent)")}
          {weight(1, dR, mR, "#7c5cd6")}
          {[1, 2, 3, 4].map((d) => (
            <g key={d} stroke="var(--dim)" strokeWidth="1.5">
              <line x1={160 - d * 30} y1={beamY + 2} x2={160 - d * 30} y2={beamY + 9} />
              <line x1={160 + d * 30} y1={beamY + 2} x2={160 + d * 30} y2={beamY + 9} />
            </g>
          ))}
        </g>
        <polygon points="160,98 138,150 182,150" fill="var(--surface-2)" stroke="var(--dim)" strokeWidth="2" strokeLinejoin="round" />
        <line x1="20" y1="152" x2="300" y2="152" stroke="var(--border)" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <div className="grid grid-cols-2 gap-x-4">
        <div>
          <p className="mt-1 text-sm font-black text-accent">{t(lang, "labSideA")}</p>
          <LabSlider id="lab-lev-ml" label={t(lang, "labLeverMass")} min={1} max={10} step={1} value={mL} display={`${mL}`} onChange={setML} />
          <LabSlider id="lab-lev-dl" label={t(lang, "labLeverDist")} min={1} max={4} step={1} value={dL} display={`${dL}`} onChange={setDL} />
        </div>
        <div>
          <p className="mt-1 text-sm font-black" style={{ color: "#7c5cd6" }}>{t(lang, "labSideB")}</p>
          <LabSlider id="lab-lev-mr" label={t(lang, "labLeverMass")} min={1} max={10} step={1} value={mR} display={`${mR}`} onChange={setMR} />
          <LabSlider id="lab-lev-dr" label={t(lang, "labLeverDist")} min={1} max={4} step={1} value={dR} display={`${dR}`} onChange={setDR} />
        </div>
      </div>
      <p className="mt-3 text-center font-display text-base font-black">
        {t(lang, "labLeverTorque")}: {tL} ⇄ {tR}
        {balanced && <span className="mx-2 rounded-full bg-goodsoft px-3 py-1 text-sm text-good">{t(lang, "labLeverBalanced")}</span>}
      </p>
    </ExpShell>
  );
}

// ---------------- density: float or sink ----------------

const MATERIALS: { key: DictKey; density: number; color: string }[] = [
  { key: "labMatCork", density: 0.24, color: "#d9b380" },
  { key: "labMatWood", density: 0.6, color: "#a9743f" },
  { key: "labMatIce", density: 0.92, color: "#bfe3f2" },
  { key: "labMatBrick", density: 2.0, color: "#b5563c" },
  { key: "labMatIron", density: 7.8, color: "#8a94a6" },
  { key: "labMatGold", density: 19.3, color: "#e0a83a" },
];

function DensityExp({ lang }: { lang: Lang }) {
  const [mat, setMat] = useState(1); // wood
  const m = MATERIALS[mat]!;
  const floats = m.density < 1;
  const submergedPct = Math.round(Math.min(1, m.density) * 100);
  const waterTop = 92;
  const blockH = 52;
  // Floating: the submerged fraction of the block sits below the water
  // line. Sinking: it rests on the tank floor.
  const blockY = floats ? waterTop - blockH * (1 - m.density) : 196 - blockH;
  return (
    <ExpShell lang={lang} hintKey="labDensityHint">
      <svg viewBox="0 0 320 220" className="w-full select-none" role="img" aria-label={t(lang, "labExpDensity")}>
        <path d="M70 40 V196 Q70 206 80 206 H240 Q250 206 250 196 V40" fill="none" stroke="var(--dim)" strokeWidth="3" />
        <path d={`M73 ${waterTop} H247 V196 Q247 203 240 203 H80 Q73 203 73 196 Z`} fill="#2e7fc2" opacity="0.45" />
        <g style={{ transition: "transform 700ms ease" }} transform={`translate(0 ${blockY - 60})`}>
          <rect x="132" y="60" width="56" height={blockH} rx="5" fill={m.color} stroke="var(--dim)" strokeWidth="1.5" />
        </g>
        <line x1="60" y1={waterTop} x2="260" y2={waterTop} stroke="#2e7fc2" strokeWidth="2" strokeDasharray="5 4" />
      </svg>
      <div className="mt-2 flex flex-wrap justify-center gap-1.5" role="group" aria-label={t(lang, "labDensityMaterial")}>
        {MATERIALS.map((mm, i) => (
          <button key={mm.key} type="button" aria-pressed={mat === i} onClick={() => setMat(i)}
            className={`min-h-10 rounded-full border-2 px-3.5 text-sm font-bold ${mat === i ? "border-transparent text-white" : ""}`}
            style={mat === i ? { background: mm.color } : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
            {t(lang, mm.key)}
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <StatChip label={t(lang, "labDensityValue")} value={`${m.density} g/cm³`} />
        <StatChip label={t(lang, "labDensityResult")} value={floats ? t(lang, "labDensityFloats") : t(lang, "labDensitySinks")} />
        <StatChip label={t(lang, "labDensitySubmerged")} value={`${submergedPct}%`} />
      </div>
    </ExpShell>
  );
}

// ---------------- magnet & compass ----------------

function MagnetExp({ lang }: { lang: Lang }) {
  const [mag, setMag] = useState({ x: 258, y: 52 });
  const dragRef = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const center = { x: 150, y: 115 };
  const dx = mag.x - center.x;
  const dy = mag.y - center.y;
  const dist = Math.max(24, Math.hypot(dx, dy));
  const needleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const strength = clamp(Math.round(115 - dist * 0.55), 4, 100);
  const strengthKey: DictKey = strength >= 66 ? "labMagnetStrong" : strength >= 33 ? "labMagnetMedium" : "labMagnetWeak";

  const onMove = (e: ReactPointerEvent) => {
    if (!dragRef.current || !svgRef.current) return;
    const c = toSvgCoords(e, svgRef.current, 320, 230);
    // keep the magnet out of the compass body itself
    const vx = c.x - center.x;
    const vy = c.y - center.y;
    const d = Math.hypot(vx, vy);
    const minD = 62;
    const p = d < minD && d > 0.01 ? { x: center.x + (vx / d) * minD, y: center.y + (vy / d) * minD } : c;
    setMag({ x: clamp(p.x, 24, 296), y: clamp(p.y, 24, 206) });
  };

  return (
    <ExpShell lang={lang} hintKey="labMagnetHint">
      <svg ref={svgRef} viewBox="0 0 320 230" className="w-full touch-none select-none"
        role="img" aria-label={t(lang, "labExpMagnet")}
        onPointerMove={onMove}
        onPointerUp={() => { dragRef.current = false; }}
        onPointerLeave={() => { dragRef.current = false; }}>
        {/* compass */}
        <circle cx={center.x} cy={center.y} r="46" fill="var(--surface-2)" stroke="var(--dim)" strokeWidth="2.5" />
        <text x={center.x} y={center.y - 34} textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--dim)">N</text>
        <g transform={`rotate(${needleDeg} ${center.x} ${center.y})`}>
          <polygon points={`${center.x + 34},${center.y} ${center.x},${center.y - 6} ${center.x},${center.y + 6}`} fill="var(--bad)" />
          <polygon points={`${center.x - 34},${center.y} ${center.x},${center.y - 6} ${center.x},${center.y + 6}`} fill="var(--dim)" />
        </g>
        <circle cx={center.x} cy={center.y} r="5" fill="var(--ink)" />
        {/* draggable bar magnet, long axis aimed at the compass */}
        <g transform={`translate(${mag.x} ${mag.y}) rotate(${needleDeg})`}>
          <rect x="-30" y="-11" width="60" height="22" rx="4" fill="var(--surface)" stroke="var(--dim)" strokeWidth="1.5"
            onPointerDown={(e) => { dragRef.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); }}
            style={{ cursor: "grab", touchAction: "none" }} />
          <rect x="-30" y="-11" width="30" height="22" fill="#c93a3a" pointerEvents="none" />
          <rect x="0" y="-11" width="30" height="22" fill="#2e7fc2" pointerEvents="none" />
          <text x="-15" y="5" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff" pointerEvents="none">N</text>
          <text x="15" y="5" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff" pointerEvents="none">S</text>
        </g>
      </svg>
      <div className="mt-2">
        <div className="mb-1 flex items-center justify-between text-sm font-bold text-dim">
          <span>{t(lang, "labMagnetField")}</span>
          <span className="text-ink">{t(lang, strengthKey)} · {strength}%</span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-surface2">
          <div className="h-full rounded-full bg-accent" style={{ width: `${strength}%`, transition: "width 150ms" }} />
        </div>
      </div>
    </ExpShell>
  );
}

// ---------------- light reflection ----------------

function ReflectExp({ lang }: { lang: Lang }) {
  const [deg, setDeg] = useState(40); // angle from the normal, 10..75
  const dragRef = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const mx = 160;
  const my = 178; // mirror point
  const R = 128;
  const rad = (deg * Math.PI) / 180;
  const src = { x: mx - R * Math.sin(rad), y: my - R * Math.cos(rad) };
  const out = { x: mx + R * Math.sin(rad), y: my - R * Math.cos(rad) };

  const onMove = (e: ReactPointerEvent) => {
    if (!dragRef.current || !svgRef.current) return;
    const c = toSvgCoords(e, svgRef.current, 320, 220);
    const a = (Math.atan2(Math.abs(c.x - mx), Math.max(8, my - c.y)) * 180) / Math.PI;
    setDeg(Math.round(clamp(a, 10, 75)));
  };

  return (
    <ExpShell lang={lang} hintKey="labReflectHint">
      <svg ref={svgRef} viewBox="0 0 320 220" className="w-full touch-none select-none"
        role="img" aria-label={t(lang, "labExpReflect")}
        onPointerMove={onMove}
        onPointerUp={() => { dragRef.current = false; }}
        onPointerLeave={() => { dragRef.current = false; }}>
        {/* normal (dashed) */}
        <line x1={mx} y1="26" x2={mx} y2={my} stroke="var(--dim)" strokeWidth="1.5" strokeDasharray="5 5" />
        {/* rays */}
        <line x1={src.x} y1={src.y} x2={mx} y2={my} stroke="var(--gold)" strokeWidth="3.5" strokeLinecap="round" />
        <line x1={mx} y1={my} x2={out.x} y2={out.y} stroke="var(--gold)" strokeWidth="3.5" strokeLinecap="round" />
        {/* mirror */}
        <line x1="36" y1={my} x2="284" y2={my} stroke="var(--dim)" strokeWidth="5" strokeLinecap="round" />
        {Array.from({ length: 9 }, (_, i) => (
          <line key={i} x1={48 + i * 28} y1={my + 3} x2={40 + i * 28} y2={my + 13} stroke="var(--dim)" strokeWidth="2" />
        ))}
        {/* draggable light source */}
        <circle cx={src.x} cy={src.y} r="24" fill="transparent"
          onPointerDown={(e) => { dragRef.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); }}
          style={{ cursor: "grab", touchAction: "none" }} />
        <circle cx={src.x} cy={src.y} r="13" fill="var(--gold)" stroke="#fff" strokeWidth="2.5" pointerEvents="none" />
        <circle cx={out.x} cy={out.y} r="6" fill="var(--gold)" opacity="0.6" pointerEvents="none" />
        <text x={mx - 52} y="44" fontSize="13" fontWeight="900" fill="var(--gold)">{deg}°</text>
        <text x={mx + 40} y="44" fontSize="13" fontWeight="900" fill="var(--gold)">{deg}°</text>
      </svg>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labReflectIncidence")} value={`${deg}°`} />
        <StatChip label={t(lang, "labReflectAngle")} value={`${deg}°`} />
      </div>
    </ExpShell>
  );
}

// ---------------- plant growth ----------------

type PlantStage = "seed" | "sprout" | "young" | "flower" | "wilt" | "drown";

function PlantExp({ lang }: { lang: Lang }) {
  const [light, setLight] = useState(8);  // hours of sun, 0..14
  const [water, setWater] = useState(5);  // amount, 0..10
  let stage: PlantStage;
  if (water >= 9) stage = "drown";
  else if (water <= 1 || light <= 1) stage = "wilt";
  else {
    const lightScore = light >= 5 && light <= 11 ? 2 : light >= 3 ? 1 : 0;
    const waterScore = water >= 3 && water <= 7 ? 2 : 1;
    const total = lightScore + waterScore;
    stage = total >= 4 ? "flower" : total === 3 ? "young" : total === 2 ? "sprout" : "seed";
  }
  const stageKey: Record<PlantStage, DictKey> = {
    seed: "labPlantSeed", sprout: "labPlantSprout", young: "labPlantYoung",
    flower: "labPlantFlower", wilt: "labPlantWilt", drown: "labPlantDrown",
  };
  const stemH = { seed: 0, sprout: 26, young: 52, flower: 74, wilt: 44, drown: 40 }[stage];
  const bad = stage === "wilt" || stage === "drown";
  const stemColor = bad ? "#a08c5a" : "var(--good)";
  const bend = stage === "wilt" ? 16 : stage === "drown" ? 10 : 0;
  const groundY = 168;
  const tipX = 160 + bend;
  const tipY = groundY - stemH;
  return (
    <ExpShell lang={lang} hintKey="labPlantHint">
      <svg viewBox="0 0 320 210" className="w-full select-none" role="img" aria-label={t(lang, "labExpPlant")}>
        {/* sun, size follows the light slider */}
        <circle cx="52" cy="38" r={10 + light * 1.1} fill="var(--gold)" opacity={0.35 + light * 0.045} />
        <circle cx="52" cy="38" r={6 + light * 0.7} fill="var(--gold)" />
        {/* drowned: puddle over the soil */}
        {stage === "drown" && <ellipse cx="160" cy={groundY + 4} rx="86" ry="9" fill="#2e7fc2" opacity="0.55" />}
        {/* stem */}
        {stemH > 0 && (
          <path d={`M160 ${groundY} Q ${160 + bend / 2} ${groundY - stemH / 2} ${tipX} ${tipY}`}
            fill="none" stroke={stemColor} strokeWidth="4.5" strokeLinecap="round" />
        )}
        {/* leaves */}
        {stemH >= 26 && (
          <g fill={stemColor}>
            <ellipse cx={tipX - 13} cy={tipY + 16} rx="12" ry="5.5" transform={`rotate(-32 ${tipX - 13} ${tipY + 16})`} />
            <ellipse cx={tipX + 13} cy={tipY + 26} rx="12" ry="5.5" transform={`rotate(32 ${tipX + 13} ${tipY + 26})`} />
          </g>
        )}
        {stage === "seed" && <ellipse cx="160" cy={groundY - 3} rx="8" ry="5" fill="#a9743f" />}
        {stage === "flower" && (
          <g>
            {[0, 72, 144, 216, 288].map((a) => (
              <circle key={a} cx={tipX + 10 * Math.cos((a * Math.PI) / 180)} cy={tipY + 10 * Math.sin((a * Math.PI) / 180)} r="7" fill="#e77fb0" />
            ))}
            <circle cx={tipX} cy={tipY} r="6" fill="var(--gold)" />
          </g>
        )}
        {/* pot */}
        <path d="M118 168 H202 L194 202 H126 Z" fill="#b5563c" />
        <rect x="112" y="160" width="96" height="10" rx="3" fill="#9c4630" />
      </svg>
      <LabSlider id="lab-plant-light" label={t(lang, "labPlantLight")} min={0} max={14} step={1} value={light} display={`${light}`} onChange={setLight} />
      <LabSlider id="lab-plant-water" label={t(lang, "labPlantWater")} min={0} max={10} step={1} value={water} display={`${water} / 10`} onChange={setWater} />
      <p className="mt-3 text-center font-display text-base font-black">
        {t(lang, "labPlantStage")}:{" "}
        <span className={bad ? "text-bad" : "text-good"}>{t(lang, stageKey[stage])}</span>
      </p>
    </ExpShell>
  );
}

// ---------------- color mixing (RGB) ----------------

function ColorsExp({ lang }: { lang: Lang }) {
  const [r, setR] = useState(46);
  const [g, setG] = useState(127);
  const [b, setB] = useState(194);
  const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
  return (
    <ExpShell lang={lang} hintKey="labColorsHint">
      <div className="flex flex-col items-center">
        <div className="h-32 w-32 rounded-full border-4 border-line shadow-inner" style={{ background: `rgb(${r} ${g} ${b})` }} />
        <p className="mt-2 font-display text-lg font-black" dir="ltr">{hex}</p>
        <p className="text-sm font-bold text-dim" dir="ltr">RGB({r}, {g}, {b})</p>
      </div>
      <LabSlider id="lab-col-r" label={t(lang, "labColorRed")} min={0} max={255} step={1} value={r} display={`${r}`} onChange={setR} />
      <LabSlider id="lab-col-g" label={t(lang, "labColorGreen")} min={0} max={255} step={1} value={g} display={`${g}`} onChange={setG} />
      <LabSlider id="lab-col-b" label={t(lang, "labColorBlue")} min={0} max={255} step={1} value={b} display={`${b}`} onChange={setB} />
      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs font-bold text-dim">
        <span className="rounded-xl px-2 py-1.5 text-white" style={{ background: `rgb(${r} 0 0)` }}>R {r}</span>
        <span className="rounded-xl px-2 py-1.5 text-white" style={{ background: `rgb(0 ${g} 0)` }}>G {g}</span>
        <span className="rounded-xl px-2 py-1.5 text-white" style={{ background: `rgb(0 0 ${b})` }}>B {b}</span>
      </div>
    </ExpShell>
  );
}

// ---------------- spring & Hooke's law ----------------

function SpringExp({ lang }: { lang: Lang }) {
  const [mass, setMass] = useState(4); // kg, 0..10 step 0.5
  const K = 60; // N/m
  const force = mass * 9.8;
  const stretchCm = (force / K) * 100;
  const coils = 7;
  const topY = 24;
  // Drawn length is scaled so the FULL scene — spring + hanging weight —
  // stays inside the 235-tall viewBox even at the maximum mass (10 kg →
  // 163 cm of stretch): 36 + 163 × 0.72 ≈ 154, so the weight's bottom
  // edge lands at ≈ 24 + 154 + 8 + 40 = 226 < 235.
  const REST_LEN = 36;
  const springLen = REST_LEN + stretchCm * 0.72;
  const coilPts: string[] = [`160,${topY}`];
  for (let i = 0; i < coils; i++) {
    const y1 = topY + ((i + 0.5) / coils) * springLen;
    const y2 = topY + ((i + 1) / coils) * springLen;
    coilPts.push(`${i % 2 === 0 ? 178 : 142},${y1.toFixed(1)}`, `160,${y2.toFixed(1)}`);
  }
  const weightY = topY + springLen + 8;
  return (
    <ExpShell lang={lang} hintKey="labSpringHint">
      <svg viewBox="0 0 320 235" className="w-full select-none" role="img" aria-label={t(lang, "labExpSpring")}>
        <line x1="80" y1={topY} x2="240" y2={topY} stroke="var(--dim)" strokeWidth="6" strokeLinecap="round" />
        <polyline points={coilPts.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round" />
        <g style={{ transition: "transform 300ms ease" }}>
          <rect x="128" y={weightY} width="64" height="40" rx="6" fill="var(--gold)" stroke="#fff" strokeWidth="2" />
          <text x="160" y={weightY + 26} textAnchor="middle" fontSize="14" fontWeight="900" fill="#fff">{mass} kg</text>
        </g>
        {/* stretch measure */}
        <line x1="238" y1={topY + REST_LEN} x2="238" y2={topY + springLen} stroke="var(--bad)" strokeWidth="2" strokeDasharray="4 3" />
      </svg>
      <LabSlider id="lab-spring-m" label={t(lang, "labSpringMass")} min={0} max={10} step={0.5} value={mass} display={`${mass}`} onChange={setMass} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labSpringForce")} value={`${force.toFixed(0)} N`} />
        <StatChip label={t(lang, "labSpringStretch")} value={`${stretchCm.toFixed(0)} cm`} />
      </div>
      <p className="mt-2 text-center text-xs font-bold text-dim" dir="ltr">F = k · x &nbsp;·&nbsp; k = {K} N/m</p>
    </ExpShell>
  );
}

// ---------------- moon phases ----------------

const MOON_PHASE_KEYS: DictKey[] = [
  "labMoonNew", "labMoonWaxCrescent", "labMoonFirstQuarter", "labMoonWaxGibbous",
  "labMoonFull", "labMoonWanGibbous", "labMoonLastQuarter", "labMoonWanCrescent",
];

function moonPhasePath(p: number, R: number): string {
  const c = Math.cos(2 * Math.PI * p);
  const rx = Math.max(0.01, Math.abs(c) * R);
  const limbSweep = p < 0.5 ? 1 : 0;
  const termSweep = (p < 0.5) === (c > 0) ? 0 : 1;
  return `M 0 ${-R} A ${R} ${R} 0 0 ${limbSweep} 0 ${R} A ${rx.toFixed(2)} ${R} 0 0 ${termSweep} 0 ${-R} Z`;
}

function MoonExp({ lang }: { lang: Lang }) {
  const [angleDeg, setAngleDeg] = useState(180); // 180 = between Earth and sun (new moon)
  const dragRef = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const center = { x: 108, y: 112 };
  const orbitR = 74;
  const rad = (angleDeg * Math.PI) / 180;
  const moon = { x: center.x + orbitR * Math.cos(rad), y: center.y + orbitR * Math.sin(rad) };
  const p = (((180 - angleDeg) % 360) + 360) % 360 / 360; // 0 new → 0.5 full → 1 new
  const phaseIdx = Math.round(p * 8) % 8;

  // Dragging works anywhere on the scene, not just on the small moon
  // disc: a press starts the drag, the pointer is captured by the SVG
  // itself (so moves keep arriving even if the finger drifts off the
  // moon), and the moon follows the pointer's angle around the Earth.
  // The slider under the scene is a second, always-available control.
  const angleFromEvent = (e: ReactPointerEvent): number | null => {
    if (!svgRef.current) return null;
    const c = toSvgCoords(e, svgRef.current, 320, 224);
    const a = (Math.atan2(c.y - center.y, c.x - center.x) * 180) / Math.PI;
    return Math.round((a + 360) % 360);
  };
  const onDown = (e: ReactPointerEvent) => {
    dragRef.current = true;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const a = angleFromEvent(e);
    if (a !== null) setAngleDeg(a);
  };
  const onMove = (e: ReactPointerEvent) => {
    if (!dragRef.current) return;
    const a = angleFromEvent(e);
    if (a !== null) setAngleDeg(a);
  };
  const endDrag = () => { dragRef.current = false; };

  return (
    <ExpShell lang={lang} hintKey="labMoonHint">
      <svg ref={svgRef} viewBox="0 0 320 224" className="w-full touch-none select-none"
        role="img" aria-label={t(lang, "labExpMoon")}
        style={{ cursor: "grab", touchAction: "none" }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}>
        {/* sunlight coming from the left */}
        {[64, 112, 160].map((y) => (
          <g key={y} stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round">
            <line x1="2" y1={y} x2="20" y2={y} />
            <path d={`M16 ${y - 4} l7 ${4} l-7 4`} fill="none" />
          </g>
        ))}
        <circle cx={center.x} cy={center.y} r={orbitR} fill="none" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 4" />
        {/* earth */}
        <circle cx={center.x} cy={center.y} r="17" fill="#2e7fc2" />
        <path d={`M${center.x - 10} ${center.y - 8} q7 -6 13 0 q-3 6 -9 5 q-7 -1 -4 -3 Z`} fill="var(--good)" />
        <path d={`M${center.x - 4} ${center.y + 9} q8 -3 10 4 q-6 5 -12 1 q-3 -3 2 -5 Z`} fill="var(--good)" />
        {/* the moon on its orbit — sunlit half faces left */}
        <g pointerEvents="none">
          <circle cx={moon.x} cy={moon.y} r="13" fill="#5d7169" />
          <path d={`M ${moon.x} ${moon.y - 13} A 13 13 0 0 0 ${moon.x} ${moon.y + 13} Z`} fill="#e8e2d2" />
        </g>
        {/* phase as seen from Earth */}
        <g transform="translate(258 96)">
          <circle r="34" fill="#2b3440" />
          <path d={moonPhasePath(p, 34)} fill="#f2ead2" />
          <circle r="34" fill="none" stroke="var(--dim)" strokeWidth="1.5" />
        </g>
        <text x="258" y="152" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--dim)">
          {t(lang, "labMoonSeenFrom")}
        </text>
      </svg>
      <LabSlider id="lab-moon-pos" label={t(lang, "labMoonPosition")} min={0} max={100} step={1}
        value={Math.round(p * 100)} display={`${Math.round(p * 100)}%`}
        onChange={(v) => setAngleDeg(Math.round((180 - v * 3.6 + 360) % 360))} />
      <p className="mt-2 text-center font-display text-lg font-black">{t(lang, MOON_PHASE_KEYS[phaseIdx]!)}</p>
      <p className="text-center text-xs font-bold text-dim">{t(lang, "labMoonCycle")}</p>
    </ExpShell>
  );
}

// ---------------- ramp & friction ----------------

const SURFACES: { key: DictKey; mu: number }[] = [
  { key: "labSurfIce", mu: 0.08 },
  { key: "labSurfWood", mu: 0.3 },
  { key: "labSurfRubber", mu: 0.7 },
];

function RampExp({ lang }: { lang: Lang }) {
  const [angle, setAngle] = useState(20);
  const [surf, setSurf] = useState(1); // wood
  const mu = SURFACES[surf]!.mu;
  const slides = Math.tan((angle * Math.PI) / 180) > mu;
  const pivot = { x: 52, y: 196 };
  const len = 218;
  const rad = (angle * Math.PI) / 180;
  const top = { x: pivot.x + len * Math.cos(rad), y: pivot.y - len * Math.sin(rad) };
  const along = slides ? 62 : 168; // distance of the block from the pivot, along the slope
  const bx = pivot.x + along * Math.cos(rad);
  const by = pivot.y - along * Math.sin(rad);
  return (
    <ExpShell lang={lang} hintKey="labRampHint">
      <svg viewBox="0 0 320 220" className="w-full select-none" role="img" aria-label={t(lang, "labExpRamp")}>
        <line x1="20" y1="198" x2="300" y2="198" stroke="var(--border)" strokeWidth="4" strokeLinecap="round" />
        <polygon points={`${pivot.x},${pivot.y} ${top.x},${top.y} ${top.x},${pivot.y}`} fill="var(--surface-2)" stroke="var(--dim)" strokeWidth="2" strokeLinejoin="round" />
        <g transform={`translate(${bx} ${by}) rotate(${-angle})`} style={{ transition: "transform 700ms ease" }}>
          <rect x="-19" y="-34" width="38" height="34" rx="4" fill="var(--gold)" stroke="#fff" strokeWidth="2" />
        </g>
        <text x={pivot.x + 34} y={pivot.y - 8} fontSize="13" fontWeight="900" fill="var(--ink)">{angle}°</text>
      </svg>
      <LabSlider id="lab-ramp-a" label={t(lang, "labRampAngle")} min={5} max={45} step={1} value={angle} display={`${angle}°`} onChange={setAngle} />
      <div className="mt-3 flex flex-wrap justify-center gap-1.5" role="group" aria-label={t(lang, "labRampSurface")}>
        {SURFACES.map((s, i) => (
          <button key={s.key} type="button" aria-pressed={surf === i} onClick={() => setSurf(i)}
            className={`min-h-10 rounded-full px-3.5 text-sm font-bold ${surf === i ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
            {t(lang, s.key)}
          </button>
        ))}
      </div>
      <p className="mt-3 text-center font-display text-base font-black">
        {slides
          ? <span className="text-bad">{t(lang, "labRampSlides")}</span>
          : <span className="text-good">{t(lang, "labRampStays")}</span>}
      </p>
    </ExpShell>
  );
}

// ---------------- sound waves ----------------

function SoundExp({ lang }: { lang: Lang }) {
  const [freq, setFreq] = useState(440);
  const audioRef = useRef<AudioContext | null>(null);
  const cycles = Math.max(2, Math.round(freq / 55));
  const wavePts: string[] = [];
  for (let x = 0; x <= 300; x += 4) {
    const y = 70 + 34 * Math.sin((x / 300) * cycles * Math.PI * 2);
    wavePts.push(`${10 + x},${y.toFixed(1)}`);
  }
  const wavelength = 343 / freq;
  const pitchKey: DictKey = freq < 250 ? "labSoundLow" : freq <= 600 ? "labSoundMid" : "labSoundHigh";
  const play = () => {
    try {
      audioRef.current ??= new AudioContext();
      const ctx = audioRef.current;
      if (ctx.state === "suspended") void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.8);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.85);
    } catch { /* audio unavailable in this browser — the wave still teaches */ }
  };
  return (
    <ExpShell lang={lang} hintKey="labSoundHint">
      <svg viewBox="0 0 320 140" className="w-full select-none" role="img" aria-label={t(lang, "labExpSound")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}>
        <line x1="10" y1="70" x2="310" y2="70" stroke="var(--border)" strokeWidth="1.5" strokeDasharray="4 4" />
        <polyline points={wavePts.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <LabSlider id="lab-sound-f" label={t(lang, "labSoundFreq")} min={100} max={1000} step={10} value={freq} display={`${freq} Hz`} onChange={setFreq} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labSoundPitch")} value={t(lang, pitchKey)} />
        <StatChip label={t(lang, "labSoundWave")} value={`${wavelength.toFixed(2)} m`} />
      </div>
      <button type="button" onClick={play}
        className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-accent font-display text-base font-black text-white">
        <Activity className="h-5 w-5" /> {t(lang, "labSoundPlay")}
      </button>
    </ExpShell>
  );
}

// ================= university experiments — for knowledge =================

// ---------------- function plotter ----------------

type FnId = "sin" | "cos" | "parabola" | "cubic";
const FN_FORMULAS: Record<FnId, string> = {
  sin: "y = a · sin(bx)",
  cos: "y = a · cos(bx)",
  parabola: "y = a · x² ÷ 5 + b",
  cubic: "y = a · x³ ÷ 20 + b",
};
const FN_EVAL: Record<FnId, (x: number, a: number, b: number) => number> = {
  sin: (x, a, b) => a * Math.sin(b * x),
  cos: (x, a, b) => a * Math.cos(b * x),
  parabola: (x, a, b) => (a * x * x) / 5 + b,
  cubic: (x, a, b) => (a * x * x * x) / 20 + b,
};

function GraphExp({ lang }: { lang: Lang }) {
  const [fn, setFn] = useState<FnId>("sin");
  const [a, setA] = useState(3);
  const [b, setB] = useState(1);
  const ox = 160;
  const oy = 125;
  const S = 15; // px per unit
  const pts: string[] = [];
  for (let px = 8; px <= 312; px += 3) {
    const x = (px - ox) / S;
    const y = clamp(FN_EVAL[fn](x, a, b), -8.2, 8.2);
    pts.push(`${px},${(oy - y * S).toFixed(1)}`);
  }
  const fns: { id: FnId; label: string }[] = [
    { id: "sin", label: "sin" }, { id: "cos", label: "cos" },
    { id: "parabola", label: "x²" }, { id: "cubic", label: "x³" },
  ];
  return (
    <ExpShell lang={lang} hintKey="labGraphHint">
      <svg viewBox="0 0 320 250" className="w-full select-none" role="img" aria-label={t(lang, "labExpGraph")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}>
        {[-6, -4, -2, 2, 4, 6].map((u) => (
          <g key={u} stroke="var(--border)" strokeWidth="1">
            <line x1={ox + u * S} y1="8" x2={ox + u * S} y2="242" />
            <line x1="8" y1={oy + u * S} x2="312" y2={oy + u * S} />
          </g>
        ))}
        <line x1="8" y1={oy} x2="312" y2={oy} stroke="var(--dim)" strokeWidth="1.8" />
        <line x1={ox} y1="8" x2={ox} y2="242" stroke="var(--dim)" strokeWidth="1.8" />
        <polyline points={pts.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <div className="mt-3 flex flex-wrap justify-center gap-1.5" role="group" aria-label={t(lang, "labExpGraph")}>
        {fns.map((f) => (
          <button key={f.id} type="button" aria-pressed={fn === f.id} onClick={() => setFn(f.id)}
            className={`min-h-10 rounded-full px-4 font-display text-sm font-black ${fn === f.id ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`} dir="ltr">
            {f.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-center font-display text-lg font-black" dir="ltr">{FN_FORMULAS[fn]}</p>
      <LabSlider id="lab-graph-a" label={t(lang, "labGraphCoefA")} min={-5} max={5} step={0.5} value={a} display={`${a}`} onChange={setA} />
      <LabSlider id="lab-graph-b" label={t(lang, "labGraphCoefB")} min={-3} max={3} step={0.25} value={b} display={`${b}`} onChange={setB} />
    </ExpShell>
  );
}

// ---------------- projectile motion ----------------

function ProjectileExp({ lang }: { lang: Lang }) {
  const [angleDeg, setAngleDeg] = useState(45);
  const [speed, setSpeed] = useState(28);
  const [launchAt, setLaunchAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const g = 9.8;
  const rad = (angleDeg * Math.PI) / 180;
  const vx = speed * Math.cos(rad);
  const vy = speed * Math.sin(rad);
  const flightT = (2 * vy) / g;
  const range = vx * flightT;
  const maxH = (vy * vy) / (2 * g);
  const groundY = 205;
  const scale = 1.75; // px per meter

  useEffect(() => {
    if (launchAt === null) return;
    let raf = 0;
    const loop = () => { setNow(performance.now()); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [launchAt]);

  const elapsed = launchAt === null ? flightT : Math.min((now - launchAt) / 1000, flightT);
  const bx = 18 + vx * elapsed * scale;
  const by = groundY - Math.max(0, vy * elapsed - 0.5 * g * elapsed * elapsed) * scale;
  const trail: string[] = [];
  for (let tt = 0; tt <= elapsed; tt += flightT / 40) {
    trail.push(`${(18 + vx * tt * scale).toFixed(1)},${(groundY - Math.max(0, vy * tt - 0.5 * g * tt * tt) * scale).toFixed(1)}`);
  }
  const full: string[] = [];
  for (let tt = 0; tt <= flightT; tt += flightT / 40) {
    full.push(`${(18 + vx * tt * scale).toFixed(1)},${(groundY - Math.max(0, vy * tt - 0.5 * g * tt * tt) * scale).toFixed(1)}`);
  }

  return (
    <ExpShell lang={lang} hintKey="labProjectileHint">
      <svg viewBox="0 0 320 224" className="w-full select-none" role="img" aria-label={t(lang, "labExpProjectile")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}>
        <polyline points={full.join(" ")} fill="none" stroke="var(--dim)" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.6" />
        {trail.length > 1 && <polyline points={trail.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="2.5" />}
        <line x1="6" y1={groundY} x2="314" y2={groundY} stroke="var(--dim)" strokeWidth="3" strokeLinecap="round" />
        <polygon points={`14,${groundY} 30,${groundY} 22,${groundY - 12}`} fill="var(--gold)" />
        <circle cx={bx} cy={by} r="7" fill="var(--bad)" stroke="#fff" strokeWidth="2" />
      </svg>
      <LabSlider id="lab-proj-a" label={t(lang, "labProjectileAngle")} min={15} max={80} step={1} value={angleDeg} display={`${angleDeg}°`} onChange={(v) => { setAngleDeg(v); setLaunchAt(null); }} />
      <LabSlider id="lab-proj-v" label={t(lang, "labProjectileSpeed")} min={10} max={40} step={1} value={speed} display={`${speed}`} onChange={(v) => { setSpeed(v); setLaunchAt(null); }} />
      <button type="button" onClick={() => setLaunchAt(performance.now())}
        className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-accent font-display text-base font-black text-white">
        <Rocket className="h-5 w-5" /> {t(lang, "labProjectileLaunch")}
      </button>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <StatChip label={t(lang, "labProjectileRange")} value={`${range.toFixed(0)} m`} />
        <StatChip label={t(lang, "labProjectileHeight")} value={`${maxH.toFixed(0)} m`} />
        <StatChip label={t(lang, "labProjectileTime")} value={`${flightT.toFixed(1)} s`} />
      </div>
    </ExpShell>
  );
}

// ---------------- vector addition ----------------

function VectorsExp({ lang }: { lang: Lang }) {
  const [tips, setTips] = useState([{ x: 238, y: 66 }, { x: 84, y: 84 }]); // A, B in svg coords
  const dragRef = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const O = { x: 150, y: 140 };
  const [A, B] = tips as [{ x: number; y: number }, { x: number; y: number }];
  const R = { x: A.x + B.x - O.x, y: A.y + B.y - O.y };
  // math components (y up, 15px = 1 unit)
  const ax = (A.x - O.x) / 15;
  const ay = -(A.y - O.y) / 15;
  const bxv = (B.x - O.x) / 15;
  const byv = -(B.y - O.y) / 15;
  const rx = ax + bxv;
  const ry = ay + byv;
  const mag = Math.hypot(rx, ry);
  const dirDeg = Math.round((Math.atan2(ry, rx) * 180) / Math.PI);

  const arrow = (from: { x: number; y: number }, to: { x: number; y: number }, color: string, dashed = false) => {
    const ang = Math.atan2(to.y - from.y, to.x - from.x);
    const hx = to.x - 11 * Math.cos(ang);
    const hy = to.y - 11 * Math.sin(ang);
    const px = 5.5 * Math.cos(ang + Math.PI / 2);
    const py = 5.5 * Math.sin(ang + Math.PI / 2);
    return (
      <g stroke={color} fill={color}>
        <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} strokeWidth="3" strokeDasharray={dashed ? "6 4" : undefined} strokeLinecap="round" />
        <polygon points={`${to.x},${to.y} ${hx + px},${hy + py} ${hx - px},${hy - py}`} stroke="none" />
      </g>
    );
  };

  const onMove = (e: ReactPointerEvent) => {
    const i = dragRef.current;
    if (i === null || !svgRef.current) return;
    const c = toSvgCoords(e, svgRef.current, 320, 240);
    setTips((prev) => prev.map((p, j) => (j === i ? { x: clamp(c.x, 16, 304), y: clamp(c.y, 16, 224) } : p)));
  };

  return (
    <ExpShell lang={lang} hintKey="labVectorsHint">
      <svg ref={svgRef} viewBox="0 0 320 240" className="w-full touch-none select-none"
        role="img" aria-label={t(lang, "labExpVectors")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}
        onPointerMove={onMove}
        onPointerUp={() => { dragRef.current = null; }}
        onPointerLeave={() => { dragRef.current = null; }}>
        {[-8, -6, -4, -2, 2, 4, 6, 8].map((u) => (
          <g key={u} stroke="var(--border)" strokeWidth="1">
            <line x1={O.x + u * 15} y1="8" x2={O.x + u * 15} y2="232" />
            <line x1="8" y1={O.y + u * 15} x2="312" y2={O.y + u * 15} />
          </g>
        ))}
        <line x1="8" y1={O.y} x2="312" y2={O.y} stroke="var(--dim)" strokeWidth="1.5" />
        <line x1={O.x} y1="8" x2={O.x} y2="232" stroke="var(--dim)" strokeWidth="1.5" />
        {/* parallelogram guides */}
        <line x1={A.x} y1={A.y} x2={R.x} y2={R.y} stroke="var(--dim)" strokeWidth="1.5" strokeDasharray="3 4" />
        <line x1={B.x} y1={B.y} x2={R.x} y2={R.y} stroke="var(--dim)" strokeWidth="1.5" strokeDasharray="3 4" />
        {arrow(O, B, "#7c5cd6")}
        {arrow(O, A, "var(--accent)")}
        {arrow(O, R, "var(--bad)", true)}
        {tips.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="17" fill="transparent"
            onPointerDown={(e) => { dragRef.current = i; (e.target as Element).setPointerCapture?.(e.pointerId); }}
            style={{ cursor: "grab", touchAction: "none" }} />
        ))}
        <circle cx={A.x} cy={A.y} r="6" fill="var(--accent)" stroke="#fff" strokeWidth="2" pointerEvents="none" />
        <circle cx={B.x} cy={B.y} r="6" fill="#7c5cd6" stroke="#fff" strokeWidth="2" pointerEvents="none" />
      </svg>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <StatChip label="A" value={`(${ax.toFixed(1)}, ${ay.toFixed(1)})`} />
        <StatChip label="B" value={`(${bxv.toFixed(1)}, ${byv.toFixed(1)})`} />
        <StatChip label={t(lang, "labVectorsResult")} value={`(${rx.toFixed(1)}, ${ry.toFixed(1)})`} />
        <StatChip label={t(lang, "labVectorsMag")} value={mag.toFixed(1)} />
        <StatChip label={t(lang, "labVectorsAngle")} value={`${dirDeg}°`} />
      </div>
    </ExpShell>
  );
}

// ---------------- the derivative: tangent slope ----------------

function DerivExp({ lang }: { lang: Lang }) {
  const [x0, setX0] = useState(2);
  const ox = 160;
  const oy = 168;
  const S = 15;
  const f = (x: number) => (x * x) / 6;
  const slope = x0 / 3; // f'(x) = x/3
  const y0 = f(x0);
  const pts: string[] = [];
  for (let px = 8; px <= 312; px += 3) {
    const x = (px - ox) / S;
    pts.push(`${px},${(oy - f(x) * S).toFixed(1)}`);
  }
  const tan = (dx: number) => ({
    x: ox + (x0 + dx) * S,
    y: oy - (y0 + slope * dx) * S,
  });
  const t1 = tan(-2.4);
  const t2 = tan(2.4);
  const P = { x: ox + x0 * S, y: oy - y0 * S };
  return (
    <ExpShell lang={lang} hintKey="labDerivHint">
      <svg viewBox="0 0 320 250" className="w-full select-none" role="img" aria-label={t(lang, "labExpDeriv")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}>
        {[-6, -4, -2, 2, 4, 6].map((u) => (
          <g key={u} stroke="var(--border)" strokeWidth="1">
            <line x1={ox + u * S} y1="8" x2={ox + u * S} y2="242" />
            <line x1="8" y1={oy + u * S} x2="312" y2={oy + u * S} />
          </g>
        ))}
        <line x1="8" y1={oy} x2="312" y2={oy} stroke="var(--dim)" strokeWidth="1.8" />
        <line x1={ox} y1="8" x2={ox} y2="242" stroke="var(--dim)" strokeWidth="1.8" />
        <polyline points={pts.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
        <line x1={t1.x} y1={t1.y} x2={t2.x} y2={t2.y} stroke="var(--bad)" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx={P.x} cy={P.y} r="7" fill="var(--bad)" stroke="#fff" strokeWidth="2" />
        <text x="18" y="30" fontSize="14" fontWeight="900" fill="var(--ink)">f(x) = x² / 6</text>
      </svg>
      <LabSlider id="lab-deriv-x" label={t(lang, "labDerivPoint")} min={-6} max={6} step={0.5} value={x0} display={`${x0}`} onChange={setX0} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labDerivValue")} value={y0.toFixed(2)} />
        <StatChip label={t(lang, "labDerivSlope")} value={slope.toFixed(2)} />
      </div>
    </ExpShell>
  );
}

// ---------------- exponential growth & decay ----------------

function ExpoExp({ lang }: { lang: Lang }) {
  const [start, setStart] = useState(10);
  const [rate, setRate] = useState(20); // % per step, -30..+40
  const STEPS = 20;
  const factor = 1 + rate / 100;
  const valueAt = (k: number) => start * Math.pow(factor, k);
  const finalVal = valueAt(STEPS);
  const maxV = Math.max(start, finalVal) * 1.08;
  const plotW = 284;
  const plotH = 148;
  const baseY = 178;
  const pts: string[] = [];
  for (let k = 0; k <= STEPS; k++) {
    const x = 24 + (k / STEPS) * plotW;
    const y = baseY - (valueAt(k) / maxV) * plotH;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  const fmt = (v: number) => (v >= 10000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(v < 10 ? 2 : 0));
  return (
    <ExpShell lang={lang} hintKey="labExpHint">
      <svg viewBox="0 0 320 200" className="w-full select-none" role="img" aria-label={t(lang, "labExpExp")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}>
        <line x1="24" y1={baseY} x2="308" y2={baseY} stroke="var(--dim)" strokeWidth="1.8" />
        <line x1="24" y1="16" x2="24" y2={baseY} stroke="var(--dim)" strokeWidth="1.8" />
        {[5, 10, 15, 20].map((k) => (
          <g key={k}>
            <line x1={24 + (k / STEPS) * plotW} y1={baseY} x2={24 + (k / STEPS) * plotW} y2={baseY + 5} stroke="var(--dim)" strokeWidth="1.5" />
            <text x={24 + (k / STEPS) * plotW} y={baseY + 18} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--dim)">{k}</text>
          </g>
        ))}
        <polyline points={pts.join(" ")} fill="none" stroke={rate >= 0 ? "var(--good)" : "var(--bad)"} strokeWidth="3" strokeLinecap="round" />
        <circle cx={24 + plotW} cy={baseY - (finalVal / maxV) * plotH} r="5.5" fill={rate >= 0 ? "var(--good)" : "var(--bad)"} stroke="#fff" strokeWidth="2" />
      </svg>
      <LabSlider id="lab-expo-n" label={t(lang, "labExpStart")} min={1} max={100} step={1} value={start} display={`${start}`} onChange={setStart} />
      <LabSlider id="lab-expo-r" label={t(lang, "labExpRate")} min={-30} max={40} step={1} value={rate} display={`${rate > 0 ? "+" : ""}${rate}%`} onChange={setRate} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labExpKind")} value={rate > 0 ? t(lang, "labExpGrowth") : rate < 0 ? t(lang, "labExpDecay") : "—"} />
        <StatChip label={t(lang, "labExpFinal")} value={fmt(finalVal)} />
      </div>
    </ExpShell>
  );
}

// ---------------- seasons: the tilted axis ----------------

function SeasonsExp({ lang }: { lang: Lang }) {
  const [month, setMonth] = useState(6); // 1..12
  // Axial tilt toward the sun: +23.5° at the June solstice, −23.5° in
  // December, ~0 at the equinoxes. The sun is drawn on the left, so a
  // positive tilt leans the north pole toward the light.
  const tilt = 23.5 * Math.cos((2 * Math.PI * (month - 6)) / 12);
  const gamma = (-tilt * Math.PI) / 180; // axis lean in the drawing
  const seasonKey: DictKey =
    month === 12 || month <= 2 ? "labSeasonWinter"
    : month <= 5 ? "labSeasonSpring"
    : month <= 8 ? "labSeasonSummer"
    : "labSeasonAutumn";
  const dayKey: DictKey = tilt > 8 ? "labSeasonDayLong" : tilt < -8 ? "labSeasonDayShort" : "labSeasonDayEqual";
  const C = { x: 208, y: 112 };
  const R = 46;
  const ax = { x: Math.sin(gamma), y: -Math.cos(gamma) }; // north-pole direction
  const top = { x: C.x + ax.x * (R + 14), y: C.y + ax.y * (R + 14) };
  const bot = { x: C.x - ax.x * (R + 14), y: C.y - ax.y * (R + 14) };
  // night half: the half-disc on the anti-sun side, bounded by the
  // diameter perpendicular to the sunlight (sunlight comes from the left)
  const nightPath = `M ${C.x} ${C.y - R} A ${R} ${R} 0 0 1 ${C.x} ${C.y + R} Z`;
  return (
    <ExpShell lang={lang} hintKey="labSeasonsHint">
      <svg viewBox="0 0 320 224" className="w-full select-none" role="img" aria-label={t(lang, "labExpSeasons")}>
        {/* sun + rays on the left */}
        <circle cx="42" cy="112" r="24" fill="var(--gold)" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
          const r1 = (a * Math.PI) / 180;
          return <line key={a} x1={42 + 29 * Math.cos(r1)} y1={112 + 29 * Math.sin(r1)} x2={42 + 36 * Math.cos(r1)} y2={112 + 36 * Math.sin(r1)} stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" />;
        })}
        {[84, 112, 140].map((y) => (
          <g key={y} stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round" opacity="0.7">
            <line x1="86" y1={y} x2="128" y2={y} />
            <path d={`M122 ${y - 4} l7 ${4} l-7 4`} fill="none" />
          </g>
        ))}
        {/* earth with its tilted axis */}
        <line x1={bot.x} y1={bot.y} x2={top.x} y2={top.y} stroke="var(--bad)" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx={C.x} cy={C.y} r={R} fill="#2e7fc2" />
        <path d={nightPath} fill="#10151c" opacity="0.45" />
        <path d={`M${C.x - 26} ${C.y - 18} q10 -8 19 -1 q-4 8 -13 6 q-9 -2 -6 -5 Z`} fill="var(--good)" />
        <path d={`M${C.x - 6} ${C.y + 22} q11 -4 14 6 q-8 7 -17 1 q-4 -4 3 -7 Z`} fill="var(--good)" />
        <circle cx={C.x} cy={C.y} r={R} fill="none" stroke="var(--dim)" strokeWidth="1.5" />
        <circle cx={top.x} cy={top.y} r="4" fill="var(--bad)" />
        <text x={top.x + 8} y={top.y + 4} fontSize="12" fontWeight="900" fill="var(--bad)">N</text>
      </svg>
      <LabSlider id="lab-seasons-m" label={t(lang, "labSeasonsMonth")} min={1} max={12} step={1} value={month} display={`${month}`} onChange={setMonth} />
      <div className="mt-3 grid grid-cols-3 gap-2">
        <StatChip label={t(lang, "labSeasonsNorth")} value={t(lang, seasonKey)} />
        <StatChip label={t(lang, "labSeasonsTilt")} value={`${tilt.toFixed(0)}°`} />
        <StatChip label={t(lang, "labSeasonsDay")} value={t(lang, dayKey)} />
      </div>
    </ExpShell>
  );
}

// ---------------- day & night: the rotating Earth ----------------

function DayNightExp({ lang }: { lang: Lang }) {
  const [hour, setHour] = useState(10); // 0..24 step 0.5
  const isDay = hour >= 6 && hour <= 18;
  const dp = isDay ? (hour - 6) / 12 : ((hour + 24 - 18) % 24) / 12; // progress across the sky
  const ang = Math.PI * (1 - dp);
  const body = { x: 160 + 112 * Math.cos(ang), y: 178 - 112 * Math.sin(ang) };
  const periodKey: DictKey =
    hour >= 5 && hour < 7 ? "labDayDawn"
    : hour >= 7 && hour < 12 ? "labDayMorning"
    : hour >= 12 && hour < 15 ? "labDayNoon"
    : hour >= 15 && hour < 18 ? "labDayAfternoon"
    : hour >= 18 && hour < 20 ? "labDayEvening"
    : "labDayNight";
  const hh = Math.floor(hour);
  const mm = hour % 1 === 0.5 ? "30" : "00";
  return (
    <ExpShell lang={lang} hintKey="labDayNightHint">
      <svg viewBox="0 0 320 216" className="w-full select-none" role="img" aria-label={t(lang, "labExpDayNight")}>
        <rect x="0" y="0" width="320" height="178" fill={isDay ? "#2e7fc2" : "#10151c"} opacity={isDay ? 0.18 : 0.85} />
        {!isDay && [[40, 30], [90, 52], [150, 24], [215, 44], [275, 28], [120, 70], [250, 74]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="1.8" fill="#e8e2d2" />
        ))}
        <path d="M48 178 A 112 112 0 0 1 272 178" fill="none" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 4" />
        {isDay ? (
          <>
            <circle cx={body.x} cy={body.y} r="17" fill="var(--gold)" />
            {[0, 60, 120, 180, 240, 300].map((a) => {
              const r1 = (a * Math.PI) / 180;
              return <line key={a} x1={body.x + 21 * Math.cos(r1)} y1={body.y + 21 * Math.sin(r1)} x2={body.x + 27 * Math.cos(r1)} y2={body.y + 27 * Math.sin(r1)} stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" />;
            })}
          </>
        ) : (
          <>
            <circle cx={body.x} cy={body.y} r="14" fill="#e8e2d2" />
            <circle cx={body.x + 6} cy={body.y - 4} r="11" fill={isDay ? "#2e7fc2" : "#10151c"} opacity="0.9" />
          </>
        )}
        {/* ground + a house */}
        <rect x="0" y="178" width="320" height="38" fill="var(--good)" opacity="0.35" />
        <g>
          <rect x="228" y="146" width="44" height="32" fill="var(--surface-2)" stroke="var(--dim)" strokeWidth="1.5" />
          <path d="M222 146 L250 128 L278 146 Z" fill="var(--bad)" />
          <rect x="243" y="158" width="14" height="20" fill={isDay ? "#2e7fc2" : "var(--gold)"} />
        </g>
        <circle cx="60" cy="160" r="16" fill="var(--good)" />
        <rect x="57" y="160" width="6" height="18" fill="#8a6844" />
      </svg>
      <LabSlider id="lab-daynight-h" label={t(lang, "labDayHour")} min={0} max={24} step={0.5} value={hour}
        display={`${String(hh).padStart(2, "0")}:${mm}`} onChange={setHour} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labDayPeriod")} value={t(lang, periodKey)} />
        <StatChip label={t(lang, "labDayState")} value={isDay ? t(lang, "labDayDay") : t(lang, "labDayNightWord")} />
      </div>
    </ExpShell>
  );
}

// ---------------- states of matter ----------------

function StatesExp({ lang }: { lang: Lang }) {
  const [temp, setTemp] = useState(25); // °C, -30..150
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => { setTick(now); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const state: "solid" | "liquid" | "gas" = temp < 0 ? "solid" : temp < 100 ? "liquid" : "gas";
  const stateKey: DictKey = state === "solid" ? "labStatesSolid" : state === "liquid" ? "labStatesLiquid" : "labStatesGas";
  const energyKey: DictKey = state === "solid" ? "labStatesEnergyLow" : state === "liquid" ? "labStatesEnergyMed" : "labStatesEnergyHigh";
  const amp = state === "solid" ? 1.3 : state === "liquid" ? 4.5 : 14;
  const speed = state === "solid" ? 0.006 : state === "liquid" ? 0.0022 : 0.005;
  const dots = Array.from({ length: 30 }, (_, i) => {
    let bx: number, by: number;
    if (state === "solid") { bx = 84 + (i % 6) * 31; by = 72 + Math.floor(i / 6) * 25; }
    else if (state === "liquid") { bx = 76 + ((i * 47) % 164); by = 126 + ((i * 31) % 52); }
    else { bx = 76 + ((i * 47) % 164); by = 60 + ((i * 61) % 116); }
    return {
      x: bx + Math.sin(tick * speed + i * 1.7) * amp,
      y: by + Math.cos(tick * speed * 0.9 + i * 2.3) * amp * 0.7,
    };
  });
  const thermoH = ((temp + 30) / 180) * 130;
  return (
    <ExpShell lang={lang} hintKey="labStatesHint">
      <svg viewBox="0 0 320 216" className="w-full select-none" role="img" aria-label={t(lang, "labExpStates")}>
        <rect x="58" y="42" width="204" height="152" rx="10" fill="var(--surface-2)" stroke="var(--dim)" strokeWidth="2" />
        {state === "liquid" && <rect x="60" y="112" width="200" height="80" fill="#2e7fc2" opacity="0.18" />}
        {dots.map((d, i) => (
          <circle key={i} cx={d.x.toFixed(1)} cy={d.y.toFixed(1)} r="6.5"
            fill={state === "solid" ? "#7fd1c8" : state === "liquid" ? "#2e7fc2" : "var(--dim)"}
            opacity={state === "gas" ? 0.55 : 0.9} />
        ))}
        {/* thermometer */}
        <rect x="284" y="52" width="10" height="130" rx="5" fill="var(--surface)" stroke="var(--dim)" strokeWidth="1.5" />
        <rect x="286.5" y={182 - thermoH} width="5" height={thermoH} fill="var(--bad)" />
        <circle cx="289" cy="190" r="10" fill="var(--bad)" />
        <text x="289" y="36" textAnchor="middle" fontSize="13" fontWeight="900" fill="var(--ink)">{temp}°C</text>
      </svg>
      <LabSlider id="lab-states-t" label={t(lang, "labStatesTemp")} min={-30} max={150} step={5} value={temp} display={`${temp}°C`} onChange={setTemp} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labStatesState")} value={t(lang, stateKey)} />
        <StatChip label={t(lang, "labStatesEnergy")} value={t(lang, energyKey)} />
      </div>
    </ExpShell>
  );
}

// ---------------- acids, bases & the pH scale ----------------

const PH_EXAMPLES: { max: number; key: DictKey }[] = [
  { max: 0.9, key: "labPhExBattery" },
  { max: 2.9, key: "labPhExLemon" },
  { max: 4.9, key: "labPhExTomato" },
  { max: 6.9, key: "labPhExMilk" },
  { max: 7.1, key: "labPhExWater" },
  { max: 9.9, key: "labPhExSoda" },
  { max: 11.9, key: "labPhExAmmonia" },
  { max: 14, key: "labPhExBleach" },
];

function PhExp({ lang }: { lang: Lang }) {
  const [ph, setPh] = useState(7);
  const hue = Math.round((ph / 14) * 270); // red → green → blue → violet
  const kindKey: DictKey = ph < 6.5 ? "labPhAcid" : ph > 7.5 ? "labPhBase" : "labPhNeutral";
  const example = PH_EXAMPLES.find((e) => ph <= e.max) ?? PH_EXAMPLES[PH_EXAMPLES.length - 1]!;
  return (
    <ExpShell lang={lang} hintKey="labPhHint">
      <svg viewBox="0 0 320 190" className="w-full select-none" role="img" aria-label={t(lang, "labExpPh")}>
        {/* beaker */}
        <path d="M118 26 L136 26 L136 52 L106 148 Q104 160 118 160 L202 160 Q216 160 214 148 L184 52 L184 26 L202 26"
          fill="none" stroke="var(--dim)" strokeWidth="3" strokeLinejoin="round" />
        <path d="M128 84 L192 84 L206 146 Q207 152 200 152 L120 152 Q113 152 114 146 Z" fill={`hsl(${hue} 75% 55%)`} opacity="0.85" />
        <circle cx="146" cy="128" r="4" fill="#fff" opacity="0.5" />
        <circle cx="172" cy="140" r="3" fill="#fff" opacity="0.5" />
        <circle cx="164" cy="112" r="2.5" fill="#fff" opacity="0.5" />
        <text x="160" y="178" textAnchor="middle" fontSize="15" fontWeight="900" fill="var(--ink)">pH {ph}</text>
      </svg>
      {/* the pH scale with a marker */}
      <div className="relative mt-1 h-4 rounded-full" style={{ background: "linear-gradient(to right, hsl(0 80% 50%), hsl(60 85% 50%), hsl(120 70% 45%), hsl(200 80% 50%), hsl(270 70% 55%))" }}>
        <div className="absolute -top-1 h-6 w-1.5 rounded bg-white shadow ring-1 ring-black/30" style={{ left: `calc(${(ph / 14) * 100}% - 3px)` }} />
      </div>
      <div className="mt-0.5 flex justify-between text-[11px] font-bold text-dim" dir="ltr"><span>0</span><span>7</span><span>14</span></div>
      <LabSlider id="lab-ph-v" label={t(lang, "labPhValue")} min={0} max={14} step={0.5} value={ph} display={`${ph}`} onChange={setPh} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labPhKind")} value={t(lang, kindKey)} />
        <StatChip label={t(lang, "labPhExample")} value={t(lang, example.key)} />
      </div>
    </ExpShell>
  );
}

// ---------------- the electromagnet ----------------

function ElectromagnetExp({ lang }: { lang: Lang }) {
  const [coils, setCoils] = useState(25); // 5..50 turns
  const [current, setCurrent] = useState(2.5); // A, 0..5
  const strengthPct = Math.round(((coils * current) / (50 * 5)) * 100);
  const clips = Math.round((strengthPct / 100) * 12);
  const drawnCoils = Math.max(3, Math.round(coils / 4));
  return (
    <ExpShell lang={lang} hintKey="labEmHint">
      <svg viewBox="0 0 320 210" className="w-full select-none" role="img" aria-label={t(lang, "labExpElectromagnet")}>
        {/* battery + wires */}
        <rect x="22" y="30" width="34" height="20" rx="3" fill="var(--gold)" />
        <text x="39" y="45" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">+</text>
        <path d="M56 40 H96 M264 40 H300 V84" fill="none" stroke="var(--dim)" strokeWidth="2.5" />
        <path d="M22 40 H14 V84" fill="none" stroke="var(--dim)" strokeWidth="2.5" />
        {/* iron nail with coil windings */}
        <rect x="86" y="78" width="148" height="14" rx="7" fill="#8a94a0" />
        <path d="M234 71 L252 85 L234 99 Z" fill="#8a94a0" />
        {Array.from({ length: drawnCoils }, (_, i) => {
          const x = 96 + i * ((128 - 10) / Math.max(1, drawnCoils - 1 || 1));
          return <path key={i} d={`M${x} 70 q7 15 0 30`} fill="none" stroke="var(--bad)" strokeWidth="3.5" />;
        })}
        <path d="M96 84 H14 M264 84 H300" fill="none" stroke="var(--dim)" strokeWidth="2.5" />
        {/* paper clips: attracted ones stick under the nail, the rest lie on the table */}
        {Array.from({ length: 12 }, (_, i) => {
          const stuck = i < clips;
          const tx = stuck ? 102 + i * 11 : 108 + (i % 6) * 22;
          const ty = stuck ? 103 + (i % 3) * 4 : 166 + Math.floor(i / 6) * 13;
          return (
            <g key={i} transform={`translate(${tx} ${ty}) rotate(${stuck ? 90 : (i % 3) * 25})`} opacity={stuck ? 1 : 0.45}>
              <rect x="-2.5" y="-8" width="5" height="16" rx="2.5" fill="none" stroke="var(--accent)" strokeWidth="2" />
            </g>
          );
        })}
        <line x1="30" y1="182" x2="290" y2="182" stroke="var(--border)" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <LabSlider id="lab-em-coils" label={t(lang, "labEmCoils")} min={5} max={50} step={5} value={coils} display={`${coils}`} onChange={setCoils} />
      <LabSlider id="lab-em-cur" label={t(lang, "labEmCurrent")} min={0} max={5} step={0.5} value={current} display={`${current} A`} onChange={setCurrent} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labEmStrength")} value={`${strengthPct}%`} />
        <StatChip label={t(lang, "labEmClips")} value={`${clips} / 12`} />
      </div>
    </ExpShell>
  );
}

// ---------------- pulleys & mechanical advantage ----------------

function PulleyExp({ lang }: { lang: Lang }) {
  const [ropes, setRopes] = useState(2); // supporting segments 1..6
  const LOAD_N = 120; // a 12 kg load
  const effort = LOAD_N / ropes;
  const blockY = 148;
  return (
    <ExpShell lang={lang} hintKey="labPulleyHint">
      <svg viewBox="0 0 320 224" className="w-full select-none" role="img" aria-label={t(lang, "labExpPulley")}>
        <line x1="30" y1="30" x2="290" y2="30" stroke="var(--dim)" strokeWidth="7" strokeLinecap="round" />
        {/* fixed pulleys along the beam + rope segments down to the moving block */}
        {Array.from({ length: ropes }, (_, i) => {
          const x = 84 + i * ((ropes > 1 ? 150 / (ropes - 1) : 0)) + (ropes === 1 ? 75 : 0);
          return (
            <g key={i}>
              <circle cx={x} cy="42" r="11" fill="var(--surface-2)" stroke="var(--dim)" strokeWidth="2.5" />
              <line x1={x} y1="53" x2={x} y2={blockY} stroke="var(--gold)" strokeWidth="2.5" />
            </g>
          );
        })}
        {/* free rope end the student pulls */}
        <line x1="262" y1="30" x2="262" y2="96" stroke="var(--gold)" strokeWidth="2.5" />
        <path d="M254 96 l8 12 l8 -12 Z" fill="var(--bad)" />
        <text x="262" y="126" textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--bad)">{effort.toFixed(0)} N</text>
        {/* moving block + load */}
        <rect x="66" y={blockY} width="188" height="12" rx="5" fill="var(--surface-2)" stroke="var(--dim)" strokeWidth="2" />
        <line x1="160" y1={blockY + 12} x2="160" y2={blockY + 24} stroke="var(--dim)" strokeWidth="3" />
        <rect x="124" y={blockY + 24} width="72" height="34" rx="6" fill="var(--gold)" />
        <text x="160" y={blockY + 46} textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">12 kg</text>
      </svg>
      <LabSlider id="lab-pulley-r" label={t(lang, "labPulleyRopes")} min={1} max={6} step={1} value={ropes} display={`${ropes}`} onChange={setRopes} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labPulleyEffort")} value={`${effort.toFixed(0)} N`} />
        <StatChip label={t(lang, "labPulleyAdvantage")} value={`× ${ropes}`} />
      </div>
    </ExpShell>
  );
}

// ---------------- pressure: force over area ----------------

function PressureExp({ lang }: { lang: Lang }) {
  const [force, setForce] = useState(100); // N, 10..200
  const [area, setArea] = useState(20); // cm², 2..50
  const kpa = (force / area) * 10; // 1 N/cm² = 10 kPa
  const blockW = 26 + area * 2.4; // wider block = larger contact area
  const dent = clamp(kpa * 0.55, 2, 34); // how deep it sinks into the foam
  const blockTop = 58;
  const foamTop = 128;
  const blockBottom = foamTop - 26 + dent;
  return (
    <ExpShell lang={lang} hintKey="labPressureHint">
      <svg viewBox="0 0 320 210" className="w-full select-none" role="img" aria-label={t(lang, "labExpPressure")}>
        {/* downward force arrow */}
        <line x1="160" y1="14" x2="160" y2={blockTop - 4} stroke="var(--bad)" strokeWidth="4" strokeLinecap="round" />
        <path d={`M151 ${blockTop - 12} l9 12 l9 -12 Z`} fill="var(--bad)" />
        <text x="176" y="30" fontSize="13" fontWeight="900" fill="var(--bad)">{force} N</text>
        {/* the pressing block */}
        <rect x={160 - blockW / 2} y={blockBottom - 34} width={blockW} height="34" rx="5" fill="var(--gold)" />
        {/* foam with a dent under the block */}
        <path d={`M28 ${foamTop} H${160 - blockW / 2 - 8} Q160 ${foamTop + dent + 16} ${160 + blockW / 2 + 8} ${foamTop} H292 V186 H28 Z`}
          fill="var(--accent)" opacity="0.35" stroke="var(--accent)" strokeWidth="2" />
        {/* contact-area bracket */}
        <line x1={160 - blockW / 2} y1="200" x2={160 + blockW / 2} y2="200" stroke="var(--dim)" strokeWidth="2" />
        <text x="160" y="196" textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--dim)">{area} cm²</text>
      </svg>
      <LabSlider id="lab-pressure-f" label={t(lang, "labPressureForce")} min={10} max={200} step={10} value={force} display={`${force} N`} onChange={setForce} />
      <LabSlider id="lab-pressure-a" label={t(lang, "labPressureArea")} min={2} max={50} step={2} value={area} display={`${area} cm²`} onChange={setArea} />
      <div className="mt-3">
        <StatChip label={t(lang, "labPressureValue")} value={`${kpa.toFixed(0)} kPa`} />
      </div>
      <p className="mt-2 text-center text-xs font-bold text-dim" dir="ltr">P = F / A</p>
    </ExpShell>
  );
}

// ---------------- wave properties ----------------

function WavesExp({ lang }: { lang: Lang }) {
  const [ampPx, setAmpPx] = useState(22); // 6..38
  const [freq, setFreq] = useState(2); // Hz, 1..5
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => { setTick(now); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const midY = 105;
  const lambdaPx = 240 / freq; // one wavelength on screen
  const phase = (tick / 1000) * freq * 2 * Math.PI * 0.6;
  const pts: string[] = [];
  for (let x = 8; x <= 312; x += 3) {
    pts.push(`${x},${(midY + ampPx * Math.sin((2 * Math.PI * (x - 8)) / lambdaPx - phase)).toFixed(1)}`);
  }
  // first crest at/after x=8, so the λ bracket always sits on real crests
  const crestFrac = (((0.25 + phase / (2 * Math.PI)) % 1) + 1) % 1;
  const crest1 = 8 + crestFrac * lambdaPx;
  const lambdaCm = Math.round(120 / freq);
  return (
    <ExpShell lang={lang} hintKey="labWavesHint">
      <svg viewBox="0 0 320 210" className="w-full select-none" role="img" aria-label={t(lang, "labExpWaves")}>
        <line x1="8" y1={midY} x2="312" y2={midY} stroke="var(--border)" strokeWidth="1.5" strokeDasharray="4 4" />
        <polyline points={pts.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
        {/* wavelength bracket between two crests */}
        <line x1={crest1} y1={midY - ampPx - 16} x2={crest1 + lambdaPx} y2={midY - ampPx - 16} stroke="var(--bad)" strokeWidth="2" />
        <text x={crest1 + lambdaPx / 2} y={midY - ampPx - 22} textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--bad)">λ = {lambdaCm} cm</text>
        {/* amplitude bracket */}
        <line x1="302" y1={midY - ampPx} x2="302" y2={midY} stroke="var(--gold)" strokeWidth="2" />
      </svg>
      <LabSlider id="lab-waves-a" label={t(lang, "labWavesAmp")} min={6} max={38} step={2} value={ampPx} display={`${ampPx}`} onChange={setAmpPx} />
      <LabSlider id="lab-waves-f" label={t(lang, "labWavesFreq")} min={1} max={5} step={0.5} value={freq} display={`${freq} Hz`} onChange={setFreq} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labWavesLength")} value={`${lambdaCm} cm`} />
        <StatChip label={t(lang, "labWavesSpeed")} value={`${Math.round(lambdaCm * freq)} cm/s`} />
      </div>
    </ExpShell>
  );
}

// ---------------- refraction: light bending into water ----------------

function RefractionExp({ lang }: { lang: Lang }) {
  const [deg, setDeg] = useState(45); // incidence angle from the normal
  const dragRef = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const mx = 160;
  const my = 118; // water surface point
  const R = 104;
  const rad = (deg * Math.PI) / 180;
  const refrDeg = (Math.asin(Math.sin(rad) / 1.33) * 180) / Math.PI; // Snell's law, air → water
  const rRad = (refrDeg * Math.PI) / 180;
  const src = { x: mx - R * Math.sin(rad), y: my - R * Math.cos(rad) };
  const end = { x: mx + 78 * Math.sin(rRad), y: my + 78 * Math.cos(rRad) };
  const ghost = { x: mx + 78 * Math.sin(rad), y: my + 78 * Math.cos(rad) }; // where it would go unbent

  const onMove = (e: ReactPointerEvent) => {
    if (!dragRef.current || !svgRef.current) return;
    const c = toSvgCoords(e, svgRef.current, 320, 216);
    const a = (Math.atan2(Math.abs(c.x - mx), Math.max(8, my - c.y)) * 180) / Math.PI;
    setDeg(Math.round(clamp(a, 5, 80)));
  };

  return (
    <ExpShell lang={lang} hintKey="labRefractionHint">
      <svg ref={svgRef} viewBox="0 0 320 216" className="w-full touch-none select-none"
        role="img" aria-label={t(lang, "labExpRefraction")}
        onPointerMove={onMove}
        onPointerUp={() => { dragRef.current = false; }}
        onPointerLeave={() => { dragRef.current = false; }}>
        <rect x="0" y={my} width="320" height={216 - my} fill="#2e7fc2" opacity="0.22" />
        <line x1="20" y1={my} x2="300" y2={my} stroke="#2e7fc2" strokeWidth="2.5" />
        <line x1={mx} y1="14" x2={mx} y2="206" stroke="var(--dim)" strokeWidth="1.5" strokeDasharray="5 5" />
        {/* unbent continuation (faint) + the real bent ray */}
        <line x1={mx} y1={my} x2={ghost.x} y2={ghost.y} stroke="var(--gold)" strokeWidth="2" strokeDasharray="3 5" opacity="0.45" />
        <line x1={src.x} y1={src.y} x2={mx} y2={my} stroke="var(--gold)" strokeWidth="3.5" strokeLinecap="round" />
        <line x1={mx} y1={my} x2={end.x} y2={end.y} stroke="var(--gold)" strokeWidth="3.5" strokeLinecap="round" />
        {/* draggable light source */}
        <circle cx={src.x} cy={src.y} r="24" fill="transparent"
          onPointerDown={(e) => { dragRef.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); }}
          style={{ cursor: "grab", touchAction: "none" }} />
        <circle cx={src.x} cy={src.y} r="12" fill="var(--gold)" stroke="#fff" strokeWidth="2.5" pointerEvents="none" />
        <circle cx={end.x} cy={end.y} r="5" fill="var(--gold)" opacity="0.7" pointerEvents="none" />
      </svg>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labRefractionIncidence")} value={`${deg}°`} />
        <StatChip label={t(lang, "labRefractionAngle")} value={`${refrDeg.toFixed(0)}°`} />
      </div>
    </ExpShell>
  );
}

// ---------------- shadows & the sun's height ----------------

function ShadowExp({ lang }: { lang: Lang }) {
  const [elev, setElev] = useState(40); // sun elevation 10..80°
  const rad = (elev * Math.PI) / 180;
  const groundY = 186;
  const treeH = 96; // ≙ a 3 m tree
  const treeX = 96;
  const shadowPx = clamp(treeH / Math.tan(rad), 12, 196);
  const shadowM = 3 / Math.tan(rad);
  const sun = { x: 268 - 60 * Math.cos(rad), y: groundY - 150 * Math.sin(rad) - 8 };
  return (
    <ExpShell lang={lang} hintKey="labShadowHint">
      <svg viewBox="0 0 320 210" className="w-full select-none" role="img" aria-label={t(lang, "labExpShadow")}>
        <circle cx={sun.x} cy={sun.y} r="16" fill="var(--gold)" />
        {[0, 60, 120, 180, 240, 300].map((a) => {
          const r1 = (a * Math.PI) / 180;
          return <line key={a} x1={sun.x + 20 * Math.cos(r1)} y1={sun.y + 20 * Math.sin(r1)} x2={sun.x + 26 * Math.cos(r1)} y2={sun.y + 26 * Math.sin(r1)} stroke="var(--gold)" strokeWidth="3" strokeLinecap="round" />;
        })}
        {/* light ray grazing the treetop to the shadow's tip */}
        <line x1={sun.x} y1={sun.y} x2={treeX + shadowPx} y2={groundY} stroke="var(--gold)" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.7" />
        {/* the shadow */}
        <polygon points={`${treeX - 4},${groundY} ${treeX + shadowPx},${groundY} ${treeX + 4},${groundY - 7}`} fill="#10151c" opacity="0.4" />
        {/* tree */}
        <rect x={treeX - 4} y={groundY - 44} width="8" height="44" fill="#8a6844" />
        <circle cx={treeX} cy={groundY - treeH + 22} r="27" fill="var(--good)" />
        <circle cx={treeX - 20} cy={groundY - treeH + 38} r="18" fill="var(--good)" opacity="0.85" />
        <circle cx={treeX + 20} cy={groundY - treeH + 38} r="18" fill="var(--good)" opacity="0.85" />
        <line x1="16" y1={groundY} x2="304" y2={groundY} stroke="var(--dim)" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <LabSlider id="lab-shadow-e" label={t(lang, "labShadowSunAngle")} min={10} max={80} step={1} value={elev} display={`${elev}°`} onChange={setElev} />
      <div className="mt-3">
        <StatChip label={t(lang, "labShadowLength")} value={`${shadowM.toFixed(1)} m`} />
      </div>
    </ExpShell>
  );
}

// ---------------- gears & gear ratios ----------------

function gearPoints(cx: number, cy: number, r: number, teeth: number, rot: number): string {
  const pts: string[] = [];
  const steps = teeth * 2;
  for (let i = 0; i < steps; i++) {
    const a = rot + (i / steps) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r * 0.8;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(" ");
}

function GearsExp({ lang }: { lang: Lang }) {
  const [teethA, setTeethA] = useState(12);
  const [teethB, setTeethB] = useState(18);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => { setTick(now); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const rA = teethA * 3.1;
  const rB = teethB * 3.1;
  const cA = { x: 158 - (rA + rB) / 2, y: 108 };
  const cB = { x: cA.x + rA + rB, y: 108 };
  const rotA = tick / 900;
  const rotB = -rotA * (teethA / teethB) + Math.PI / teethB;
  const rpmB = 30 * (teethA / teethB);
  return (
    <ExpShell lang={lang} hintKey="labGearsHint">
      <svg viewBox="0 0 320 216" className="w-full select-none" role="img" aria-label={t(lang, "labExpGears")}>
        <polygon points={gearPoints(cA.x, cA.y, rA, teethA, rotA)} fill="var(--gold)" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
        <polygon points={gearPoints(cB.x, cB.y, rB, teethB, rotB)} fill="var(--accent)" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx={cA.x} cy={cA.y} r="7" fill="var(--surface)" />
        <circle cx={cB.x} cy={cB.y} r="7" fill="var(--surface)" />
        <text x={cA.x} y={cA.y + rA + 18} textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--ink)">A · {teethA}</text>
        <text x={cB.x} y={cB.y + rB + 18} textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--ink)">B · {teethB}</text>
      </svg>
      <LabSlider id="lab-gears-a" label={t(lang, "labGearsTeethA")} min={8} max={22} step={1} value={teethA} display={`${teethA}`} onChange={setTeethA} />
      <LabSlider id="lab-gears-b" label={t(lang, "labGearsTeethB")} min={8} max={22} step={1} value={teethB} display={`${teethB}`} onChange={setTeethB} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labGearsSpeedB")} value={`${rpmB.toFixed(0)} rpm`} />
        <StatChip label={t(lang, "labGearsRatio")} value={`${teethB} : ${teethA}`} />
      </div>
    </ExpShell>
  );
}

// ---------------- gases expand when heated (Charles's law) ----------------

function BalloonExp({ lang }: { lang: Lang }) {
  const [temp, setTemp] = useState(20); // °C, -20..120
  const kelvin = temp + 273;
  const volRatio = kelvin / 293; // V ∝ T at constant pressure, vs 20 °C
  const r = 30 * Math.cbrt(volRatio) * 1.35;
  const cy = 128 - (r - 40) * 0.4;
  return (
    <ExpShell lang={lang} hintKey="labBalloonHint">
      <svg viewBox="0 0 320 216" className="w-full select-none" role="img" aria-label={t(lang, "labExpBalloon")}>
        {/* heat source */}
        <g opacity={temp > 40 ? 1 : 0.3}>
          <path d="M138 196 q6 -14 0 -24 q10 8 8 20 q8 -10 4 -22 q12 12 8 26 q-2 10 -10 10 q-8 0 -10 -10 Z" fill="var(--bad)" />
          <rect x="128" y="200" width="44" height="7" rx="3" fill="var(--dim)" />
        </g>
        {/* balloon */}
        <circle cx="150" cy={cy} r={r} fill="var(--bad)" opacity="0.75" />
        <ellipse cx={150 - r * 0.35} cy={cy - r * 0.35} rx={r * 0.22} ry={r * 0.13} fill="#fff" opacity="0.45" transform={`rotate(-30 150 ${cy})`} />
        <path d={`M144 ${cy + r} l6 8 l6 -8 Z`} fill="var(--bad)" />
        <path d={`M150 ${cy + r + 8} q-8 14 0 26 q8 12 0 24`} fill="none" stroke="var(--dim)" strokeWidth="2" />
        {/* thermometer */}
        <rect x="272" y="46" width="10" height="118" rx="5" fill="var(--surface)" stroke="var(--dim)" strokeWidth="1.5" />
        <rect x="274.5" y={164 - ((temp + 20) / 140) * 112} width="5" height={((temp + 20) / 140) * 112} fill="var(--gold)" />
        <circle cx="277" cy="172" r="10" fill="var(--gold)" />
        <text x="277" y="30" textAnchor="middle" fontSize="13" fontWeight="900" fill="var(--ink)">{temp}°C</text>
        {/* gas particles inside the balloon */}
        {Array.from({ length: 7 }, (_, i) => {
          const a = (i / 7) * Math.PI * 2;
          return <circle key={i} cx={150 + r * 0.5 * Math.cos(a)} cy={cy + r * 0.5 * Math.sin(a)} r="3" fill="#fff" opacity="0.65" />;
        })}
      </svg>
      <LabSlider id="lab-balloon-t" label={t(lang, "labBalloonTemp")} min={-20} max={120} step={5} value={temp} display={`${temp}°C`} onChange={setTemp} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labBalloonVolume")} value={`${Math.round(volRatio * 100)}%`} />
        <StatChip label={t(lang, "labBalloonKelvin")} value={`${kelvin} K`} />
      </div>
    </ExpShell>
  );
}

// ---------------- series & parallel circuits ----------------

function Circuits2Exp({ lang }: { lang: Lang }) {
  const [mode, setMode] = useState<"series" | "parallel">("series");
  const [bulbs, setBulbs] = useState(2); // 1..4
  const V = 6;
  const bulbV = mode === "series" ? V / bulbs : V;
  const brightness = mode === "series" ? Math.round(100 / (bulbs * bulbs)) : 100;
  const glow = brightness / 100;
  const xs = Array.from({ length: bulbs }, (_, i) => 92 + i * (170 / Math.max(1, bulbs - 1 || 1)) - (bulbs === 1 ? -85 : 0));
  return (
    <ExpShell lang={lang} hintKey="labCircuits2Hint">
      <svg viewBox="0 0 320 200" className="w-full select-none" role="img" aria-label={t(lang, "labExpCircuits2")}>
        {/* battery on the left branch */}
        <line x1="52" y1="86" x2="52" y2="96" stroke="var(--ink)" strokeWidth="3" />
        <line x1="40" y1="96" x2="64" y2="96" stroke="var(--ink)" strokeWidth="4" />
        <line x1="45" y1="104" x2="59" y2="104" stroke="var(--ink)" strokeWidth="2" />
        <line x1="52" y1="104" x2="52" y2="114" stroke="var(--ink)" strokeWidth="3" />
        {mode === "series" ? (
          <>
            <path d="M52 86 V44 H268 V156 H52 V114" fill="none" stroke="var(--dim)" strokeWidth="2.5" />
            {xs.map((x, i) => (
              <g key={i}>
                <circle cx={x} cy="44" r="15" fill="var(--gold)" opacity={0.25 + glow * 0.75} stroke="var(--dim)" strokeWidth="2" />
                <path d={`M${x - 8} 36 l16 16 M${x + 8} 36 l-16 16`} stroke="var(--dim)" strokeWidth="1.8" />
              </g>
            ))}
          </>
        ) : (
          <>
            <path d="M52 86 V44 H268 M52 114 V156 H268" fill="none" stroke="var(--dim)" strokeWidth="2.5" />
            {xs.map((x, i) => (
              <g key={i}>
                <line x1={x} y1="44" x2={x} y2="156" stroke="var(--dim)" strokeWidth="2.5" />
                <circle cx={x} cy="100" r="15" fill="var(--gold)" opacity={0.25 + glow * 0.75} stroke="var(--dim)" strokeWidth="2" />
                <path d={`M${x - 8} 92 l16 16 M${x + 8} 92 l-16 16`} stroke="var(--dim)" strokeWidth="1.8" />
              </g>
            ))}
            <line x1="268" y1="44" x2="268" y2="156" stroke="var(--dim)" strokeWidth="2.5" />
          </>
        )}
        <text x="52" y="176" textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--ink)">6 V</text>
      </svg>
      <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label={t(lang, "labCircuits2Type")}>
        {(["series", "parallel"] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m}
            className={`rounded-2xl px-3 py-2 text-sm font-black ${mode === m ? "bg-accent text-white" : "bg-surface2 text-dim"}`}>
            {t(lang, m === "series" ? "labCircuits2Series" : "labCircuits2Parallel")}
          </button>
        ))}
      </div>
      <LabSlider id="lab-circuits2-n" label={t(lang, "labCircuits2Bulbs")} min={1} max={4} step={1} value={bulbs} display={`${bulbs}`} onChange={setBulbs} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labCircuits2Brightness")} value={`${brightness}%`} />
        <StatChip label={t(lang, "labCircuits2Voltage")} value={`${bulbV.toFixed(1)} V`} />
      </div>
    </ExpShell>
  );
}

// ---------------- the prism: splitting white light ----------------

const PRISM_COLORS = ["#e5484d", "#f76b15", "#ffd60a", "#46a758", "#3e9bd4", "#6e56cf"];

function PrismExp({ lang }: { lang: Lang }) {
  const [spread, setSpread] = useState(16); // fan-out angle 2..30°
  const apex = { x: 148, y: 62 };
  const baseL = { x: 116, y: 148 };
  const baseR = { x: 180, y: 148 };
  const hit = { x: 141, y: 106 }; // entry point on the left face
  const exit = { x: 158, y: 116 }; // exit point on the right face
  return (
    <ExpShell lang={lang} hintKey="labPrismHint">
      <svg viewBox="0 0 320 200" className="w-full select-none" role="img" aria-label={t(lang, "labExpPrism")}>
        {/* incoming white ray */}
        <line x1="14" y1="88" x2={hit.x} y2={hit.y} stroke="#e8e2d2" strokeWidth="4" strokeLinecap="round" />
        <line x1={hit.x} y1={hit.y} x2={exit.x} y2={exit.y} stroke="#e8e2d2" strokeWidth="3" opacity="0.8" />
        {/* the spectrum fan */}
        {PRISM_COLORS.map((c, i) => {
          const a = ((i - (PRISM_COLORS.length - 1) / 2) * (spread / PRISM_COLORS.length) * Math.PI) / 180;
          const ex = exit.x + 138 * Math.cos(a - 0.06);
          const ey = exit.y + 138 * Math.sin(a - 0.06);
          return <line key={c} x1={exit.x} y1={exit.y} x2={ex} y2={ey} stroke={c} strokeWidth="5" strokeLinecap="round" opacity="0.9" />;
        })}
        {/* glass prism */}
        <polygon points={`${apex.x},${apex.y} ${baseL.x},${baseL.y} ${baseR.x},${baseR.y}`}
          fill="#7fd1c8" opacity="0.28" stroke="var(--dim)" strokeWidth="2" strokeLinejoin="round" />
        <line x1="30" y1="186" x2="290" y2="186" stroke="var(--border)" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <LabSlider id="lab-prism-s" label={t(lang, "labPrismSpread")} min={2} max={30} step={1} value={spread} display={`${spread}°`} onChange={setSpread} />
      <div className="mt-3">
        <StatChip label={t(lang, "labPrismColors")} value={`${PRISM_COLORS.length}`} />
      </div>
    </ExpShell>
  );
}

// ---------------- air pressure & altitude ----------------

function AirPressureExp({ lang }: { lang: Lang }) {
  const [alt, setAlt] = useState(0); // km, 0..10
  const kpa = 101.3 * Math.exp(-alt / 7.6);
  const boil = 100 - alt * 3.3;
  const markerY = 178 - alt * 14.5;
  return (
    <ExpShell lang={lang} hintKey="labAirPressureHint">
      <svg viewBox="0 0 320 210" className="w-full select-none" role="img" aria-label={t(lang, "labExpAirPressure")}>
        {/* mountain profile */}
        <path d="M10 190 L120 52 L168 108 L228 30 L310 190 Z" fill="var(--surface-2)" stroke="var(--dim)" strokeWidth="2" strokeLinejoin="round" />
        <path d="M214 48 L228 30 L243 49 L235 55 L228 47 L221 55 Z" fill="#fff" opacity="0.85" />
        {/* altitude marker riding the slope line */}
        <line x1="24" y1={markerY} x2="296" y2={markerY} stroke="var(--bad)" strokeWidth="1.5" strokeDasharray="5 4" />
        <circle cx="252" cy={markerY} r="7" fill="var(--bad)" stroke="#fff" strokeWidth="2" />
        <text x="252" y={markerY - 13} textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--bad)">{alt.toFixed(1)} km</text>
        {/* pressure bar */}
        <rect x="24" y="196" width="200" height="9" rx="4.5" fill="var(--surface-2)" />
        <rect x="24" y="196" width={200 * (kpa / 101.3)} height="9" rx="4.5" fill="var(--accent)" />
        <text x="232" y="205" fontSize="12" fontWeight="900" fill="var(--ink)">{kpa.toFixed(0)} kPa</text>
        {/* sea-level label */}
        <text x="16" y="182" fontSize="11" fontWeight="800" fill="var(--dim)">{t(lang, "labAirPressureSea")}</text>
      </svg>
      <LabSlider id="lab-airpressure-h" label={t(lang, "labAirPressureAlt")} min={0} max={10} step={0.5} value={alt} display={`${alt} km`} onChange={setAlt} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labAirPressureValue")} value={`${kpa.toFixed(0)} kPa`} />
        <StatChip label={t(lang, "labAirPressureBoil")} value={`${boil.toFixed(0)}°C`} />
      </div>
    </ExpShell>
  );
}

// ---------------- the integral: area under a curve ----------------

function IntegralExp({ lang }: { lang: Lang }) {
  const [n, setN] = useState(6); // rectangles 2..24
  const ox = 36;
  const oy = 192;
  const sx = 30; // px per x unit (0..9)
  const sy = 10; // px per y unit (f(8) = 16)
  const f = (x: number) => (x * x) / 4;
  const B = 8;
  const w = B / n;
  let sum = 0;
  const rects: { x: number; h: number }[] = [];
  for (let i = 0; i < n; i++) {
    const x0 = i * w;
    sum += f(x0) * w; // left Riemann sum
    rects.push({ x: x0, h: f(x0) });
  }
  const exact = (B * B * B) / 12; // ∫0^8 x²/4 dx = 128/3 ≈ 42.67
  const pts: string[] = [];
  for (let px = 0; px <= B * sx; px += 3) {
    const x = px / sx;
    pts.push(`${ox + px},${(oy - f(x) * sy).toFixed(1)}`);
  }
  return (
    <ExpShell lang={lang} hintKey="labIntegralHint">
      <svg viewBox="0 0 320 216" className="w-full select-none" role="img" aria-label={t(lang, "labExpIntegral")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}>
        {rects.map((r, i) => (
          <rect key={i} x={ox + r.x * sx} y={oy - r.h * sy} width={w * sx - 1} height={r.h * sy} fill="var(--gold)" opacity="0.55" />
        ))}
        <polyline points={pts.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
        <line x1={ox} y1={oy} x2={ox + 268} y2={oy} stroke="var(--dim)" strokeWidth="1.8" />
        <line x1={ox} y1="14" x2={ox} y2={oy} stroke="var(--dim)" strokeWidth="1.8" />
        <text x={ox + 6} y="30" fontSize="13" fontWeight="900" fill="var(--ink)">f(x) = x² / 4</text>
        <text x={ox + B * sx} y={oy + 16} textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--dim)">8</text>
      </svg>
      <LabSlider id="lab-integral-n" label={t(lang, "labIntegralRects")} min={2} max={24} step={1} value={n} display={`${n}`} onChange={setN} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labIntegralSum")} value={sum.toFixed(1)} />
        <StatChip label={t(lang, "labIntegralExact")} value={exact.toFixed(1)} />
      </div>
    </ExpShell>
  );
}

// ---------------- limits: sin(x)/x as x → 0 ----------------

function LimitsExp({ lang }: { lang: Lang }) {
  const [hp, setHp] = useState(60); // slider 4..100 → h = hp/50 (0.08..2)
  const h = hp / 50;
  const val = Math.sin(h) / h;
  const ox = 160;
  const oy = 108;
  const sx = 15;
  const sy = 62;
  const pts: string[] = [];
  for (let px = -150; px <= 150; px += 3) {
    const x = px / sx;
    const y = Math.abs(x) < 0.01 ? 1 : Math.sin(x) / x;
    pts.push(`${ox + px},${(oy - y * sy).toFixed(1)}`);
  }
  return (
    <ExpShell lang={lang} hintKey="labLimitsHint">
      <svg viewBox="0 0 320 216" className="w-full select-none" role="img" aria-label={t(lang, "labExpLimits")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}>
        <line x1="8" y1={oy} x2="312" y2={oy} stroke="var(--dim)" strokeWidth="1.6" />
        <line x1={ox} y1="10" x2={ox} y2="206" stroke="var(--dim)" strokeWidth="1.6" />
        <polyline points={pts.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
        {/* the hole at x = 0 and the two approaching points */}
        <circle cx={ox} cy={oy - sy} r="5" fill="var(--surface-2)" stroke="var(--bad)" strokeWidth="2.5" />
        <circle cx={ox + h * sx} cy={oy - val * sy} r="6" fill="var(--bad)" stroke="#fff" strokeWidth="2" />
        <circle cx={ox - h * sx} cy={oy - val * sy} r="6" fill="var(--bad)" stroke="#fff" strokeWidth="2" />
        <text x="16" y="28" fontSize="13" fontWeight="900" fill="var(--ink)">f(x) = sin(x) / x</text>
      </svg>
      <LabSlider id="lab-limits-h" label={t(lang, "labLimitsH")} min={4} max={100} step={2} value={hp} display={h.toFixed(2)} onChange={setHp} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labLimitsValue")} value={val.toFixed(4)} />
        <StatChip label={t(lang, "labLimitsLimit")} value="1" />
      </div>
    </ExpShell>
  );
}

// ---------------- complex numbers on the Argand plane ----------------

function ComplexExp({ lang }: { lang: Lang }) {
  const [z, setZ] = useState({ a: 3, b: 2 });
  const dragRef = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const ox = 160;
  const oy = 112;
  const S = 19;
  const P = { x: ox + z.a * S, y: oy - z.b * S };
  const mod = Math.hypot(z.a, z.b);
  const arg = Math.round((Math.atan2(z.b, z.a) * 180) / Math.PI);
  const fmt = (v: number) => (Number.isInteger(v) ? `${v}` : v.toFixed(1));
  const zText = `${fmt(z.a)} ${z.b < 0 ? "−" : "+"} ${fmt(Math.abs(z.b))}i`;

  const onMove = (e: ReactPointerEvent) => {
    if (!dragRef.current || !svgRef.current) return;
    const c = toSvgCoords(e, svgRef.current, 320, 224);
    setZ({
      a: clamp(Math.round(((c.x - ox) / S) * 2) / 2, -7, 7),
      b: clamp(Math.round(((oy - c.y) / S) * 2) / 2, -5, 5),
    });
  };

  return (
    <ExpShell lang={lang} hintKey="labComplexHint">
      <svg ref={svgRef} viewBox="0 0 320 224" className="w-full touch-none select-none"
        role="img" aria-label={t(lang, "labExpComplex")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}
        onPointerMove={onMove}
        onPointerUp={() => { dragRef.current = false; }}
        onPointerLeave={() => { dragRef.current = false; }}>
        {[-6, -4, -2, 2, 4, 6].map((u) => (
          <g key={u} stroke="var(--border)" strokeWidth="1">
            <line x1={ox + u * S} y1="8" x2={ox + u * S} y2="216" />
            <line x1="8" y1={oy + u * S} x2="312" y2={oy + u * S} />
          </g>
        ))}
        <line x1="8" y1={oy} x2="312" y2={oy} stroke="var(--dim)" strokeWidth="1.8" />
        <line x1={ox} y1="8" x2={ox} y2="216" stroke="var(--dim)" strokeWidth="1.8" />
        <line x1={ox} y1={oy} x2={P.x} y2={P.y} stroke="var(--accent)" strokeWidth="3" />
        <path d={`M ${ox + 26} ${oy} A 26 26 0 0 ${z.b >= 0 ? 0 : 1} ${ox + 26 * Math.cos(Math.atan2(z.b, z.a))} ${oy - 26 * Math.sin(Math.atan2(z.b, z.a))}`} fill="none" stroke="var(--gold)" strokeWidth="2" />
        <text x={ox + 6} y={oy - 8} fontSize="12" fontWeight="900" fill="var(--dim)">0</text>
        <text x="300" y={oy - 8} fontSize="12" fontWeight="900" fill="var(--dim)">Re</text>
        <text x={ox + 8} y="22" fontSize="12" fontWeight="900" fill="var(--dim)">Im</text>
        <circle cx={P.x} cy={P.y} r="20" fill="transparent"
          onPointerDown={(e) => { dragRef.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); }}
          style={{ cursor: "grab", touchAction: "none" }} />
        <circle cx={P.x} cy={P.y} r="8" fill="var(--bad)" stroke="#fff" strokeWidth="2" pointerEvents="none" />
      </svg>
      <p className="mt-2 text-center font-display text-lg font-black" dir="ltr">z = {zText}</p>
      <div className="mt-2 grid grid-cols-2 gap-2" role="group" aria-label={t(lang, "labExpComplex")}>
        <button type="button" onClick={() => setZ({ a: -z.b, b: z.a })}
          className="rounded-2xl bg-surface2 px-3 py-2 text-sm font-black text-ink">
          {t(lang, "labComplexTimesI")}
        </button>
        <button type="button" onClick={() => setZ({ a: z.a, b: -z.b })}
          className="rounded-2xl bg-surface2 px-3 py-2 text-sm font-black text-ink">
          {t(lang, "labComplexConjugate")}
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labComplexModulus")} value={mod.toFixed(2)} />
        <StatChip label={t(lang, "labComplexArg")} value={`${arg}°`} />
      </div>
    </ExpShell>
  );
}

// ---------------- matrix transformations ----------------

function MatrixExp({ lang }: { lang: Lang }) {
  const [a, setA] = useState(1);
  const [b, setB] = useState(0.5);
  const [c, setC] = useState(0);
  const [d, setD] = useState(1);
  const C = { x: 160, y: 110 };
  const S = 16;
  const T = (x: number, y: number) => ({
    x: C.x + (a * x + b * y) * S,
    y: C.y - (c * x + d * y) * S,
  });
  const det = a * d - b * c;
  const sq = [T(0, 0), T(1, 0), T(1, 1), T(0, 1)];
  return (
    <ExpShell lang={lang} hintKey="labMatrixHint">
      <svg viewBox="0 0 320 220" className="w-full select-none" role="img" aria-label={t(lang, "labExpMatrix")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}>
        {/* original grid, faint */}
        {[-3, -2, -1, 0, 1, 2, 3].map((i) => (
          <g key={i} stroke="var(--border)" strokeWidth="1">
            <line x1={C.x + i * S} y1={C.y - 3 * S} x2={C.x + i * S} y2={C.y + 3 * S} />
            <line x1={C.x - 3 * S} y1={C.y + i * S} x2={C.x + 3 * S} y2={C.y + i * S} />
          </g>
        ))}
        {/* transformed grid */}
        {[-3, -2, -1, 0, 1, 2, 3].map((i) => {
          const v1 = T(i, -3); const v2 = T(i, 3);
          const h1 = T(-3, i); const h2 = T(3, i);
          return (
            <g key={i} stroke="var(--accent)" strokeWidth={i === 0 ? 2 : 1.2} opacity="0.75">
              <line x1={v1.x} y1={v1.y} x2={v2.x} y2={v2.y} />
              <line x1={h1.x} y1={h1.y} x2={h2.x} y2={h2.y} />
            </g>
          );
        })}
        <polygon points={sq.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")} fill="var(--gold)" opacity="0.6" stroke="var(--gold)" strokeWidth="2" />
        {/* basis vectors */}
        {(() => { const e1 = T(1, 0); const e2 = T(0, 1); return (<>
          <line x1={C.x} y1={C.y} x2={e1.x} y2={e1.y} stroke="var(--bad)" strokeWidth="3" />
          <line x1={C.x} y1={C.y} x2={e2.x} y2={e2.y} stroke="#2e7fc2" strokeWidth="3" />
        </>); })()}
      </svg>
      <div className="grid grid-cols-2 gap-x-4">
        <LabSlider id="lab-matrix-a" label="a" min={-2} max={2} step={0.5} value={a} display={`${a}`} onChange={setA} />
        <LabSlider id="lab-matrix-b" label="b" min={-2} max={2} step={0.5} value={b} display={`${b}`} onChange={setB} />
        <LabSlider id="lab-matrix-c" label="c" min={-2} max={2} step={0.5} value={c} display={`${c}`} onChange={setC} />
        <LabSlider id="lab-matrix-d" label="d" min={-2} max={2} step={0.5} value={d} display={`${d}`} onChange={setD} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labMatrixDet")} value={det.toFixed(2)} />
        <StatChip label={t(lang, "labMatrixArea")} value={`${Math.abs(det).toFixed(2)}×`} />
      </div>
    </ExpShell>
  );
}

// ---------------- the normal distribution ----------------

function erfApprox(x: number): number {
  const s = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
  return s * y;
}
const phiCdf = (x: number) => 0.5 * (1 + erfApprox(x / Math.SQRT2));

function NormalExp({ lang }: { lang: Lang }) {
  const [mean, setMean] = useState(0);
  const [sd, setSd] = useState(1);
  const ox = 160;
  const oy = 184;
  const sx = 25; // px per unit, x ∈ [-6, 6]
  const pdf = (x: number) => Math.exp(-((x - mean) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI));
  const maxPdf = pdf(mean);
  const hPx = (x: number) => (pdf(x) / maxPdf) * 138;
  const curve: string[] = [];
  for (let px = -150; px <= 150; px += 3) {
    const x = px / sx;
    curve.push(`${ox + px},${(oy - hPx(x)).toFixed(1)}`);
  }
  const shade: string[] = [`${ox - sx},${oy}`];
  for (let px = -sx; px <= sx; px += 3) {
    const x = px / sx;
    shade.push(`${ox + px},${(oy - hPx(x)).toFixed(1)}`);
  }
  shade.push(`${ox + sx},${oy}`);
  const areaPct = Math.round((phiCdf((1 - mean) / sd) - phiCdf((-1 - mean) / sd)) * 100);
  return (
    <ExpShell lang={lang} hintKey="labNormalHint">
      <svg viewBox="0 0 320 210" className="w-full select-none" role="img" aria-label={t(lang, "labExpNormal")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}>
        <polygon points={shade.join(" ")} fill="var(--gold)" opacity="0.55" />
        <polyline points={curve.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
        <line x1="10" y1={oy} x2="310" y2={oy} stroke="var(--dim)" strokeWidth="1.8" />
        <line x1={ox - sx} y1={oy} x2={ox - sx} y2={oy + 5} stroke="var(--dim)" strokeWidth="1.5" />
        <line x1={ox + sx} y1={oy} x2={ox + sx} y2={oy + 5} stroke="var(--dim)" strokeWidth="1.5" />
        <text x={ox - sx} y={oy + 18} textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--dim)">−1</text>
        <text x={ox + sx} y={oy + 18} textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--dim)">+1</text>
        <line x1={ox + mean * sx} y1={oy - hPx(mean) - 6} x2={ox + mean * sx} y2={oy} stroke="var(--bad)" strokeWidth="2" strokeDasharray="4 3" />
        <text x={ox + mean * sx} y={oy - hPx(mean) - 12} textAnchor="middle" fontSize="12" fontWeight="900" fill="var(--bad)">μ</text>
      </svg>
      <LabSlider id="lab-normal-m" label={t(lang, "labNormalMean")} min={-3} max={3} step={0.5} value={mean} display={`${mean}`} onChange={setMean} />
      <LabSlider id="lab-normal-s" label={t(lang, "labNormalSd")} min={0.5} max={2} step={0.25} value={sd} display={`${sd}`} onChange={setSd} />
      <div className="mt-3">
        <StatChip label={t(lang, "labNormalArea")} value={`${areaPct}%`} />
      </div>
    </ExpShell>
  );
}

// ---------------- Fourier series: building a square wave ----------------

function FourierExp({ lang }: { lang: Lang }) {
  const [terms, setTerms] = useState(3); // 1..8 odd harmonics
  const midY = 108;
  const A = 56;
  const sumAt = (x: number) => {
    let s = 0;
    for (let j = 0; j < terms; j++) {
      const k = 2 * j + 1;
      s += Math.sin(k * x) / k;
    }
    return (4 / Math.PI) * s;
  };
  const pts: string[] = [];
  const target: string[] = [];
  for (let px = 0; px <= 288; px += 2) {
    const x = (px / 288) * Math.PI * 2;
    pts.push(`${16 + px},${(midY - sumAt(x) * A).toFixed(1)}`);
    target.push(`${16 + px},${(midY - (Math.sin(x) >= 0 ? 1 : -1) * A).toFixed(1)}`);
  }
  const atHalf = sumAt(Math.PI / 2);
  return (
    <ExpShell lang={lang} hintKey="labFourierHint">
      <svg viewBox="0 0 320 216" className="w-full select-none" role="img" aria-label={t(lang, "labExpFourier")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}>
        <line x1="16" y1={midY} x2="304" y2={midY} stroke="var(--dim)" strokeWidth="1.5" />
        <polyline points={target.join(" ")} fill="none" stroke="var(--dim)" strokeWidth="1.5" strokeDasharray="5 4" />
        <polyline points={pts.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
        <text x="20" y="26" fontSize="12" fontWeight="900" fill="var(--dim)">{t(lang, "labFourierTarget")}</text>
      </svg>
      <LabSlider id="lab-fourier-n" label={t(lang, "labFourierTerms")} min={1} max={8} step={1} value={terms} display={`${terms}`} onChange={setTerms} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labFourierValue")} value={atHalf.toFixed(3)} />
        <StatChip label={t(lang, "labFourierGoal")} value="1.000" />
      </div>
    </ExpShell>
  );
}

// ---------------- the binomial distribution ----------------

function binomCoeff(n: number, k: number): number {
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return r;
}

function BinomialExp({ lang }: { lang: Lang }) {
  const [n, setN] = useState(10);
  const [p, setP] = useState(0.5);
  const probs = Array.from({ length: n + 1 }, (_, k) => binomCoeff(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k));
  const maxP = Math.max(...probs);
  const mode = probs.indexOf(maxP);
  const baseY = 178;
  const barW = Math.min(24, 264 / (n + 1));
  const gap = 264 / (n + 1);
  return (
    <ExpShell lang={lang} hintKey="labBinomialHint">
      <svg viewBox="0 0 320 210" className="w-full select-none" role="img" aria-label={t(lang, "labExpBinomial")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}>
        {probs.map((pr, k) => {
          const h = (pr / maxP) * 138;
          const x = 30 + k * gap + (gap - barW) / 2;
          return (
            <g key={k}>
              <rect x={x} y={baseY - h} width={barW} height={h} rx="2" fill={k === mode ? "var(--gold)" : "var(--accent)"} opacity="0.9" />
              {n <= 14 && <text x={x + barW / 2} y={baseY + 15} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--dim)">{k}</text>}
            </g>
          );
        })}
        <line x1="24" y1={baseY} x2="300" y2={baseY} stroke="var(--dim)" strokeWidth="1.8" />
      </svg>
      <LabSlider id="lab-binom-n" label={t(lang, "labBinomialN")} min={2} max={20} step={1} value={n} display={`${n}`} onChange={setN} />
      <LabSlider id="lab-binom-p" label={t(lang, "labBinomialP")} min={0.1} max={0.9} step={0.05} value={p} display={`${p.toFixed(2)}`} onChange={setP} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labBinomialMode")} value={`${mode}`} />
        <StatChip label={t(lang, "labBinomialMean")} value={(n * p).toFixed(1)} />
      </div>
    </ExpShell>
  );
}

// ---------------- least-squares regression ----------------

function RegressionExp({ lang }: { lang: Lang }) {
  const [pts, setPts] = useState([{ x: 62, y: 150 }, { x: 108, y: 128 }, { x: 152, y: 96 }, { x: 205, y: 84 }, { x: 262, y: 44 }]);
  const dragRef = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  // data units: x 0..10 left→right, y 0..10 bottom→top
  const toData = (p: { x: number; y: number }) => ({ x: (p.x - 30) / 26, y: (196 - p.y) / 17 });
  const data = pts.map(toData);
  const n = data.length;
  const mx = data.reduce((s, p) => s + p.x, 0) / n;
  const my = data.reduce((s, p) => s + p.y, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (const p of data) { sxy += (p.x - mx) * (p.y - my); sxx += (p.x - mx) ** 2; syy += (p.y - my) ** 2; }
  const slope = sxx > 0 ? sxy / sxx : 0;
  const intercept = my - slope * mx;
  const r = sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
  const lineY = (dx: number) => 196 - (slope * dx + intercept) * 17;
  const onMove = (e: ReactPointerEvent) => {
    const i = dragRef.current;
    if (i === null || !svgRef.current) return;
    const c = toSvgCoords(e, svgRef.current, 320, 220);
    setPts((prev) => prev.map((p, j) => (j === i ? { x: clamp(c.x, 34, 306), y: clamp(c.y, 14, 192) } : p)));
  };
  return (
    <ExpShell lang={lang} hintKey="labRegressionHint">
      <svg ref={svgRef} viewBox="0 0 320 220" className="w-full touch-none select-none"
        role="img" aria-label={t(lang, "labExpRegression")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}
        onPointerMove={onMove}
        onPointerUp={() => { dragRef.current = null; }}
        onPointerLeave={() => { dragRef.current = null; }}>
        <line x1="30" y1="196" x2="306" y2="196" stroke="var(--dim)" strokeWidth="1.8" />
        <line x1="30" y1="14" x2="30" y2="196" stroke="var(--dim)" strokeWidth="1.8" />
        <line x1="30" y1={lineY(0)} x2="290" y2={lineY(10)} stroke="var(--bad)" strokeWidth="2.5" />
        {pts.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="17" fill="transparent"
              onPointerDown={(e) => { dragRef.current = i; (e.target as Element).setPointerCapture?.(e.pointerId); }}
              style={{ cursor: "grab", touchAction: "none" }} />
            <circle cx={p.x} cy={p.y} r="7" fill="var(--accent)" stroke="#fff" strokeWidth="2" pointerEvents="none" />
          </g>
        ))}
      </svg>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labRegressionLine")} value={`y = ${slope.toFixed(2)}x ${intercept >= 0 ? "+" : "−"} ${Math.abs(intercept).toFixed(2)}`} />
        <StatChip label={t(lang, "labRegressionCorr")} value={r.toFixed(2)} />
      </div>
    </ExpShell>
  );
}

// ---------------- Lissajous curves ----------------

function LissajousExp({ lang }: { lang: Lang }) {
  const [fa, setFa] = useState(3);
  const [fb, setFb] = useState(2);
  const [phaseDeg, setPhaseDeg] = useState(0);
  const delta = (phaseDeg * Math.PI) / 180;
  const pts: string[] = [];
  for (let i = 0; i <= 240; i++) {
    const tt = (i / 240) * Math.PI * 2;
    pts.push(`${(160 + 108 * Math.sin(fa * tt + delta)).toFixed(1)},${(110 + 84 * Math.sin(fb * tt)).toFixed(1)}`);
  }
  return (
    <ExpShell lang={lang} hintKey="labLissajousHint">
      <svg viewBox="0 0 320 220" className="w-full select-none" role="img" aria-label={t(lang, "labExpLissajous")}
        style={{ background: "var(--surface-2)", borderRadius: 16 }}>
        <line x1="160" y1="10" x2="160" y2="210" stroke="var(--border)" strokeWidth="1" />
        <line x1="10" y1="110" x2="310" y2="110" stroke="var(--border)" strokeWidth="1" />
        <polyline points={pts.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <LabSlider id="lab-liss-a" label={t(lang, "labLissajousA")} min={1} max={5} step={1} value={fa} display={`${fa}`} onChange={setFa} />
      <LabSlider id="lab-liss-b" label={t(lang, "labLissajousB")} min={1} max={5} step={1} value={fb} display={`${fb}`} onChange={setFb} />
      <LabSlider id="lab-liss-p" label={t(lang, "labLissajousPhase")} min={0} max={180} step={15} value={phaseDeg} display={`${phaseDeg}°`} onChange={setPhaseDeg} />
      <div className="mt-3">
        <StatChip label={t(lang, "labLissajousRatio")} value={`${fa} : ${fb}`} />
      </div>
    </ExpShell>
  );
}

// ---------------- damped oscillation ----------------

function DampedExp({ lang }: { lang: Lang }) {
  const [zeta, setZeta] = useState(0.15); // damping ratio 0..0.9
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => { setTick(now); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const CYCLE = 7; // seconds, then it restarts
  const tt = (tick / 1000) % CYCLE;
  const omega = (2 * Math.PI) / 1.8;
  const xAt = (s: number) => Math.exp(-zeta * omega * s) * Math.cos(omega * s);
  const xNow = xAt(tt);
  const massY = 74 + xNow * 30;
  const ampPct = Math.round(Math.exp(-zeta * omega * tt) * 100);
  const trace: string[] = [];
  for (let px = 0; px <= 280; px += 3) {
    const s = (px / 280) * CYCLE;
    trace.push(`${20 + px},${(178 - xAt(s) * 22).toFixed(1)}`);
  }
  return (
    <ExpShell lang={lang} hintKey="labDampedHint">
      <svg viewBox="0 0 320 224" className="w-full select-none" role="img" aria-label={t(lang, "labExpDamped")}>
        <line x1="96" y1="26" x2="224" y2="26" stroke="var(--dim)" strokeWidth="6" strokeLinecap="round" />
        {/* spring zigzag down to the mass */}
        {(() => {
          const top = 26; const bottom = massY - 16; const coils = 6; const pp: string[] = [`160,${top}`];
          for (let i = 0; i < coils; i++) {
            pp.push(`${i % 2 === 0 ? 174 : 146},${(top + ((i + 0.5) / coils) * (bottom - top)).toFixed(1)}`, `160,${(top + ((i + 1) / coils) * (bottom - top)).toFixed(1)}`);
          }
          return <polyline points={pp.join(" ")} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round" />;
        })()}
        <rect x="132" y={massY} width="56" height="30" rx="6" fill="var(--gold)" />
        {/* displacement trace */}
        <line x1="20" y1="178" x2="300" y2="178" stroke="var(--border)" strokeWidth="1.5" strokeDasharray="4 4" />
        <polyline points={trace.join(" ")} fill="none" stroke="var(--bad)" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx={20 + (tt / CYCLE) * 280} cy={178 - xNow * 22} r="5" fill="var(--bad)" stroke="#fff" strokeWidth="1.5" />
      </svg>
      <LabSlider id="lab-damped-z" label={t(lang, "labDampedZeta")} min={0} max={0.9} step={0.05} value={zeta} display={zeta.toFixed(2)} onChange={setZeta} />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatChip label={t(lang, "labDampedAmp")} value={`${ampPct}%`} />
        <StatChip label={t(lang, "labDampedKind")} value={zeta === 0 ? t(lang, "labDampedNone") : t(lang, "labDampedUnder")} />
      </div>
    </ExpShell>
  );
}
