// ورشة تصميم منزل — the home-design workshop.
// (Life-skills queue #2 of 7, 2026-12-11; built and tested
// individually, held for the batch publish with the rest.)
//
// Design your own apartment like an architect: (1) the floor-plan
// station — plot width/depth sliders and seven rooms you switch on
// or off and resize by real metres, shelf-packed live into an SVG
// plan with dimension labels, room areas, used percentage and an
// honest overflow warning when the rooms no longer fit; (2) the
// furniture station — a 5×4 m living room where you tap to place
// real-sized pieces (a 2 m sofa, a 1.8 m TV unit…), rotate them,
// and get collision/bounds checks plus a floor-coverage verdict so
// walking space survives; (3) the area & cost station — apartment
// area × an editable price per square metre at three finishing
// levels, split into structure / finishing / plumbing & electric /
// fees, with the monthly saving that reaches the total in a chosen
// number of years; (4) the sunlight station — assign each room a
// compass direction and score the comfort for Egypt's northern-
// hemisphere sun (east bedrooms wake gently, west rooms bake in
// the afternoon). Six learn cards, six challenges and an
// 8-question final quiz paying real account points through
// recordChallengeResult (kind "homedesign", 2 points per correct
// answer). Progress persists on the device; finishing all six
// challenges earns the «مهندس التصميم» (Design Engineer) badge.
// Prices are editable teaching examples, not market quotes.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Armchair, Award, BookOpen, Calculator, Check, ChevronLeft,
ChevronRight, DraftingCompass, GraduationCap, Home,
Lamp, Leaf, Moon, RotateCcw, RotateCw, Ruler, ShieldCheck, Sofa,
Sun, Target, Trash2, Trophy, Tv, Wallet, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = Math.round(n).toLocaleString("en-US");
  return lang === "ar" ? arDigits(s) : s;
};
const fmtEGP = (lang: Lang, n: number) =>
  `${fmtNum(lang, n)} ${L(lang, "ج", "EGP")}`;
/** Metres with one decimal, e.g. ٣٫٥ م / 3.5 m. */
const fmtM = (lang: Lang, n: number) => {
  const s = (Math.round(n * 10) / 10).toString();
  return lang === "ar" ? `${arDigits(s).replace(".", "٫")} م` : `${s} m`;
};
const fmtM2 = (lang: Lang, n: number) =>
  lang === "ar" ? `${fmtNum(lang, n)} م²` : `${fmtNum(lang, n)} m²`;
const fmtPct = (lang: Lang, pct: number) =>
  lang === "ar" ? `${arDigits(String(Math.round(pct)))}٪` : `${Math.round(pct)}%`;

// ------------------------------------------------------------------
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface HomeStore {
  planDone: boolean;
  furnitureDone: boolean;
  costDone: boolean;
  sunDone: boolean;
  cardsRead: number[];
  quizBest: number;
}
const STORE_KEY = "emtehanak-homedesign-v1";
const EMPTY_STORE: HomeStore = {
  planDone: false, furnitureDone: false, costDone: false,
  sunDone: false, cardsRead: [], quizBest: 0,
};
function loadStore(): HomeStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<HomeStore>;
    return {
      planDone: p.planDone === true,
      furnitureDone: p.furnitureDone === true,
      costDone: p.costDone === true,
      sunDone: p.sunDone === true,
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number")
        : [],
      quizBest: typeof p.quizBest === "number" && Number.isFinite(p.quizBest)
        ? p.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}
function saveStore(s: HomeStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

interface ChallengeDef {
  id: string; ar: string; en: string;
  done: (s: HomeStore) => boolean;
  progress: (s: HomeStore) => string;
}
const CHALLENGES: ChallengeDef[] = [
  {
    id: "plan",
    ar: "ارسم مخططًا ناجحًا: ٥ غرف أو أكثر جوه حدود الشقة، والغرف واخدة من ٦٥٪ لـ٩٥٪ من المساحة",
    en: "Draw a successful plan: 5 or more rooms inside the apartment's bounds, covering 65%–95% of the area",
    done: (s) => s.planDone,
    progress: (s) => (s.planDone ? "1/1" : "0/1"),
  },
  {
    id: "furniture",
    ar: "فرّش الصالة: حط ٥ قطع أثاث أو أكثر من غير ما يخبطوا في بعض، والتغطية ٥٠٪ أو أقل عشان تعرف تمشي",
    en: "Furnish the living room: place 5 or more pieces without overlaps, covering 50% or less so you can still walk",
    done: (s) => s.furnitureDone,
    progress: (s) => (s.furnitureDone ? "1/1" : "0/1"),
  },
  {
    id: "cost",
    ar: "صمّم على قد الميزانية: شقة ١٠٠ م² أو أكثر بتكلفة إجمالية ١٬٤٠٠٬٠٠٠ جنيه أو أقل",
    en: "Design within budget: an apartment of 100 m² or more for a total cost of 1,400,000 EGP or less",
    done: (s) => s.costDone,
    progress: (s) => (s.costDone ? "1/1" : "0/1"),
  },
  {
    id: "sun",
    ar: "وجّه الغرف صح: هات درجة راحة شمسية ٨٥ من ١٠٠ أو أكثر في محطة الشمس والاتجاهات",
    en: "Orient the rooms well: score a sunlight comfort of 85 of 100 or more at the sun & directions station",
    done: (s) => s.sunDone,
    progress: (s) => (s.sunDone ? "1/1" : "0/1"),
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
    <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <span className="text-accent">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function SliderRow({ label, value, min, max, step, val, set, ariaLabel }: {
  label: string; value: string;
  min: number; max: number; step: number;
  val: number; set: (n: number) => void; ariaLabel: string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-sm">
        <span className="font-bold text-ink">{label}</span>
        <span className="shrink-0 rounded-full bg-accentsoft px-2.5 py-0.5 text-xs font-bold text-accent">{value}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={val} aria-label={ariaLabel}
        onChange={(e) => set(Number(e.target.value))}
        className="w-full accent-[var(--accent)]" />
    </div>
  );
}

function StatCard({ label, value, color }: {
  label: string; value: string; color?: string;
}) {
  return (
    <div className="rounded-2xl bg-accentsoft px-2 py-2.5 text-center">
      <span className="block text-[11px] font-bold text-dim">{label}</span>
      <span className="block font-display text-sm font-bold" style={{ color: color ?? "var(--text)" }}>{value}</span>
    </div>
  );
}

// ------------------------------------------------------------------
// Station 1 — the floor plan: rooms in real metres, shelf-packed
// into the apartment rectangle. The packing is a teaching model:
// rooms flow left-to-right in rows like words on a page, so the
// student sees area and fit honestly; a real architect then moves
// walls, but the areas must still add up the same way.
// ------------------------------------------------------------------
interface RoomDef {
  id: string; ar: string; en: string; color: string;
  w: number; d: number; on: boolean;
}
const ROOM_DEFS: RoomDef[] = [
  { id: "living", ar: "صالة", en: "Living", color: "#0e6b5c", w: 5, d: 4, on: true },
  { id: "kitchen", ar: "مطبخ", en: "Kitchen", color: "#c97b12", w: 3.5, d: 3, on: true },
  { id: "bed1", ar: "غرفة نوم رئيسية", en: "Main bedroom", color: "#2471a3", w: 4, d: 3.5, on: true },
  { id: "bed2", ar: "غرفة أطفال", en: "Kids' room", color: "#5b7fa6", w: 3.5, d: 3, on: true },
  { id: "bath", ar: "حمام", en: "Bathroom", color: "#178a50", w: 2.5, d: 2, on: true },
  { id: "balcony", ar: "بلكونة", en: "Balcony", color: "#7c4dbd", w: 4, d: 1.5, on: true },
  { id: "study", ar: "مكتب", en: "Study", color: "#b97e10", w: 3, d: 3, on: false },
];

function PlanStation({ lang, onDone }: { lang: Lang; onDone: () => void }) {
  const [plotW, setPlotW] = useState(12);
  const [plotD, setPlotD] = useState(10);
  const [rooms, setRooms] = useState<RoomDef[]>(() => ROOM_DEFS.map((r) => ({ ...r })));
  const [selId, setSelId] = useState("living");
  const sel = rooms.find((r) => r.id === selId) ?? rooms[0];

  const placed = useMemo(() => {
    let x = 0, y = 0, rowH = 0;
    return rooms.filter((r) => r.on).map((r) => {
      if (x > 0 && x + r.w > plotW) { x = 0; y += rowH; rowH = 0; }
      const p = { ...r, x, y };
      x += r.w;
      rowH = Math.max(rowH, r.d);
      return p;
    });
  }, [rooms, plotW]);
  const usedDepth = placed.reduce((m, p) => Math.max(m, p.y + p.d), 0);
  const roomsArea = placed.reduce((s, p) => s + p.w * p.d, 0);
  const plotArea = plotW * plotD;
  const usedPct = plotArea > 0 ? (roomsArea / plotArea) * 100 : 0;
  const fits = usedDepth <= plotD + 0.001 && placed.every((p) => p.w <= plotW + 0.001);
  const success = fits && placed.length >= 5 && usedPct >= 65 && usedPct <= 95;

  useEffect(() => { if (success) onDone(); }, [success, onDone]);

  const patchRoom = (id: string, patch: Partial<RoomDef>) =>
    setRooms((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const viewH = Math.max(plotD, usedDepth);
  const gridLines = [];
  for (let i = 1; i < plotW; i++) gridLines.push(
    <line key={`v${i}`} x1={i} y1={0} x2={i} y2={plotD} stroke="var(--border)" strokeWidth={0.03} />);
  for (let i = 1; i < plotD; i++) gridLines.push(
    <line key={`h${i}`} x1={0} y1={i} x2={plotW} y2={i} stroke="var(--border)" strokeWidth={0.03} />);

  return (
    <StationShell icon={<DraftingCompass className="h-5 w-5" />}
      title={L(lang, "محطة المخطط — ارسم شقتك بالمتر", "Floor-Plan Station — Draw Your Apartment in Metres")}>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang,
          "كل مربع في الشبكة متر × متر. حدّد عرض الشقة وعمقها، وشغّل الغرف اللي عايزها وغيّر مقاس كل غرفة — المخطط بيترسم لحظة بلحظة والمساحات بتتحسب بجد.",
          "Every grid square is 1 m × 1 m. Set the apartment's width and depth, switch on the rooms you want and resize each one — the plan redraws live and the areas are computed for real.")}
      </p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <SliderRow label={L(lang, "عرض الشقة", "Apartment width")} value={fmtM(lang, plotW)}
          min={8} max={20} step={0.5} val={plotW} set={setPlotW}
          ariaLabel={L(lang, "عرض الشقة بالمتر", "Apartment width in metres")} />
        <SliderRow label={L(lang, "عمق الشقة", "Apartment depth")} value={fmtM(lang, plotD)}
          min={8} max={16} step={0.5} val={plotD} set={setPlotD}
          ariaLabel={L(lang, "عمق الشقة بالمتر", "Apartment depth in metres")} />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group"
        aria-label={L(lang, "اختيار الغرف", "Choose rooms")}>
        {rooms.map((r) => (
          <button key={r.id} type="button" aria-pressed={r.on}
            onClick={() => { patchRoom(r.id, { on: !r.on }); setSelId(r.id); }}
            className="flex min-h-10 items-center gap-1.5 rounded-full border-2 px-3 text-sm font-bold"
            style={{
              borderColor: r.on ? r.color : "var(--border)",
              background: r.on ? "var(--accent-soft)" : "var(--bg)",
              color: r.on ? "var(--text)" : "var(--dim)",
              opacity: r.on ? 1 : 0.65,
            }}>
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: r.color }} />
            {L(lang, r.ar, r.en)}
            {r.on && <Check className="h-4 w-4" style={{ color: "var(--good)" }} />}
          </button>
        ))}
      </div>

      <div className="mt-3 rounded-2xl border border-line bg-bg p-2">
        <svg viewBox={`-0.15 -0.15 ${plotW + 0.3} ${viewH + 0.3}`} className="w-full" role="img"
          aria-label={L(lang, "مخطط الشقة", "Apartment floor plan")}>
          {gridLines}
          <rect x={0} y={0} width={plotW} height={plotD} fill="none"
            stroke="var(--text)" strokeWidth={0.09} />
          {placed.map((p) => {
            const overflow = p.y + p.d > plotD + 0.001 || p.w > plotW + 0.001;
            return (
              <g key={p.id} onClick={() => setSelId(p.id)} style={{ cursor: "pointer" }}>
                <rect x={p.x + 0.04} y={p.y + 0.04} width={p.w - 0.08} height={p.d - 0.08}
                  rx={0.12} fill={p.color} fillOpacity={overflow ? 0.25 : 0.72}
                  stroke={overflow ? "var(--bad)" : p.id === selId ? "var(--text)" : p.color}
                  strokeWidth={p.id === selId || overflow ? 0.09 : 0.04}
                  strokeDasharray={overflow ? "0.22 0.14" : undefined} />
                <text x={p.x + p.w / 2} y={p.y + p.d / 2 - 0.08} textAnchor="middle"
                  fontSize={0.44} fontWeight={800} fill="#ffffff">
                  {L(lang, p.ar, p.en)}
                </text>
                <text x={p.x + p.w / 2} y={p.y + p.d / 2 + 0.42} textAnchor="middle"
                  fontSize={0.36} fontWeight={700} fill="#ffffff">
                  {`${p.w}×${p.d} m`}
                </text>
              </g>
            );
          })}
        </svg>
        <p className="px-1 pb-1 text-center text-xs font-bold text-dim" dir="ltr">
          {`${plotW} m × ${plotD} m`}
        </p>
      </div>

      {sel && (
        <div className="mt-3 rounded-2xl border border-line bg-bg p-3">
          <p className="flex items-center gap-2 text-sm font-bold text-ink">
            <Ruler className="h-4 w-4 text-accent" />
            {L(lang, `مقاس: ${sel.ar}`, `Size: ${sel.en}`)}
            <span className="text-dim">({fmtM2(lang, sel.w * sel.d)})</span>
            {!sel.on && <span className="text-xs text-dim">{L(lang, "— مقفولة دلوقتي", "— currently off")}</span>}
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <SliderRow label={L(lang, "العرض", "Width")} value={fmtM(lang, sel.w)}
              min={1.5} max={7} step={0.5} val={sel.w}
              set={(n) => patchRoom(sel.id, { w: n, on: true })}
              ariaLabel={L(lang, "عرض الغرفة بالمتر", "Room width in metres")} />
            <SliderRow label={L(lang, "العمق", "Depth")} value={fmtM(lang, sel.d)}
              min={1.5} max={6} step={0.5} val={sel.d}
              set={(n) => patchRoom(sel.id, { d: n, on: true })}
              ariaLabel={L(lang, "عمق الغرفة بالمتر", "Room depth in metres")} />
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {rooms.map((r) => (
              <button key={r.id} type="button" onClick={() => setSelId(r.id)}
                aria-pressed={r.id === selId}
                className="min-h-9 rounded-full px-2.5 text-xs font-bold"
                style={{
                  background: r.id === selId ? "var(--accent)" : "var(--surface-2)",
                  color: r.id === selId ? "#ffffff" : "var(--dim)",
                }}>
                {L(lang, r.ar, r.en)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatCard label={L(lang, "مساحة الشقة", "Apartment area")} value={fmtM2(lang, plotArea)} />
        <StatCard label={L(lang, "مساحة الغرف", "Rooms area")} value={fmtM2(lang, roomsArea)} />
        <StatCard label={L(lang, "نسبة الاستغلال", "Used share")} value={fmtPct(lang, usedPct)}
          color={usedPct > 95 ? "var(--bad)" : usedPct >= 65 ? "var(--good)" : undefined} />
        <StatCard label={L(lang, "للممرات والحوائط", "Corridors & walls")}
          value={fmtM2(lang, Math.max(0, plotArea - roomsArea))} />
      </div>

      <p className="mt-3 rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed" role="status"
        style={{
          background: success ? "var(--good-soft)" : !fits ? "var(--bad-soft)" : "var(--accent-soft)",
          color: success ? "var(--good)" : !fits ? "var(--bad)" : "var(--accent)",
        }}>
        {!fits
          ? L(lang,
              "الغرف مش مكفّية جوه الشقة! صغّر غرفة أو كبّر الشقة لحد ما المخطط يبقى جوه الحدود.",
              "The rooms don't fit inside the apartment! Shrink a room or enlarge the apartment until the plan sits within the bounds.")
          : success
            ? L(lang,
                "مخطط ناجح! الغرف جوه الحدود والاستغلال ممتاز — ولسه فيه مكان للممرات والحوائط.",
                "A successful plan! The rooms fit and the use of space is excellent — with room left for corridors and walls.")
            : usedPct < 65
              ? L(lang,
                  "لسه فيه مساحة فاضية كتير — كبّر الغرف أو شغّل غرفة كمان أو صغّر الشقة عشان الاستغلال يوصل ٦٥٪ على الأقل.",
                  "Plenty of space is still empty — enlarge rooms, switch on another room, or shrink the apartment so use reaches at least 65%.")
              : L(lang,
                  "قريب! محتاج ٥ غرف أو أكثر واستغلال بين ٦٥٪ و٩٥٪ عشان التحدي يخلص.",
                  "Close! You need 5 or more rooms and 65%–95% use to finish the challenge.")}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2 — furniture placement in a 5×4 m living room. Pieces
// carry real dimensions; tapping the floor drops the selected piece
// centred on the tap (snapped to 0.1 m), with bounds and overlap
// checks, and the floor-coverage percentage judges walking space.
// ------------------------------------------------------------------
const ROOM_W = 5;
const ROOM_D = 4;
interface PieceDef {
  id: string; ar: string; en: string; w: number; d: number;
  color: string; icon: React.ReactNode;
}
const PIECES: PieceDef[] = [
  { id: "sofa", ar: "كنبة", en: "Sofa", w: 2, d: 0.9, color: "#0e6b5c", icon: <Sofa className="h-4 w-4" /> },
  { id: "chair", ar: "كرسي", en: "Armchair", w: 0.8, d: 0.8, color: "#2471a3", icon: <Armchair className="h-4 w-4" /> },
  { id: "coffee", ar: "ترابيزة قهوة", en: "Coffee table", w: 1.1, d: 0.6, color: "#c97b12", icon: <Ruler className="h-4 w-4" /> },
  { id: "tv", ar: "وحدة تلفزيون", en: "TV unit", w: 1.8, d: 0.4, color: "#5b7fa6", icon: <Tv className="h-4 w-4" /> },
  { id: "shelf", ar: "مكتبة", en: "Bookshelf", w: 1, d: 0.35, color: "#7c4dbd", icon: <BookOpen className="h-4 w-4" /> },
  { id: "plant", ar: "نبتة", en: "Plant", w: 0.5, d: 0.5, color: "#178a50", icon: <Leaf className="h-4 w-4" /> },
  { id: "lamp", ar: "أباجورة", en: "Floor lamp", w: 0.4, d: 0.4, color: "#b97e10", icon: <Lamp className="h-4 w-4" /> },
];
interface Placed {
  uid: number; type: string; x: number; y: number; rot: boolean;
}
const pieceDims = (p: Placed) => {
  const def = PIECES.find((d) => d.id === p.type) ?? PIECES[0]!;
  return p.rot ? { w: def.d, d: def.w, def } : { w: def.w, d: def.d, def };
};
const overlaps = (a: { x: number; y: number; w: number; d: number },
  b: { x: number; y: number; w: number; d: number }) =>
  a.x < b.x + b.w - 0.001 && b.x < a.x + a.w - 0.001 &&
  a.y < b.y + b.d - 0.001 && b.y < a.y + a.d - 0.001;

function FurnitureStation({ lang, onDone }: { lang: Lang; onDone: () => void }) {
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [selType, setSelType] = useState("sofa");
  const [rot, setRot] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const uidRef = useRef(1);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const coverage = placed.reduce((s, p) => {
    const { w, d } = pieceDims(p);
    return s + w * d;
  }, 0) / (ROOM_W * ROOM_D) * 100;
  const success = placed.length >= 5 && coverage <= 50;
  useEffect(() => { if (success) onDone(); }, [success, onDone]);

  const tryPlace = (cx: number, cy: number) => {
    const def = PIECES.find((d) => d.id === selType) ?? PIECES[0]!;
    const w = rot ? def.d : def.w;
    const d = rot ? def.w : def.d;
    const x = Math.round((cx - w / 2) * 10) / 10;
    const y = Math.round((cy - d / 2) * 10) / 10;
    if (x < 0 || y < 0 || x + w > ROOM_W || y + d > ROOM_D) {
      setMsg(L(lang,
        "القطعة طالعة بره الصالة! قرّب من النص أو دوّرها.",
        "That piece sticks out of the room! Tap nearer the middle or rotate it."));
      return;
    }
    const clash = placed.some((p) => {
      const pd = pieceDims(p);
      return overlaps({ x, y, w, d }, { x: p.x, y: p.y, w: pd.w, d: pd.d });
    });
    if (clash) {
      setMsg(L(lang,
        "في قطعة تانية في المكان ده — الأثاث ماينفعش يركب فوق بعضه!",
        "Another piece is already there — furniture can't stack on top of itself!"));
      return;
    }
    setMsg(null);
    setPlaced((ps) => [...ps, { uid: uidRef.current++, type: selType, x, y, rot }]);
  };

  const onTapFloor = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const cx = ((e.clientX - rect.left) / rect.width) * ROOM_W;
    const cy = ((e.clientY - rect.top) / rect.height) * ROOM_D;
    tryPlace(cx, cy);
  };

  const example = () => {
    const preset: Omit<Placed, "uid">[] = [
      { type: "tv", x: 1.6, y: 0.1, rot: false },
      { type: "coffee", x: 1.95, y: 1.6, rot: false },
      { type: "sofa", x: 1.5, y: 2.7, rot: false },
      { type: "chair", x: 0.3, y: 2.6, rot: false },
      { type: "shelf", x: 4.5, y: 0.3, rot: true },
      { type: "plant", x: 0.2, y: 0.2, rot: false },
    ];
    setPlaced(preset.map((p) => ({ ...p, uid: uidRef.current++ })));
    setMsg(null);
  };

  const selDef = PIECES.find((d) => d.id === selType) ?? PIECES[0]!;
  const gridLines = [];
  for (let i = 1; i < ROOM_W; i++) gridLines.push(
    <line key={`v${i}`} x1={i} y1={0} x2={i} y2={ROOM_D} stroke="var(--border)" strokeWidth={0.025} />);
  for (let i = 1; i < ROOM_D; i++) gridLines.push(
    <line key={`h${i}`} x1={0} y1={i} x2={ROOM_W} y2={i} stroke="var(--border)" strokeWidth={0.025} />);

  return (
    <StationShell icon={<Sofa className="h-5 w-5" />}
      title={L(lang, "محطة الفرش — وزّع الأثاث بمقاسات حقيقية", "Furniture Station — Place Real-Sized Pieces")}>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang,
          "دي صالة ٥×٤ متر. اختار قطعة من تحت وبعدين اضغط على الأرضية مكان ما عايزها — واضغط على أي قطعة محطوطة عشان تشيلها. المقاسات حقيقية: الكنبة مترين والكرسي ٨٠ سم.",
          "This is a 5×4 m living room. Pick a piece below, then tap the floor where you want it — and tap a placed piece to remove it. Sizes are real: the sofa is 2 m, the armchair 80 cm.")}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group"
        aria-label={L(lang, "اختيار قطعة الأثاث", "Choose a furniture piece")}>
        {PIECES.map((p) => (
          <button key={p.id} type="button" aria-pressed={selType === p.id}
            onClick={() => setSelType(p.id)}
            className="flex min-h-10 items-center gap-1.5 rounded-full border-2 px-3 text-sm font-bold"
            style={{
              borderColor: selType === p.id ? p.color : "var(--border)",
              background: selType === p.id ? "var(--accent-soft)" : "var(--bg)",
              color: "var(--text)",
            }}>
            <span style={{ color: p.color }}>{p.icon}</span>
            {L(lang, p.ar, p.en)}
            <span className="text-[11px] text-dim" dir="ltr">{`${p.w}×${p.d}`}</span>
          </button>
        ))}
        <button type="button" aria-pressed={rot} onClick={() => setRot(!rot)}
          className="flex min-h-10 items-center gap-1.5 rounded-full border-2 px-3 text-sm font-bold"
          style={{
            borderColor: rot ? "var(--accent)" : "var(--border)",
            background: rot ? "var(--accent-soft)" : "var(--bg)",
            color: "var(--text)",
          }}>
          <RotateCw className="h-4 w-4" />
          {L(lang, "دوّر القطعة", "Rotate piece")}
        </button>
      </div>

      <div className="mt-3 rounded-2xl border border-line bg-bg p-2">
        <svg ref={svgRef} viewBox={`0 0 ${ROOM_W} ${ROOM_D}`} className="w-full touch-manipulation"
          role="img" aria-label={L(lang, "أرضية الصالة — اضغط لوضع الأثاث", "Living-room floor — tap to place furniture")}
          onClick={onTapFloor} style={{ cursor: "crosshair" }}>
          {gridLines}
          <rect x={0.03} y={0.03} width={ROOM_W - 0.06} height={ROOM_D - 0.06} fill="none"
            stroke="var(--text)" strokeWidth={0.06} />
          {placed.map((p) => {
            const { w, d, def } = pieceDims(p);
            return (
              <g key={p.uid} style={{ cursor: "pointer" }}
                onClick={(e) => {
                  e.stopPropagation();
                  setPlaced((ps) => ps.filter((q) => q.uid !== p.uid));
                }}>
                <rect x={p.x + 0.02} y={p.y + 0.02} width={w - 0.04} height={d - 0.04}
                  rx={0.08} fill={def.color} fillOpacity={0.8} stroke={def.color} strokeWidth={0.03} />
                {w >= 0.75 && d >= 0.35 && (
                  <text x={p.x + w / 2} y={p.y + d / 2 + 0.09} textAnchor="middle"
                    fontSize={0.24} fontWeight={800} fill="#ffffff">
                    {L(lang, def.ar, def.en)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        <p className="px-1 pb-1 text-center text-xs font-bold text-dim">
          {L(lang,
            `هتحط: ${selDef.ar} (${rot ? selDef.d : selDef.w}×${rot ? selDef.w : selDef.d} م) — اضغط على الأرضية`,
            `Placing: ${selDef.en} (${rot ? selDef.d : selDef.w}×${rot ? selDef.w : selDef.d} m) — tap the floor`)}
        </p>
      </div>

      {msg && (
        <p className="pop-in mt-2 rounded-2xl px-3 py-2.5 text-sm font-bold" role="alert"
          style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>{msg}</p>
      )}

      <div className="mt-3 grid grid-cols-3 gap-2">
        <StatCard label={L(lang, "قطع محطوطة", "Pieces placed")} value={fmtNum(lang, placed.length)} />
        <StatCard label={L(lang, "تغطية الأرضية", "Floor coverage")} value={fmtPct(lang, coverage)}
          color={coverage > 50 ? "var(--bad)" : coverage > 0 ? "var(--good)" : undefined} />
        <StatCard label={L(lang, "مساحة فاضية للمشي", "Free walking space")}
          value={fmtM2(lang, ROOM_W * ROOM_D * (1 - coverage / 100))} />
      </div>

      <p className="mt-3 rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed" role="status"
        style={{
          background: success ? "var(--good-soft)" : coverage > 50 ? "var(--bad-soft)" : "var(--accent-soft)",
          color: success ? "var(--good)" : coverage > 50 ? "var(--bad)" : "var(--accent)",
        }}>
        {coverage > 50
          ? L(lang,
              "الصالة اتخنقت! التغطية فوق ٥٠٪ يعني مفيش مكان تمشي فيه — شيل قطع أو بدّلها بأصغر.",
              "The room is choking! Coverage above 50% leaves no room to walk — remove pieces or swap in smaller ones.")
          : success
            ? L(lang,
                "فرش متوازن! قطع كفاية للراحة ولسه فيه مساحة فاضية للحركة — ده سر التصميم الشاطر.",
                "Balanced furnishing! Enough pieces for comfort with free space left to move — that is the secret of good design.")
            : L(lang,
                "كمّل فرش: محتاج ٥ قطع على الأقل والتغطية تفضل ٥٠٪ أو أقل.",
                "Keep furnishing: you need at least 5 pieces with coverage at 50% or less.")}
      </p>

      <div className="mt-3 flex gap-2">
        <button type="button" onClick={example}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-3 font-display text-sm font-bold text-white">
          <Sofa className="h-4 w-4" /> {L(lang, "جرّب توزيعة جاهزة", "Try a ready layout")}
        </button>
        <button type="button" onClick={() => { setPlaced([]); setMsg(null); }}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-bg px-3 font-display text-sm font-bold text-ink">
          <Trash2 className="h-4 w-4" /> {L(lang, "فضّي الصالة", "Empty the room")}
        </button>
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3 — area & cost: total = area × price per m², split into
// structure / finishing / plumbing & electric / fees, plus the
// monthly saving that reaches the total in a chosen horizon.
// Prices are editable teaching examples, clearly labelled as such.
// ------------------------------------------------------------------
const FINISH_LEVELS = [
  { id: "eco", ar: "تشطيب اقتصادي", en: "Economy finish", price: 9000 },
  { id: "mid", ar: "تشطيب متوسط", en: "Mid-range finish", price: 14000 },
  { id: "lux", ar: "تشطيب فاخر", en: "Luxury finish", price: 22000 },
];
const COST_PARTS = [
  { ar: "هيكل خرساني وحوائط", en: "Concrete structure & walls", pct: 45, color: "#0e6b5c" },
  { ar: "تشطيبات (دهانات وأرضيات)", en: "Finishing (paint & floors)", pct: 35, color: "#c97b12" },
  { ar: "سباكة وكهرباء", en: "Plumbing & electric", pct: 12, color: "#2471a3" },
  { ar: "تراخيص ومصروفات", en: "Permits & fees", pct: 8, color: "#7c4dbd" },
];

function CostStation({ lang, onDone }: { lang: Lang; onDone: () => void }) {
  const [area, setArea] = useState(120);
  const [price, setPrice] = useState(14000);
  const [years, setYears] = useState(8);
  const total = area * price;
  const monthly = total / (years * 12);
  const success = area >= 100 && total <= 1_400_000;
  useEffect(() => { if (success) onDone(); }, [success, onDone]);

  return (
    <StationShell icon={<Calculator className="h-5 w-5" />}
      title={L(lang, "محطة المساحة والتكلفة — الشقة هتكلّف كام؟", "Area & Cost Station — What Will It Cost?")}>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang,
          "المعادلة اللي بيستخدمها كل مهندس: التكلفة = المساحة × سعر المتر. اختار مستوى التشطيب وعدّل الأرقام وشوف التكلفة بتتوزع إزاي، ولو هتحوّش لها هتحتاج كام كل شهر.",
          "The formula every engineer uses: cost = area × price per square metre. Pick a finishing level, adjust the numbers, see how the cost splits, and how much you'd save monthly to afford it.")}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group"
        aria-label={L(lang, "مستوى التشطيب", "Finishing level")}>
        {FINISH_LEVELS.map((f) => (
          <button key={f.id} type="button" aria-pressed={price === f.price}
            onClick={() => setPrice(f.price)}
            className="min-h-10 rounded-full border-2 px-3 text-sm font-bold"
            style={{
              borderColor: price === f.price ? "var(--accent)" : "var(--border)",
              background: price === f.price ? "var(--accent-soft)" : "var(--bg)",
              color: "var(--text)",
            }}>
            {L(lang, f.ar, f.en)}
            <span className="ms-1.5 text-[11px] text-dim">{fmtEGP(lang, f.price)}/{L(lang, "م²", "m²")}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-3">
        <SliderRow label={L(lang, "مساحة الشقة", "Apartment area")} value={fmtM2(lang, area)}
          min={60} max={250} step={5} val={area} set={setArea}
          ariaLabel={L(lang, "مساحة الشقة بالمتر المربع", "Apartment area in square metres")} />
        <SliderRow label={L(lang, "سعر المتر (قابل للتعديل)", "Price per m² (editable)")}
          value={`${fmtEGP(lang, price)}/${L(lang, "م²", "m²")}`}
          min={6000} max={35000} step={500} val={price} set={setPrice}
          ariaLabel={L(lang, "سعر المتر بالجنيه", "Price per square metre in pounds")} />
        <SliderRow label={L(lang, "هتحوّش على كام سنة؟", "Saving over how many years?")}
          value={L(lang, `${fmtNum(lang, years)} سنة`, `${years} years`)}
          min={3} max={15} step={1} val={years} set={setYears}
          ariaLabel={L(lang, "عدد سنوات الادخار", "Years of saving")} />
      </div>

      <div className="mt-3 overflow-hidden rounded-full" role="img"
        aria-label={L(lang, "توزيع التكلفة", "Cost breakdown")}>
        <div className="flex h-5 w-full">
          {COST_PARTS.map((p) => (
            <div key={p.en} style={{ width: `${p.pct}%`, background: p.color }} />
          ))}
        </div>
      </div>
      <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
        {COST_PARTS.map((p) => (
          <li key={p.en} className="flex items-center gap-2 text-sm font-bold text-ink">
            <span className="h-3 w-3 shrink-0 rounded" style={{ background: p.color }} />
            <span className="flex-1">{L(lang, p.ar, p.en)} ({fmtPct(lang, p.pct)})</span>
            <span className="text-dim">{fmtEGP(lang, (total * p.pct) / 100)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatCard label={L(lang, "التكلفة الإجمالية", "Total cost")} value={fmtEGP(lang, total)}
          color={success ? "var(--good)" : undefined} />
        <StatCard label={L(lang, "ادخار شهري مطلوب", "Monthly saving needed")} value={fmtEGP(lang, monthly)} />
      </div>

      <p className="mt-3 rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed" role="status"
        style={{
          background: success ? "var(--good-soft)" : "var(--accent-soft)",
          color: success ? "var(--good)" : "var(--accent)",
        }}>
        {success
          ? L(lang,
              `برافو! شقة ${fmtM2(lang, area)} بـ${fmtEGP(lang, total)} — جوه الميزانية. ولو حوّشت ${fmtEGP(lang, monthly)} كل شهر هتوصلها في ${fmtNum(lang, years)} سنة.`,
              `Well done! A ${fmtM2(lang, area)} apartment for ${fmtEGP(lang, total)} — within budget. Saving ${fmtEGP(lang, monthly)} a month reaches it in ${years} years.`)
          : area < 100
            ? L(lang,
                "المساحة أقل من ١٠٠ م² — كبّرها شوية وحافظ على التكلفة تحت ١٬٤٠٠٬٠٠٠ جنيه.",
                "The area is under 100 m² — grow it a little while keeping the cost under 1,400,000 EGP.")
            : L(lang,
                "التكلفة عدّت الميزانية — جرّب تشطيبًا اقتصاديًا أو قلّل سعر المتر أو المساحة.",
                "The cost is over budget — try an economy finish, or lower the price per metre or the area.")}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang,
          "الأسعار دي أمثلة تعليمية قابلة للتعديل بالمنزلق — أسعار البناء الحقيقية بتتغير حسب المدينة والوقت والخامات.",
          "These prices are editable teaching examples — real building prices vary by city, time and materials.")}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 4 — sunlight & orientation. Egypt sits in the northern
// hemisphere: east rooms get gentle morning sun, south rooms get
// winter sun, west rooms bake through the hot afternoon, north
// rooms stay cool with steady light (great for a study).
// ------------------------------------------------------------------
type Dir = "N" | "E" | "S" | "W";
const DIRS: { id: Dir; ar: string; en: string; shortAr: string }[] = [
  { id: "N", ar: "شمال", en: "North", shortAr: "ش" },
  { id: "E", ar: "شرق", en: "East", shortAr: "ق" },
  { id: "S", ar: "جنوب", en: "South", shortAr: "ج" },
  { id: "W", ar: "غرب", en: "West", shortAr: "غ" },
];
interface SunRoom {
  id: string; ar: string; en: string;
  score: Record<Dir, number>;
  whyAr: string; whyEn: string;
}
const SUN_ROOMS: SunRoom[] = [
  {
    id: "living", ar: "الصالة", en: "Living room",
    score: { S: 1, E: 0.9, W: 0.6, N: 0.4 },
    whyAr: "الصالة بتحب شمس الجنوب والشرق: نور دافئ طول اليوم من غير سخونية العصر.",
    whyEn: "The living room loves south and east sun: warm light all day without afternoon heat.",
  },
  {
    id: "bedroom", ar: "غرفة النوم", en: "Bedroom",
    score: { E: 1, S: 0.8, N: 0.6, W: 0.3 },
    whyAr: "غرفة النوم شرقًا تصحى على شمس الصبح الخفيفة وتبقى باردة بالليل — الغرب بيخزن حرارة العصر.",
    whyEn: "An east bedroom wakes to gentle morning sun and stays cool at night — west stores the afternoon heat.",
  },
  {
    id: "kitchen", ar: "المطبخ", en: "Kitchen",
    score: { E: 0.9, N: 0.8, S: 0.6, W: 0.4 },
    whyAr: "المطبخ بيولّع حرارة لوحده، فالشرق والشمال أريح له من شمس الغرب السخنة.",
    whyEn: "The kitchen makes its own heat, so east and north suit it better than hot west sun.",
  },
  {
    id: "study", ar: "المكتب", en: "Study",
    score: { N: 1, E: 0.8, S: 0.5, W: 0.4 },
    whyAr: "المكتب شمالًا بياخد نور ثابت من غير وهج مباشر على الشاشة والكتب.",
    whyEn: "A north study gets steady light with no direct glare on the screen and books.",
  },
];

function SunStation({ lang, onDone }: { lang: Lang; onDone: () => void }) {
  const [dirs, setDirs] = useState<Record<string, Dir>>({
    living: "S", bedroom: "W", kitchen: "W", study: "N",
  });
  const score = Math.round(
    SUN_ROOMS.reduce((s, r) => s + (r.score[dirs[r.id] ?? "N"] * 25), 0));
  const success = score >= 85;
  useEffect(() => { if (success) onDone(); }, [success, onDone]);

  return (
    <StationShell icon={<Sun className="h-5 w-5" />}
      title={L(lang, "محطة الشمس والاتجاهات — كل غرفة تطل على فين؟", "Sun & Directions Station — Which Way Should Each Room Face?")}>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang,
          "مصر في نصف الكرة الشمالي: الشرق شمسه خفيفة الصبح، والجنوب بيدفّي في الشتاء، والغرب بيبقى نار العصر، والشمال بارد ونوره ثابت. وجّه كل غرفة وشوف درجة الراحة.",
          "Egypt is in the northern hemisphere: east sun is gentle in the morning, south warms in winter, west bakes in the afternoon, and north stays cool with steady light. Orient each room and watch the comfort score.")}
      </p>

      <div className="mt-3 flex items-center gap-3">
        <svg viewBox="0 0 100 100" className="h-24 w-24 shrink-0" role="img"
          aria-label={L(lang, "بوصلة الاتجاهات ومسار الشمس", "Compass and the sun's path")}>
          <circle cx={50} cy={50} r={34} fill="var(--accent-soft)" stroke="var(--border)" />
          <path d="M 16 62 A 38 38 0 0 1 84 62" fill="none" stroke="var(--gold)"
            strokeWidth={2.5} strokeDasharray="4 3" />
          <circle cx={16} cy={62} r={5} fill="var(--gold)" />
          <circle cx={84} cy={62} r={5} fill="#c93a3a" />
          <text x={50} y={14} textAnchor="middle" fontSize={11} fontWeight={900} fill="var(--text)">
            {L(lang, "ش", "N")}
          </text>
          <text x={50} y={95} textAnchor="middle" fontSize={11} fontWeight={900} fill="var(--text)">
            {L(lang, "ج", "S")}
          </text>
          <text x={93} y={54} textAnchor="middle" fontSize={11} fontWeight={900} fill="var(--text)">
            {L(lang, "ق", "E")}
          </text>
          <text x={7} y={54} textAnchor="middle" fontSize={11} fontWeight={900} fill="var(--text)">
            {L(lang, "غ", "W")}
          </text>
          <polygon points="50,38 55,50 50,62 45,50" fill="var(--accent)" />
        </svg>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink">
            {L(lang, "درجة الراحة الشمسية", "Sunlight comfort score")}
          </p>
          <p className="font-display text-3xl font-black"
            style={{ color: success ? "var(--good)" : "var(--accent)" }}>
            {fmtNum(lang, score)}<span className="text-base text-dim">/{fmtNum(lang, 100)}</span>
          </p>
          <div className="mt-1 h-2.5 rounded-full" style={{ background: "var(--surface-2)" }}>
            <div className="h-2.5 rounded-full transition-all duration-500"
              style={{ width: `${score}%`, background: success ? "var(--good)" : "var(--accent)" }} />
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-dim">
            {L(lang,
              "الشمس بتطلع من الشرق (ق) وتغرب في الغرب (غ) — وغرب العصر هو الأسخن.",
              "The sun rises in the east (E) and sets in the west (W) — and afternoon west is the hottest.")}
          </p>
        </div>
      </div>

      <div className="mt-3 grid gap-2.5">
        {SUN_ROOMS.map((r) => {
          const cur = dirs[r.id] ?? "N";
          const roomScore = Math.round(r.score[cur] * 25);
          return (
            <div key={r.id} className="rounded-2xl border border-line bg-bg p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-ink">{L(lang, r.ar, r.en)}</span>
                <span className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                  style={{
                    background: roomScore >= 20 ? "var(--good-soft)" : roomScore >= 13 ? "var(--gold-soft)" : "var(--bad-soft)",
                    color: roomScore >= 20 ? "var(--good)" : roomScore >= 13 ? "var(--gold)" : "var(--bad)",
                  }}>
                  {fmtNum(lang, roomScore)}/{fmtNum(lang, 25)}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-1.5" role="group"
                aria-label={L(lang, `اتجاه ${r.ar}`, `${r.en} direction`)}>
                {DIRS.map((d) => (
                  <button key={d.id} type="button" aria-pressed={cur === d.id}
                    onClick={() => setDirs((prev) => ({ ...prev, [r.id]: d.id }))}
                    className="min-h-10 rounded-xl border-2 text-sm font-bold"
                    style={{
                      borderColor: cur === d.id ? "var(--accent)" : "var(--border)",
                      background: cur === d.id ? "var(--accent-soft)" : "var(--surface)",
                      color: "var(--text)",
                    }}>
                    {L(lang, d.ar, d.en)}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-dim">{L(lang, r.whyAr, r.whyEn)}</p>
            </div>
          );
        })}
      </div>

      <p className="mt-3 rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed" role="status"
        style={{
          background: success ? "var(--good-soft)" : "var(--accent-soft)",
          color: success ? "var(--good)" : "var(--accent)",
        }}>
        {success
          ? L(lang,
              "توجيه عبقري! كل غرفة واخدة الشمس اللي تناسبها — الشقة هتبقى منوّرة وباردة وتوفّر كهرباء التكييف.",
              "Brilliant orientation! Every room gets the sun that suits it — the apartment stays bright and cool and saves air-conditioning power.")
          : L(lang,
              "لسه فيه غرف بتتعب من الشمس — جرّب تبعد غرفة النوم والمطبخ عن الغرب، وخلّي المكتب شمالًا.",
              "Some rooms still suffer from the sun — try moving the bedroom and kitchen away from the west, and keep the study north.")}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards + final quiz.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bAr: string; bEn: string }[] = [
  {
    ar: "مقياس الرسم: الخريطة المصغّرة",
    en: "Drawing scale: the shrunken map",
    bAr: "المهندس مايقدرش يرسم شقة ١٢ متر على ورقة، فبيصغّرها بمقياس رسم: ١:٥٠ يعني كل ١ سم على الورقة = ٥٠ سم في الحقيقة، فحيطة ٤ متر تترسم ٨ سم. المقياس بيخلّي كل المقاسات متناسبة، وتقدر تقيس أي حاجة بالمسطرة وتعرف مقاسها الحقيقي.",
    bEn: "An architect can't draw a 12-metre apartment on paper, so they shrink it by a scale: 1:50 means every 1 cm on paper = 50 cm in reality, so a 4 m wall draws as 8 cm. The scale keeps every size proportional, and you can measure anything with a ruler to know its real size.",
  },
  {
    ar: "المساحة: الطول × العرض",
    en: "Area: length × width",
    bAr: "مساحة أي غرفة مستطيلة = طولها × عرضها: غرفة ٤×٣ متر مساحتها ١٢ م². مساحة الشقة كلها مجموع الغرف + الممرات والحوائط، وعشان كده شقة ١٢٠ م² غرفها الصافية أقل من ١٢٠. ولما تشتري، اسأل دايمًا: دي مساحة صافية ولا شاملة المناور والسلّم؟",
    bEn: "A rectangular room's area = length × width: a 4×3 m room is 12 m². The whole apartment is the rooms plus corridors and walls, so a 120 m² apartment's net rooms are less than 120. When buying, always ask: is that net area, or does it include shafts and stairs?",
  },
  {
    ar: "التهوية والإضاءة الطبيعية",
    en: "Ventilation & natural light",
    bAr: "أحلى تهوية لما الشبابيك تبقى على جهتين متقابلتين، فالهوا يدخل من جهة ويخرج من التانية ويجدّد هوا الشقة كلها. والغرف اللي مالهاش شباك (حمام داخلي مثلًا) محتاجة شفاط. النور الطبيعي بيوفّر كهرباء وبيخلي المكان يبان أكبر.",
    bEn: "The best ventilation comes from windows on opposite sides, so air enters one side and leaves the other, refreshing the whole apartment. Windowless rooms (an inner bathroom, say) need an extractor fan. Natural light saves electricity and makes a place feel bigger.",
  },
  {
    ar: "تجميع الفراغات الرطبة",
    en: "Grouping the wet rooms",
    bAr: "المطبخ والحمام اسمهم «فراغات رطبة» عشان فيهم مواسير مياه وصرف. المهندس الشاطر بيقرّبهم من بعض أو يخليهم على حيطة واحدة، فالمواسير تقصر والتكلفة تقل والصيانة تبقى أسهل. وبعيد عنهم منطقة النوم الهادية، وقريب من الباب منطقة الضيوف.",
    bEn: "The kitchen and bathroom are 'wet rooms' because of their water and drain pipes. A smart architect puts them close together or on one wall, so pipes are shorter, cost drops and maintenance is easier. The quiet sleeping zone goes far from them, and the guest zone near the door.",
  },
  {
    ar: "ممرات الحركة: ٩٠ سم على الأقل",
    en: "Walking paths: at least 90 cm",
    bAr: "عشان تمشي براحتك بين الأثاث، سيب ممر ٩٠ سم على الأقل، وقدام الكنبة أو السرير متر تقريبًا. لو الأثاث غطّى أكتر من نص الأرضية، الغرفة هتبقى مخنوقة مهما كانت كبيرة. قيس قبل ما تشتري: كنبة مترين مش هتدخل حيطة متر و٨٠.",
    bEn: "To walk comfortably between furniture, leave a path of at least 90 cm, and about a metre in front of the sofa or bed. If furniture covers more than half the floor, the room feels choked however big it is. Measure before buying: a 2 m sofa won't fit a 1.8 m wall.",
  },
  {
    ar: "التكلفة بالمتر والتشطيب",
    en: "Cost per metre & finishing",
    bAr: "تكلفة البناء بتتحسب بسعر المتر: شقة ١٠٠ م² بسعر ١٢٬٠٠٠ جنيه للمتر = ١٬٢٠٠٬٠٠٠ جنيه. والتشطيب هو اللي بيحرّك السعر أكتر حاجة: نفس الشقة بتشطيب اقتصادي أو فاخر ممكن فرقها يبقى مئات الآلاف. الهيكل الخرساني حوالي ٤٥٪ من التكلفة والتشطيبات ٣٥٪.",
    bEn: "Building cost is priced per square metre: a 100 m² apartment at 12,000 EGP per metre = 1,200,000 EGP. Finishing moves the price most: the same apartment in economy or luxury finish can differ by hundreds of thousands. The concrete structure is about 45% of the cost and finishing about 35%.",
  },
];

interface QuizQ {
  qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[];
  answer: number; whyAr: string; whyEn: string;
}
const QUIZ: QuizQ[] = [
  {
    qAr: "غرفة طولها ٤ متر وعرضها ٣ متر. مساحتها كام؟",
    qEn: "A room is 4 m long and 3 m wide. What is its area?",
    optsAr: ["٧ م²", "١٢ م²", "١٤ م²", "٢٤ م²"],
    optsEn: ["7 m²", "12 m²", "14 m²", "24 m²"],
    answer: 1,
    whyAr: "المساحة = الطول × العرض = ٤ × ٣ = ١٢ م².",
    whyEn: "Area = length × width = 4 × 3 = 12 m².",
  },
  {
    qAr: "مخطط مرسوم بمقياس ١:٥٠، وحيطة مرسومة ٦ سم على الورقة. طولها الحقيقي كام؟",
    qEn: "A plan is drawn at 1:50 scale, and a wall measures 6 cm on paper. Its real length is…",
    optsAr: ["٥٠ سم", "١ متر", "٣ متر", "٦ متر"],
    optsEn: ["50 cm", "1 m", "3 m", "6 m"],
    answer: 2,
    whyAr: "كل ١ سم على الورقة = ٥٠ سم حقيقي، فـ٦ × ٥٠ = ٣٠٠ سم = ٣ متر.",
    whyEn: "Each 1 cm on paper = 50 real cm, so 6 × 50 = 300 cm = 3 m.",
  },
  {
    qAr: "أحسن اتجاه لغرفة النوم في مصر عشان تصحى على نور خفيف وتنام في برودة؟",
    qEn: "The best direction for a bedroom in Egypt, to wake to soft light and sleep cool?",
    optsAr: ["الغرب", "الشرق", "الجنوب الغربي", "مفيش فرق"],
    optsEn: ["West", "East", "South-west", "No difference"],
    answer: 1,
    whyAr: "الشرق شمسه الصبح خفيفة والغرفة بتبرد على بالليل، أما الغرب بيخزن حرارة العصر السخنة.",
    whyEn: "East sun is gentle in the morning and the room cools by night, while west stores the hot afternoon heat.",
  },
  {
    qAr: "شقة ١٠٠ م² وسعر متر البناء ١٢٬٠٠٠ جنيه. التكلفة الإجمالية كام؟",
    qEn: "An apartment is 100 m² and building costs 12,000 EGP per m². The total cost is…",
    optsAr: ["١٢٠٬٠٠٠ جنيه", "٦٠٠٬٠٠٠ جنيه", "١٬٢٠٠٬٠٠٠ جنيه", "١٢٬٠٠٠٬٠٠٠ جنيه"],
    optsEn: ["120,000 EGP", "600,000 EGP", "1,200,000 EGP", "12,000,000 EGP"],
    answer: 2,
    whyAr: "التكلفة = المساحة × سعر المتر = ١٠٠ × ١٢٬٠٠٠ = ١٬٢٠٠٬٠٠٠ جنيه.",
    whyEn: "Cost = area × price per metre = 100 × 12,000 = 1,200,000 EGP.",
  },
  {
    qAr: "ليه المهندس بيقرّب المطبخ والحمام من بعض في المخطط؟",
    qEn: "Why does an architect place the kitchen and bathroom close together?",
    optsAr: ["عشان الشكل أحلى", "عشان مواسير المياه والصرف تقصر وتكلفتها تقل", "عشان صوت المياه يبقى أعلى", "مفيش سبب"],
    optsEn: ["For a prettier look", "So water and drain pipes are shorter and cheaper", "So the water sounds louder", "No reason"],
    answer: 1,
    whyAr: "الفراغات الرطبة بتتجمّع على مواسير واحدة قصيرة، فالتكلفة والصيانة بيقلّوا.",
    whyEn: "Wet rooms share short pipe runs, so cost and maintenance both drop.",
  },
  {
    qAr: "كنبة طولها مترين، والحيطة اللي هتتحط عليها طولها ١٫٨ متر. هتنفع؟",
    qEn: "A sofa is 2 m long and the wall for it is 1.8 m. Will it fit?",
    optsAr: ["أيوه، هتنفع بالضبط", "لأ، الكنبة أطول من الحيطة بـ٢٠ سم", "أيوه لو ضغطناها", "تنفع لو الحيطة خشب"],
    optsEn: ["Yes, exactly", "No, the sofa is 20 cm longer than the wall", "Yes if we squeeze it", "Yes if the wall is wood"],
    answer: 1,
    whyAr: "٢ متر أكبر من ١٫٨ متر — قيس قبل ما تشتري دايمًا.",
    whyEn: "2 m is bigger than 1.8 m — always measure before buying.",
  },
  {
    qAr: "أحسن تهوية طبيعية للشقة بتحصل لما الشبابيك تبقى…",
    qEn: "The best natural ventilation happens when windows are…",
    optsAr: ["كلها على جهة واحدة", "على جهتين متقابلتين", "من غير شبابيك خالص", "في السقف بس"],
    optsEn: ["All on one side", "On two opposite sides", "No windows at all", "Only in the ceiling"],
    answer: 1,
    whyAr: "الهوا بيدخل من جهة ويخرج من اللي قصادها فيجدّد هوا الشقة كلها.",
    whyEn: "Air enters one side and leaves the opposite one, refreshing the whole apartment.",
  },
  {
    qAr: "عشان تمشي براحتك بين قطع الأثاث، الممر المفروض يبقى على الأقل…",
    qEn: "To walk comfortably between furniture, the path should be at least…",
    optsAr: ["٣٠ سم", "٥٠ سم", "٩٠ سم", "٣ متر"],
    optsEn: ["30 cm", "50 cm", "90 cm", "3 m"],
    answer: 2,
    whyAr: "٩٠ سم ممر مريح لشخص يعدّي، وأقل من كده هتخبط في الأثاث كل مرة.",
    whyEn: "90 cm is a comfortable path for one person; less and you'll bump into furniture every time.",
  },
];

function FinalQuiz({ lang, token, onScore }: {
  lang: Lang; token: string | null; onScore: (score: number) => void;
}) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef(Date.now());
  const done = started && idx >= QUIZ.length;
  const q = QUIZ[idx];

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({
        token: token ?? "",
        kind: "homedesign",
        correct: args.correct,
        total: QUIZ.length,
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
    setIdx(0); setPicked(null); setScore(0); setAwarded(null);
    startedRef.current = Date.now();
    setStarted(true);
  };
  const pick = (i: number) => {
    if (picked !== null || !q) return;
    setPicked(i);
    if (i === q.answer) setScore((s) => s + 1);
  };
  const next = () => {
    const nextIdx = idx + 1;
    setPicked(null);
    setIdx(nextIdx);
    if (nextIdx >= QUIZ.length) {
      onScore(score);
      if (token) {
        const dur = Math.max(10, Math.round((Date.now() - startedRef.current) / 1000));
        recordM.mutate({ correct: score, durationSec: dur });
      }
    }
  };

  return (
    <StationShell icon={<GraduationCap className="h-5 w-5" />}
      title={L(lang, "الاختبار الختامي", "Final Quiz")}>
      {started && !done && (
        <p className="mt-1 text-sm font-bold text-dim">
          {fmtNum(lang, idx + 1)}/{fmtNum(lang, QUIZ.length)}
        </p>
      )}
      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang,
              "٨ أسئلة عن المخططات والمساحات والاتجاهات والتكلفة — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on plans, areas, directions and cost — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Home className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}
      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">
            {L(lang, q.qAr, q.qEn)}
          </p>
          <div className="mt-3 grid gap-2">
            {(lang === "ar" ? q.optsAr : q.optsEn).map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button key={`${opt}-${i}`} type="button"
                  onClick={() => pick(i)} disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor: picked !== null && isAnswer ? "var(--good)"
                      : isPicked ? "var(--bad)" : "var(--border)",
                    background: picked !== null && isAnswer ? "var(--good-soft)"
                      : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  <span dir="auto" className="inline-block">{opt}</span>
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
          {picked !== null && (
            <div className="pop-in mt-3">
              <p className="rounded-2xl bg-accentsoft px-3 py-2.5 text-sm leading-relaxed text-accent">
                {L(lang, q.whyAr, q.whyEn)}
              </p>
              <button type="button" onClick={next}
                className="mt-2.5 flex min-h-12 w-full items-center justify-center rounded-2xl bg-accent px-4 font-display font-bold text-white">
                {idx + 1 >= QUIZ.length
                  ? L(lang, "شوف النتيجة", "See the result")
                  : L(lang, "السؤال اللي بعده", "Next question")}
              </button>
            </div>
          )}
        </div>
      )}
      {done && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang,
              `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, QUIZ.length)}`,
              `You scored ${score} of ${QUIZ.length}`)}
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
export function HomeDesignScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<HomeStore>(() => loadStore());
  const [openCard, setOpenCard] = useState<number | null>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);
  const update = (fn: (s: HomeStore) => HomeStore) => {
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
          <Home className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "ورشة تصميم منزل", "Home Design Workshop")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang,
              "صمّم شقتك زي المهندسين: ارسم المخطط بالمتر ووزّع الغرف، فرّش الصالة بأثاث بمقاسات حقيقية من غير ما تخنقها، احسب التكلفة بسعر المتر ومستوى التشطيب، ووجّه كل غرفة للشمس اللي تناسبها. خلّص التحديات الستة واكسب شارة «مهندس التصميم».",
              "Design your apartment like an architect: draw the plan in metres and lay out the rooms, furnish the living room with real-sized pieces without choking it, compute the cost by price per metre and finishing level, and face each room toward the sun that suits it. Finish all six challenges and earn the “Design Engineer” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Target className="h-4 w-4 shrink-0 text-accent" />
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
                "شارة «مهندس التصميم» — خلّصت التحديات الستة كلها!",
                "The “Design Engineer” badge — you finished all six challenges!")}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><DraftingCompass className="h-3.5 w-3.5" /> {L(lang, "المخطط بالمتر", "Plan in metres")}</span>
            <span className="flex items-center gap-1"><Sofa className="h-3.5 w-3.5" /> {L(lang, "فرش الأثاث", "Furniture layout")}</span>
            <span className="flex items-center gap-1"><Calculator className="h-3.5 w-3.5" /> {L(lang, "المساحة والتكلفة", "Area & cost")}</span>
            <span className="flex items-center gap-1"><Sun className="h-3.5 w-3.5" /> {L(lang, "الشمس والاتجاهات", "Sun & directions")}</span>
          </p>
        </section>

        <PlanStation lang={lang}
          onDone={() => update((s) =>
            s.planDone ? s : { ...s, planDone: true })} />
        <FurnitureStation lang={lang}
          onDone={() => update((s) =>
            s.furnitureDone ? s : { ...s, furnitureDone: true })} />
        <CostStation lang={lang}
          onDone={() => update((s) =>
            s.costDone ? s : { ...s, costDone: true })} />
        <SunStation lang={lang}
          onDone={() => update((s) =>
            s.sunDone ? s : { ...s, sunDone: true })} />

        <StationShell icon={<BookOpen className="h-5 w-5" />}
          title={L(lang, "بطاقات التعلّم", "Learn Cards")}>
          <div className="mt-3 grid gap-2.5">
            {LEARN_CARDS.map((c, i) => {
              const read = store.cardsRead.includes(i);
              const open = openCard === i;
              return (
                <div key={c.en} className="rounded-2xl border border-line bg-bg">
                  <button type="button" aria-expanded={open}
                    onClick={() => {
                      setOpenCard(open ? null : i);
                      if (!read) update((s) =>
                        s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] });
                    }}
                    className="flex min-h-12 w-full items-center gap-2 px-3.5 py-2.5 text-start">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                      style={{
                        background: read ? "var(--good-soft)" : "var(--surface-2)",
                        color: read ? "var(--good)" : "var(--dim)",
                      }}>
                      {read ? <Check className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />}
                    </span>
                    <span className="flex-1 font-display text-sm font-bold text-ink">
                      {L(lang, c.ar, c.en)}
                    </span>
                  </button>
                  {open && (
                    <p className="pop-in px-3.5 pb-3.5 text-sm leading-relaxed text-dim">
                      {L(lang, c.bAr, c.bEn)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </StationShell>

        <FinalQuiz lang={lang} token={token}
          onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

        <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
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
                    {done ? <Check className="h-4 w-4" /> : <Target className="h-4 w-4" />}
                  </span>
                  <span className="flex-1 text-sm font-bold text-ink">{L(lang, c.ar, c.en)}</span>
                  <span className="shrink-0 font-display text-sm font-black text-dim" dir="ltr">
                    {lang === "ar" ? arDigits(c.progress(store)) : c.progress(store)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(lang,
                "المخططات والأسعار هنا تعليمية مبسّطة: البناء الحقيقي محتاج مهندس مرخّص وتراخيص ودراسة تربة وأسعار سوق محدّثة — ومتشتريش شقة أو أثاث من غير ما تقيس بنفسك وتتأكد من المساحة الصافية.",
                "The plans and prices here are simplified teaching models: real building needs a licensed engineer, permits, a soil study and current market prices — and never buy an apartment or furniture without measuring yourself and confirming the net area.")}
            </span>
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
            <Wallet className="h-3.5 w-3.5" />
            {L(lang,
              "نصيحة: جرّب تحسب تكلفة شقتك اللي صممتها في محطة المخطط بنفس مساحتها في محطة التكلفة.",
              "Tip: price the apartment you drew in the plan station using its own area in the cost station.")}
          </p>
        </section>
      </div>
    </main>
  );
}
