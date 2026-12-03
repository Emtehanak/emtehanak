// بناء الدوائر الكهربية — build-your-own electric circuits.
//
// A hands-on wiring board: the student picks a tool (battery, wire,
// lamp, resistor, switch, ammeter), taps two neighbouring nodes, and
// the component snaps in between them. The circuit is solved live
// with real physics — every component is stamped into a conductance
// matrix (the battery as its Norton equivalent with a small internal
// resistance, so a bare wire across it is a genuine short circuit),
// node voltages come out of a Gaussian elimination, and each part
// then reports its own voltage, current and power from Ohm's law.
// Lamps glow with a brightness proportional to the power they really
// dissipate, current dots flow along the conductors at a speed
// proportional to the current, an overloaded lamp burns out, and
// four small challenges (light a lamp, series, parallel, switch
// control) reward correct wiring. Everything is virtual: no real
// battery is ever shorted here.

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
BatteryCharging, Cable, Check, ChevronLeft, ChevronRight, CircuitBoard,
Eraser, Gauge, Lightbulb, Moon, MousePointerClick, RotateCcw, ShieldAlert,
Sparkles, Sun, ToggleLeft, Trash2, Trophy, Zap,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ---- board geometry: 4 × 3 nodes, components join orthogonal neighbours ----
const COLS = 4;
const ROWS = 3;
const NODE_COUNT = COLS * ROWS;
const nodePos = (i: number) => ({ x: 45 + (i % COLS) * 90, y: 45 + Math.floor(i / COLS) * 85 });
const adjacent = (a: number, b: number) => {
  const ax = a % COLS, ay = Math.floor(a / COLS), bx = b % COLS, by = Math.floor(b / COLS);
  return Math.abs(ax - bx) + Math.abs(ay - by) === 1;
};
const edgeKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

// ---- physics constants (school-lab values) ----
const WIRE_R = 0.05; // Ω — wires, closed switches and ammeters are near-ideal
const LAMP_R = 12; // Ω — the lamp's filament resistance
const LAMP_RATED_P = 3; // W — power at which the lamp shines at full brightness
const LAMP_BURN_P = 9; // W — past this the filament burns out
const BATT_INTERNAL_R = 0.5; // Ω — keeps short circuits finite but dramatic
const SHORT_A = 8; // A — battery current past this is a short circuit

type CompKind = "battery" | "wire" | "lamp" | "resistor" | "switch" | "ammeter";
interface Comp {
  id: number; kind: CompKind; a: number; b: number;
  volts: number; ohms: number; closed: boolean; burnt: boolean;
}
type Tool = CompKind | "select" | "erase";

const VOLT_STEPS = [1.5, 3, 4.5, 6, 9, 12];
const OHM_STEPS = [5, 10, 20, 47];

function resistanceOf(c: Comp): number | null {
  switch (c.kind) {
    case "wire": return WIRE_R;
    case "ammeter": return WIRE_R;
    case "switch": return c.closed ? WIRE_R : null;
    case "resistor": return c.ohms;
    case "lamp": return c.burnt ? null : LAMP_R;
    case "battery": return null;
  }
}

interface CompResult { volts: number; amps: number; watts: number; brightness: number }
interface Solution {
  nodeV: number[];
  byId: Map<number, CompResult>;
  batteryAmps: Map<number, number>;
  anyCurrent: number;
  shortCircuit: boolean;
}

function solveCircuit(comps: Comp[]): Solution {
  const G: number[][] = Array.from({ length: NODE_COUNT }, () => new Array<number>(NODE_COUNT).fill(0));
  const rhs = new Array<number>(NODE_COUNT).fill(0);
  const stamp = (a: number, b: number, g: number) => {
    G[a]![a]! += g; G[b]![b]! += g; G[a]![b]! -= g; G[b]![a]! -= g;
  };
  // A whisper of leakage to ground keeps floating sub-circuits solvable
  // without measurably changing any real voltage or current.
  for (let i = 0; i < NODE_COUNT; i++) G[i]![i]! += 1e-7;
  for (const c of comps) {
    if (c.kind === "battery") {
      const g = 1 / BATT_INTERNAL_R;
      stamp(c.a, c.b, g);
      rhs[c.a]! += c.volts * g;
      rhs[c.b]! -= c.volts * g;
    } else {
      const r = resistanceOf(c);
      if (r !== null) stamp(c.a, c.b, 1 / r);
    }
  }
  // Gaussian elimination with partial pivoting.
  const n = NODE_COUNT;
  const M = G.map((row, i) => [...row, rhs[i]!]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r]![col]!) > Math.abs(M[piv]![col]!)) piv = r;
    if (piv !== col) { const tmp = M[col]!; M[col] = M[piv]!; M[piv] = tmp; }
    const pv = M[col]![col]!;
    if (Math.abs(pv) < 1e-12) continue;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r]![col]! / pv;
      if (f === 0) continue;
      for (let k = col; k <= n; k++) M[r]![k]! -= f * M[col]![k]!;
    }
  }
  const nodeV = M.map((row, i) => (Math.abs(row[i]!) < 1e-12 ? 0 : row[n]! / row[i]!));

  const byId = new Map<number, CompResult>();
  const batteryAmps = new Map<number, number>();
  let anyCurrent = 0;
  let shortCircuit = false;
  for (const c of comps) {
    const dv = nodeV[c.a]! - nodeV[c.b]!;
    if (c.kind === "battery") {
      const g = 1 / BATT_INTERNAL_R;
      const delivered = c.volts * g - dv * g; // amps leaving the + terminal
      batteryAmps.set(c.id, delivered);
      byId.set(c.id, { volts: dv, amps: -delivered, watts: c.volts * delivered, brightness: 0 });
      if (delivered > SHORT_A) shortCircuit = true;
      anyCurrent = Math.max(anyCurrent, Math.abs(delivered));
    } else {
      const r = resistanceOf(c);
      const amps = r === null ? 0 : dv / r;
      const watts = Math.abs(dv * amps);
      byId.set(c.id, {
        volts: dv, amps, watts,
        brightness: c.kind === "lamp" ? Math.min(1, watts / LAMP_RATED_P) : 0,
      });
      anyCurrent = Math.max(anyCurrent, Math.abs(amps));
    }
  }
  return { nodeV, byId, batteryAmps, anyCurrent, shortCircuit };
}

// ---- challenges ----
const CHALLENGES: { id: string; ar: string; en: string; hintAr: string; hintEn: string }[] = [
  { id: "light", ar: "أشعل مصباحاً", en: "Light a lamp", hintAr: "دائرة مغلقة: بطارية وأسلاك ومصباح في حلقة واحدة", hintEn: "One closed loop: battery, wires and a lamp" },
  { id: "series", ar: "مصباحان على التوالي", en: "Two lamps in series", hintAr: "المصباحان في نفس الطريق — التيار نفسه يمر فيهما معاً", hintEn: "Both lamps on the same path — the same current flows through both" },
  { id: "parallel", ar: "مصباحان على التوازي", en: "Two lamps in parallel", hintAr: "لكل مصباح طريقه الخاص من البطارية — وكلاهما يضيء بقوة", hintEn: "Each lamp gets its own path from the battery — both shine brightly" },
  { id: "switch", ar: "تحكّم بمفتاح", en: "Control it with a switch", hintAr: "مفتاح مغلق في دائرة مضيئة — افتحه وأغلقه لتتحكم في المصباح", hintEn: "A closed switch in a lit circuit — open and close it to control the lamp" },
];

const STORE_KEY = "emtehanak.circuits.v1";
interface CircuitStore { comps: Comp[]; done: string[] }
function loadStore(): CircuitStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") {
      const p = parsed as { comps?: unknown; done?: unknown };
      const comps = Array.isArray(p.comps)
        ? p.comps.filter((c): c is Comp => !!c && typeof c === "object"
          && typeof (c as Comp).id === "number" && typeof (c as Comp).a === "number" && typeof (c as Comp).b === "number"
          && ["battery", "wire", "lamp", "resistor", "switch", "ammeter"].includes((c as Comp).kind))
        : [];
      return { comps, done: Array.isArray(p.done) ? p.done.filter((x): x is string => typeof x === "string") : [] };
    }
  } catch { /* private mode */ }
  return { comps: [], done: [] };
}
function saveStore(s: CircuitStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

const fmt = (x: number, digits = 2) => {
  if (!Number.isFinite(x)) return "0";
  const v = Math.abs(x) < 0.005 ? 0 : x;
  return Number(v.toFixed(digits)).toString();
};

let nextId = 1;
const mkComp = (kind: CompKind, a: number, b: number): Comp => ({
  id: nextId++, kind, a, b,
  volts: 9, ohms: 10, closed: true, burnt: false,
});

const PRESET_SIMPLE: [CompKind, number, number][] = [
  ["battery", 0, 1], ["wire", 1, 2], ["wire", 2, 3], ["switch", 3, 7],
  ["wire", 7, 11], ["lamp", 11, 10], ["wire", 10, 9], ["wire", 9, 8],
  ["wire", 8, 4], ["wire", 4, 0],
];
const PRESET_PARALLEL: [CompKind, number, number][] = [
  ["wire", 0, 1], ["battery", 1, 2], ["wire", 2, 3],
  ["wire", 0, 4], ["wire", 4, 8], ["wire", 3, 7], ["wire", 7, 11],
  ["wire", 4, 5], ["lamp", 5, 6], ["wire", 6, 7],
  ["wire", 8, 9], ["lamp", 9, 10], ["wire", 10, 11],
];

export function CircuitBuilderScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [initial] = useState(loadStore);
  const [comps, setComps] = useState<Comp[]>(initial.comps);
  const [done, setDone] = useState<string[]>(initial.done);
  const [tool, setTool] = useState<Tool>("battery");
  const [startNode, setStartNode] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => { saveStore({ comps, done }); }, [comps, done]);
  useEffect(() => {
    const maxId = comps.reduce((m, c) => Math.max(m, c.id), 0);
    if (nextId <= maxId) nextId = maxId + 1;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sol = useMemo(() => solveCircuit(comps), [comps]);
  const selected = comps.find((c) => c.id === selectedId) ?? null;
  const selRes = selected ? sol.byId.get(selected.id) : undefined;
  const batteries = comps.filter((c) => c.kind === "battery");
  const lamps = comps.filter((c) => c.kind === "lamp");
  const litLamps = lamps.filter((c) => (sol.byId.get(c.id)?.brightness ?? 0) >= 0.1);
  const mainBattery = batteries[0] ?? null;
  const mainAmps = mainBattery ? Math.abs(sol.batteryAmps.get(mainBattery.id) ?? 0) : 0;

  // A lamp pushed past its limit burns out — for real, until replaced.
  const burnKey = lamps.filter((c) => !c.burnt && (sol.byId.get(c.id)?.watts ?? 0) > LAMP_BURN_P).map((c) => c.id).join(",");
  useEffect(() => {
    if (!burnKey) return;
    const ids = burnKey.split(",").map(Number);
    setComps((prev) => prev.map((c) => (ids.includes(c.id) ? { ...c, burnt: true } : c)));
    setNotice(L(lang,
      "احترق المصباح! مرّ فيه تيار أكبر من طاقته — اضغط عليه واستبدله، أو قلّل جهد البطارية أو زوّد المقاومة.",
      "The lamp burned out! More power than it can take — tap it to replace it, lower the battery voltage, or add resistance."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [burnKey]);

  // Challenge detection from the live solution.
  const earnedNow = useMemo(() => {
    const got = new Set<string>();
    if (litLamps.length >= 1) got.add("light");
    const lampAmps = litLamps.map((c) => Math.abs(sol.byId.get(c.id)?.amps ?? 0));
    const lampVolts = litLamps.map((c) => Math.abs(sol.byId.get(c.id)?.volts ?? 0));
    if (litLamps.length >= 2 && lampAmps.length > 0) {
      const sameCurrent = Math.max(...lampAmps) - Math.min(...lampAmps) <= 0.05 * Math.max(...lampAmps);
      const battMatches = batteries.some((b) => Math.abs(Math.abs(sol.batteryAmps.get(b.id) ?? 0) - lampAmps[0]!) <= 0.06 * Math.max(lampAmps[0]!, 0.01));
      if (sameCurrent && battMatches) got.add("series");
      const maxLampV = Math.max(...lampVolts);
      const minLampV = Math.min(...lampVolts);
      const battStrong = batteries.some((b) => Math.abs(sol.batteryAmps.get(b.id) ?? 0) >= 1.45 * Math.max(...lampAmps));
      if (maxLampV > 0 && minLampV >= 0.85 * maxLampV && battStrong) got.add("parallel");
    }
    const switchWorks = comps.some((c) => c.kind === "switch" && c.closed && Math.abs(sol.byId.get(c.id)?.amps ?? 0) >= 0.05);
    if (switchWorks && litLamps.length >= 1) got.add("switch");
    return got;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sol, comps]);
  useEffect(() => {
    const fresh = [...earnedNow].filter((id) => !done.includes(id));
    if (fresh.length > 0) setDone((prev) => [...prev, ...fresh.filter((id) => !prev.includes(id))]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earnedNow]);

  // ---- interactions ----
  const patch = (id: number, p: Partial<Comp>) =>
    setComps((prev) => prev.map((c) => (c.id === id ? { ...c, ...p } : c)));

  const onNodeTap = (node: number) => {
    setNotice(null);
    if (tool === "select" || tool === "erase") { setStartNode(null); return; }
    if (startNode === null) { setStartNode(node); setSelectedId(null); return; }
    if (startNode === node) { setStartNode(null); return; }
    if (!adjacent(startNode, node)) {
      setNotice(L(lang, "الأجزاء بتتوصل بين نقطتين جنب بعض بس — اختر نقطة ملاصقة للنقطة المضيئة.", "Parts connect two neighbouring nodes only — pick a node right next to the glowing one."));
      setStartNode(node);
      return;
    }
    const key = edgeKey(startNode, node);
    const existing = comps.find((c) => edgeKey(c.a, c.b) === key);
    if (existing) {
      setSelectedId(existing.id);
      setStartNode(null);
      setNotice(L(lang, "المكان ده مشغول — اخترت لك الجزء اللي فيه: عدّله أو احذفه من اللوحة اللي تحت.", "That spot is taken — I selected the part for you: edit or delete it in the panel below."));
      return;
    }
    if (comps.length >= 22) {
      setNotice(L(lang, "اللوحة امتلأت — احذف جزءاً قبل إضافة المزيد.", "The board is full — delete a part before adding more."));
      setStartNode(null);
      return;
    }
    const comp = mkComp(tool, startNode, node);
    setComps((prev) => [...prev, comp]);
    setSelectedId(comp.id);
    setStartNode(node); // chain: the next part starts where this one ended
  };

  const onCompTap = (c: Comp) => {
    setNotice(null);
    setStartNode(null);
    if (tool === "erase") {
      setComps((prev) => prev.filter((x) => x.id !== c.id));
      if (selectedId === c.id) setSelectedId(null);
      return;
    }
    if (c.kind === "switch") {
      patch(c.id, { closed: !c.closed });
      setSelectedId(c.id);
      return;
    }
    setSelectedId(c.id);
  };

  const loadPreset = (preset: [CompKind, number, number][]) => {
    setComps(preset.map(([kind, a, b]) => mkComp(kind, a, b)));
    setSelectedId(null);
    setStartNode(null);
    setNotice(null);
  };

  const clearBoard = () => { setComps([]); setSelectedId(null); setStartNode(null); setNotice(null); };

  const cycleStep = (steps: number[], cur: number) => steps[(steps.indexOf(cur) + 1) % steps.length] ?? steps[0]!;

  // ---- SVG part drawing ----
  const drawComp = (c: Comp) => {
    const A = nodePos(c.a), B = nodePos(c.b);
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
    const len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
    const ux = (B.x - A.x) / len, uy = (B.y - A.y) / len;
    const nx = -uy, ny = ux;
    const res = sol.byId.get(c.id);
    const amps = res?.amps ?? 0;
    const isSel = selectedId === c.id;
    const stroke = "var(--text)";
    const common = { stroke, strokeWidth: 2.6, strokeLinecap: "round" as const, fill: "none" };
    let body: ReactNode = null;

    if (c.kind === "wire") {
      body = <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} {...common} />;
    } else if (c.kind === "battery") {
      const c1 = { x: mx - ux * 4, y: my - uy * 4 }, c2 = { x: mx + ux * 4, y: my + uy * 4 };
      body = (
        <g>
          <line x1={A.x} y1={A.y} x2={c1.x} y2={c1.y} {...common} />
          <line x1={c2.x} y1={c2.y} x2={B.x} y2={B.y} {...common} />
          <line x1={c1.x - nx * 14} y1={c1.y - ny * 14} x2={c1.x + nx * 14} y2={c1.y + ny * 14} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
          <line x1={c2.x - nx * 6.5} y1={c2.y - ny * 6.5} x2={c2.x + nx * 6.5} y2={c2.y + ny * 6.5} stroke={stroke} strokeWidth={6} strokeLinecap="round" />
          <text x={c1.x + nx * 22} y={c1.y + ny * 22} fontSize={13} fontWeight={800} fill="var(--good)" textAnchor="middle" dominantBaseline="middle">+</text>
          <text x={c2.x + nx * 19} y={c2.y + ny * 19} fontSize={13} fontWeight={800} fill="var(--bad)" textAnchor="middle" dominantBaseline="middle">−</text>
          <text x={mx - nx * 24} y={my - ny * 24} fontSize={11.5} fontWeight={700} fill="var(--dim)" textAnchor="middle" dominantBaseline="middle">{c.volts} V</text>
          {sol.shortCircuit && Math.abs(sol.batteryAmps.get(c.id) ?? 0) > SHORT_A && (
            <circle cx={mx} cy={my} r={21} fill="var(--bad)" opacity={0.18} />
          )}
        </g>
      );
    } else if (c.kind === "lamp") {
      const bright = res?.brightness ?? 0;
      const r = 13;
      const s = { x: mx - ux * r, y: my - uy * r }, e = { x: mx + ux * r, y: my + uy * r };
      const d = 8.5;
      body = (
        <g>
          {bright > 0.02 && !c.burnt && <circle cx={mx} cy={my} r={30} fill="#f6c945" opacity={bright * 0.45} />}
          <line x1={A.x} y1={A.y} x2={s.x} y2={s.y} {...common} />
          <line x1={e.x} y1={e.y} x2={B.x} y2={B.y} {...common} />
          <circle cx={mx} cy={my} r={r} fill="var(--surface)" stroke={c.burnt ? "var(--bad)" : bright > 0.02 ? "#d99a16" : stroke} strokeWidth={2.6} />
          <line x1={mx - d} y1={my - d} x2={mx + d} y2={my + d} stroke={c.burnt ? "var(--bad)" : bright > 0.02 ? "#d99a16" : stroke} strokeWidth={2.2} strokeLinecap="round" />
          <line x1={mx - d} y1={my + d} x2={mx + d} y2={my - d} stroke={c.burnt ? "var(--bad)" : bright > 0.02 ? "#d99a16" : stroke} strokeWidth={2.2} strokeLinecap="round" />
          {c.burnt
            ? <text x={mx - nx * 25} y={my - ny * 25} fontSize={11} fontWeight={700} fill="var(--bad)" textAnchor="middle" dominantBaseline="middle">{L(lang, "محترق", "Burnt")}</text>
            : bright > 0.02 && <text x={mx - nx * 25} y={my - ny * 25} fontSize={11} fontWeight={700} fill="var(--dim)" textAnchor="middle" dominantBaseline="middle">{Math.round(bright * 100)}%</text>}
        </g>
      );
    } else if (c.kind === "resistor") {
      const pts: string[] = [];
      const start = { x: mx - ux * 21, y: my - uy * 21 }, end = { x: mx + ux * 21, y: my + uy * 21 };
      for (let k = 0; k <= 6; k++) {
        const s = -21 + k * 7;
        const off = k === 0 || k === 6 ? 0 : k % 2 === 1 ? 7.5 : -7.5;
        pts.push(`${mx + ux * s + nx * off},${my + uy * s + ny * off}`);
      }
      body = (
        <g>
          <line x1={A.x} y1={A.y} x2={start.x} y2={start.y} {...common} />
          <line x1={end.x} y1={end.y} x2={B.x} y2={B.y} {...common} />
          <polyline points={pts.join(" ")} {...common} strokeLinejoin="round" />
          <text x={mx - nx * 23} y={my - ny * 23} fontSize={11.5} fontWeight={700} fill="var(--dim)" textAnchor="middle" dominantBaseline="middle">{c.ohms} Ω</text>
        </g>
      );
    } else if (c.kind === "switch") {
      const p1 = { x: mx - ux * 15, y: my - uy * 15 }, p2 = { x: mx + ux * 15, y: my + uy * 15 };
      const th = -0.62;
      const bx = ux * Math.cos(th) - uy * Math.sin(th), by = ux * Math.sin(th) + uy * Math.cos(th);
      const bladeEnd = c.closed ? p2 : { x: p1.x + bx * 30, y: p1.y + by * 30 };
      body = (
        <g>
          <line x1={A.x} y1={A.y} x2={p1.x} y2={p1.y} {...common} />
          <line x1={p2.x} y1={p2.y} x2={B.x} y2={B.y} {...common} />
          <circle cx={p1.x} cy={p1.y} r={3.4} fill={stroke} />
          <circle cx={p2.x} cy={p2.y} r={3.4} fill={stroke} />
          <line x1={p1.x} y1={p1.y} x2={bladeEnd.x} y2={bladeEnd.y} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
          <text x={mx - nx * 24} y={my - ny * 24} fontSize={11} fontWeight={700} fill="var(--dim)" textAnchor="middle" dominantBaseline="middle">
            {c.closed ? L(lang, "مغلق", "Closed") : L(lang, "مفتوح", "Open")}
          </text>
        </g>
      );
    } else if (c.kind === "ammeter") {
      const r = 11.5;
      const s = { x: mx - ux * r, y: my - uy * r }, e = { x: mx + ux * r, y: my + uy * r };
      body = (
        <g>
          <line x1={A.x} y1={A.y} x2={s.x} y2={s.y} {...common} />
          <line x1={e.x} y1={e.y} x2={B.x} y2={B.y} {...common} />
          <circle cx={mx} cy={my} r={r} fill="var(--surface)" stroke={stroke} strokeWidth={2.4} />
          <text x={mx} y={my} fontSize={12} fontWeight={800} fill="var(--text)" textAnchor="middle" dominantBaseline="middle">A</text>
          {Math.abs(amps) >= 0.005 && (
            <text x={mx - nx * 23} y={my - ny * 23} fontSize={11} fontWeight={700} fill="var(--dim)" textAnchor="middle" dominantBaseline="middle">{fmt(Math.abs(amps))} A</text>
          )}
        </g>
      );
    }

    // Current-flow dots: speed follows the real current.
    const flow = Math.abs(amps) >= 0.03 && !(c.kind === "lamp" && c.burnt) && !(c.kind === "switch" && !c.closed);
    const from = amps >= 0 ? A : B, to = amps >= 0 ? B : A;
    const dur = Math.min(2.4, Math.max(0.3, 1.1 / Math.abs(amps)));
    return (
      <g key={c.id}>
        {isSel && <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="var(--accent)" strokeWidth={13} strokeLinecap="round" opacity={0.3} />}
        {body}
        {flow && [0, 0.5].map((off) => (
          <circle key={off} r={3} fill="#e8a812" stroke="var(--surface)" strokeWidth={0.8} opacity={0.95} aria-hidden>
            <animateMotion dur={`${dur}s`} begin={`${-off * dur}s`} repeatCount="indefinite"
              path={`M ${from.x} ${from.y} L ${to.x} ${to.y}`} />
          </circle>
        ))}
        <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="transparent" strokeWidth={22}
          role="button" tabIndex={0} aria-label={compName(c)}
          onClick={() => onCompTap(c)} style={{ cursor: "pointer" }}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onCompTap(c); } }} />
      </g>
    );
  };

  const compName = (c: Comp) => {
    switch (c.kind) {
      case "battery": return L(lang, `بطارية ${c.volts} فولت`, `Battery ${c.volts} V`);
      case "wire": return L(lang, "سلك توصيل", "Wire");
      case "lamp": return c.burnt ? L(lang, "مصباح محترق", "Burnt-out lamp") : L(lang, "مصباح", "Lamp");
      case "resistor": return L(lang, `مقاومة ${c.ohms} أوم`, `Resistor ${c.ohms} Ω`);
      case "switch": return c.closed ? L(lang, "مفتاح مغلق", "Closed switch") : L(lang, "مفتاح مفتوح", "Open switch");
      case "ammeter": return L(lang, "أميتر", "Ammeter");
    }
  };

  const TOOLS: { id: Tool; icon: typeof Zap; ar: string; en: string }[] = [
    { id: "select", icon: MousePointerClick, ar: "اختيار", en: "Select" },
    { id: "battery", icon: BatteryCharging, ar: "بطارية", en: "Battery" },
    { id: "wire", icon: Cable, ar: "سلك", en: "Wire" },
    { id: "lamp", icon: Lightbulb, ar: "مصباح", en: "Lamp" },
    { id: "resistor", icon: Zap, ar: "مقاومة", en: "Resistor" },
    { id: "switch", icon: ToggleLeft, ar: "مفتاح", en: "Switch" },
    { id: "ammeter", icon: Gauge, ar: "أميتر", en: "Ammeter" },
    { id: "erase", icon: Eraser, ar: "ممحاة", en: "Eraser" },
  ];

  const status = sol.shortCircuit
    ? { text: L(lang, "قصر في الدائرة! التيار كبير جداً — أضف مصباحاً أو مقاومة في الطريق", "Short circuit! The current is huge — put a lamp or resistor in the path"), color: "var(--bad)", bg: "var(--bad-soft)" }
    : batteries.length === 0
      ? { text: L(lang, "لا توجد بطارية بعد — أضف بطارية من صندوق الأدوات", "No battery yet — add one from the toolbox"), color: "var(--dim)", bg: "var(--surface-2)" }
      : sol.anyCurrent < 0.01
        ? { text: L(lang, "الدائرة مفتوحة — التيار لا يسري. أكمل الحلقة أو أغلق المفتاح", "The circuit is open — no current flows. Complete the loop or close the switch"), color: "var(--gold)", bg: "var(--gold-soft)" }
        : { text: L(lang, "الدائرة مغلقة والتيار يسري", "The circuit is closed and current is flowing"), color: "var(--good)", bg: "var(--good-soft)" };

  const toolHint = tool === "select"
    ? L(lang, "اضغط أي جزء على اللوحة لعرض قياساته وتعديله — والمفتاح يتبدل بالضغط عليه.", "Tap any part on the board to see its readings and edit it — a switch toggles when tapped.")
    : tool === "erase"
      ? L(lang, "اضغط أي جزء لحذفه من اللوحة.", "Tap any part to delete it from the board.")
      : startNode === null
        ? L(lang, "اضغط نقطة على اللوحة لبدء التوصيل.", "Tap a node on the board to start connecting.")
        : L(lang, "تمام — دلوقتي اضغط نقطة جنبها على طول عشان يتحط الجزء بينهم.", "Good — now tap a node right next to it to place the part between them.");

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <CircuitBoard className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "بناء الدوائر الكهربية", "Build Electric Circuits")}</span>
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
            "ركّب دائرتك بنفسك: اختر جزءاً من صندوق الأدوات، اضغط نقطة على اللوحة ثم نقطة جنبها — فيتوصل الجزء بينهم. النتيجة فورية وبفيزياء حقيقية: المصباح ينوّر على قدّ القدرة اللي واصلاه فعلاً، والتيار بيجري في الأسلاك، ولو زوّدتها على المصباح هيتحرق!",
            "Build your own circuit: pick a part from the toolbox, tap a node on the board, then a node next to it — the part connects between them. The result is instant and physically real: the lamp glows with exactly the power it receives, current runs through the wires, and if you push a lamp too far it burns out!")}
        </p>
        <p className="mt-3 flex items-start gap-2 rounded-2xl px-3 py-2 text-[13px] font-semibold leading-relaxed"
          style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {L(lang,
            "هنا كل شيء افتراضي وآمن. في الحقيقة: لا توصل بطارية بسلك مباشر أبداً (ده قصر خطير)، ولا تلمس أسلاك كهرباء البيت — تجاربنا ببطاريات صغيرة وبإشراف المعلم فقط.",
            "Here everything is virtual and safe. In real life: never connect a battery with a bare wire (that is a dangerous short circuit), and never touch household wiring — real experiments use small batteries with a teacher present only.")}
        </p>
      </div>

      {/* ---- challenges ---- */}
      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="flex items-center gap-2 font-display text-base font-bold">
          <Trophy className="h-5 w-5 text-gold" />
          {L(lang, "تحديات الدوائر", "Circuit challenges")}
          <span className="ms-auto rounded-full bg-accentsoft px-2.5 py-0.5 text-xs font-bold text-accent">
            {done.length}/{CHALLENGES.length}
          </span>
        </p>
        <div className="mt-3 flex flex-col gap-2">
          {CHALLENGES.map((ch) => {
            const isDone = done.includes(ch.id);
            const isNow = earnedNow.has(ch.id);
            return (
              <div key={ch.id} className="flex items-start gap-2.5 rounded-2xl border border-line bg-bg px-3 py-2.5">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                  style={isDone
                    ? { background: "var(--good)", color: "#fff" }
                    : isNow
                      ? { background: "var(--gold-soft)", color: "var(--gold)" }
                      : { background: "var(--surface-2)", color: "var(--dim)" }}>
                  {isDone ? <Check className="h-4 w-4" /> : <Sparkles className="h-3.5 w-3.5" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold leading-snug">{L(lang, ch.ar, ch.en)}</span>
                  <span className="block text-xs leading-relaxed text-dim">{L(lang, ch.hintAr, ch.hintEn)}</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ---- the board ---- */}
      <div className="rounded-3xl border border-line bg-surface p-3 shadow-sm sm:p-4">
        <div className="relative mx-auto w-full max-w-[430px]">
          <svg viewBox="0 0 360 260" className="block w-full" role="img"
            aria-label={L(lang, "لوحة توصيل الدائرة الكهربية", "The circuit wiring board")}>
            {/* faint guide lines between neighbouring nodes */}
            {Array.from({ length: NODE_COUNT }, (_, i) => i).map((i) => {
              const p = nodePos(i);
              const right = i % COLS < COLS - 1 ? nodePos(i + 1) : null;
              const down = i + COLS < NODE_COUNT ? nodePos(i + COLS) : null;
              return (
                <g key={i} stroke="var(--border)" strokeWidth={1.4} strokeDasharray="3 5">
                  {right && <line x1={p.x} y1={p.y} x2={right.x} y2={right.y} />}
                  {down && <line x1={p.x} y1={p.y} x2={down.x} y2={down.y} />}
                </g>
              );
            })}
            {comps.map(drawComp)}
            {/* nodes + tap targets */}
            {Array.from({ length: NODE_COUNT }, (_, i) => {
              const p = nodePos(i);
              const isStart = startNode === i;
              const isTarget = startNode !== null && startNode !== i && adjacent(startNode, i);
              return (
                <g key={i}>
                  <circle cx={p.x} cy={p.y} r={isStart ? 8 : 5.5}
                    fill={isStart ? "var(--accent)" : "var(--surface)"}
                    stroke={isStart ? "var(--accent)" : isTarget ? "var(--accent)" : "var(--dim)"}
                    strokeWidth={isTarget || isStart ? 2.6 : 1.8} />
                  <circle cx={p.x} cy={p.y} r={17} fill="transparent" style={{ cursor: "pointer" }}
                    role="button" tabIndex={0}
                    aria-label={L(lang, `نقطة توصيل ${i + 1}`, `Connection node ${i + 1}`)}
                    onClick={() => onNodeTap(i)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onNodeTap(i); } }} />
                </g>
              );
            })}
          </svg>
        </div>

        <p className="mt-2 rounded-2xl px-3 py-2 text-center text-sm font-bold" style={{ background: status.bg, color: status.color }} role="status">
          {status.text}
        </p>
        {notice && (
          <p className="mt-2 rounded-2xl px-3 py-2 text-center text-[13px] font-semibold leading-relaxed"
            style={{ background: "var(--gold-soft)", color: "var(--gold)" }} role="status">
            {notice}
          </p>
        )}

        {/* live readings */}
        {batteries.length > 0 && (
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-bg px-2 py-2.5">
              <p className="font-display text-base font-black" dir="ltr">{mainBattery ? `${fmt(mainBattery.volts, 1)} V` : "—"}</p>
              <p className="text-[11px] font-semibold text-dim">{L(lang, "جهد البطارية", "Battery voltage")}</p>
            </div>
            <div className="rounded-2xl bg-bg px-2 py-2.5">
              <p className="font-display text-base font-black" dir="ltr">{`${fmt(mainAmps)} A`}</p>
              <p className="text-[11px] font-semibold text-dim">{L(lang, "التيار الكلي", "Total current")}</p>
            </div>
            <div className="rounded-2xl bg-bg px-2 py-2.5">
              <p className="font-display text-base font-black" dir="ltr">
                {mainAmps > 0.01 && mainBattery ? `${fmt(mainBattery.volts / mainAmps)} Ω` : "∞"}
              </p>
              <p className="text-[11px] font-semibold text-dim">{L(lang, "المقاومة المكافئة", "Equivalent resistance")}</p>
            </div>
          </div>
        )}

        {/* toolbox */}
        <div className="mt-3 grid grid-cols-4 gap-2">
          {TOOLS.map((tl) => {
            const active = tool === tl.id;
            return (
              <button key={tl.id} type="button" onClick={() => { setTool(tl.id); setStartNode(null); }}
                aria-pressed={active}
                className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-2 text-xs font-bold transition active:scale-[0.97]"
                style={active
                  ? { background: "var(--accent)", borderColor: "var(--accent)", color: "#fff" }
                  : { background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}>
                <tl.icon className="h-5 w-5" />
                {L(lang, tl.ar, tl.en)}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-center text-[13px] leading-relaxed text-dim" role="status">{toolHint}</p>

        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => loadPreset(PRESET_SIMPLE)}
            className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-line bg-bg px-2 text-[13px] font-bold">
            <Sparkles className="h-4 w-4 shrink-0 text-accent" />
            {L(lang, "مثال: دائرة بسيطة", "Example: simple circuit")}
          </button>
          <button type="button" onClick={() => loadPreset(PRESET_PARALLEL)}
            className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-line bg-bg px-2 text-[13px] font-bold">
            <Sparkles className="h-4 w-4 shrink-0 text-accent" />
            {L(lang, "مثال: مصباحان توازي", "Example: parallel lamps")}
          </button>
          <button type="button" onClick={clearBoard} aria-label={L(lang, "مسح اللوحة كلها", "Clear the whole board")}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-bg px-3 text-[13px] font-bold">
            <RotateCcw className="h-4 w-4 shrink-0" />
            {L(lang, "مسح", "Clear")}
          </button>
        </div>
      </div>

      {/* ---- selected part panel ---- */}
      {selected && selRes && (
        <div className="pop-in mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="flex items-center gap-2 font-display text-base font-bold">
            {compName(selected)}
            <button type="button" onClick={() => { setComps((prev) => prev.filter((c) => c.id !== selected.id)); setSelectedId(null); }}
              aria-label={L(lang, `حذف ${compName(selected)}`, `Delete ${compName(selected)}`)}
              className="ms-auto flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold"
              style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
              <Trash2 className="h-4 w-4" /> {L(lang, "حذف", "Delete")}
            </button>
          </p>
          {selected.kind !== "wire" && (
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-bg px-2 py-2">
                <p className="font-display text-sm font-black" dir="ltr">{fmt(Math.abs(selRes.volts))} V</p>
                <p className="text-[11px] font-semibold text-dim">{L(lang, "الجهد عليه", "Voltage across it")}</p>
              </div>
              <div className="rounded-2xl bg-bg px-2 py-2">
                <p className="font-display text-sm font-black" dir="ltr">{fmt(Math.abs(selRes.amps))} A</p>
                <p className="text-[11px] font-semibold text-dim">{L(lang, "التيار فيه", "Current through it")}</p>
              </div>
              <div className="rounded-2xl bg-bg px-2 py-2">
                <p className="font-display text-sm font-black" dir="ltr">{fmt(selRes.watts)} W</p>
                <p className="text-[11px] font-semibold text-dim">{L(lang, "القدرة", "Power")}</p>
              </div>
            </div>
          )}
          {selected.kind === "lamp" && !selected.burnt && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs font-bold text-dim">
                <span>{L(lang, "شدة الإضاءة", "Brightness")}</span>
                <span dir="ltr">{Math.round(selRes.brightness * 100)}%</span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
                aria-valuenow={Math.round(selRes.brightness * 100)} aria-valuemin={0} aria-valuemax={100}
                aria-label={L(lang, "شدة إضاءة المصباح", "Lamp brightness")}>
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${selRes.brightness * 100}%`, background: "#e8a812" }} />
              </div>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {selected.kind === "battery" && (
              <button type="button" onClick={() => patch(selected.id, { volts: cycleStep(VOLT_STEPS, selected.volts) })}
                className="flex min-h-11 items-center gap-1.5 rounded-2xl bg-accentsoft px-3.5 text-sm font-bold text-accent">
                <BatteryCharging className="h-4 w-4" />
                {L(lang, `غيّر الجهد: ${selected.volts} فولت`, `Change voltage: ${selected.volts} V`)}
              </button>
            )}
            {selected.kind === "resistor" && (
              <button type="button" onClick={() => patch(selected.id, { ohms: cycleStep(OHM_STEPS, selected.ohms) })}
                className="flex min-h-11 items-center gap-1.5 rounded-2xl bg-accentsoft px-3.5 text-sm font-bold text-accent">
                <Zap className="h-4 w-4" />
                {L(lang, `غيّر المقاومة: ${selected.ohms} أوم`, `Change resistance: ${selected.ohms} Ω`)}
              </button>
            )}
            {selected.kind === "switch" && (
              <button type="button" onClick={() => patch(selected.id, { closed: !selected.closed })}
                className="flex min-h-11 items-center gap-1.5 rounded-2xl bg-accentsoft px-3.5 text-sm font-bold text-accent">
                <ToggleLeft className="h-4 w-4" />
                {selected.closed ? L(lang, "افتح المفتاح", "Open the switch") : L(lang, "أغلق المفتاح", "Close the switch")}
              </button>
            )}
            {selected.kind === "lamp" && selected.burnt && (
              <button type="button" onClick={() => patch(selected.id, { burnt: false })}
                className="flex min-h-11 items-center gap-1.5 rounded-2xl bg-accentsoft px-3.5 text-sm font-bold text-accent">
                <Lightbulb className="h-4 w-4" />
                {L(lang, "استبدل بمصباح جديد", "Replace with a new lamp")}
              </button>
            )}
          </div>
        </div>
      )}

      {/* ---- learn: Ohm's law ---- */}
      <div className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="font-display text-base font-bold">{L(lang, "افهم اللي بيحصل", "Understand what is happening")}</p>
        <div className="mt-2.5 flex flex-col gap-2.5 text-sm leading-relaxed text-ink">
          <p>
            <strong>{L(lang, "قانون أوم: ", "Ohm's law: ")}</strong>
            <span dir="ltr" className="font-bold">V = I × R</span>
            {L(lang,
              " — الجهد (فولت) = التيار (أمبير) × المقاومة (أوم). زوّد المقاومة فيقل التيار ويخفت المصباح، وزوّد جهد البطارية فيزيد التيار ويقوى النور.",
              " — voltage (volts) = current (amps) × resistance (ohms). More resistance means less current and a dimmer lamp; more battery voltage means more current and a brighter lamp.")}
          </p>
          <p>
            <strong>{L(lang, "التوالي: ", "Series: ")}</strong>
            {L(lang,
              "الأجزاء في طريق واحد — التيار نفسه يمر فيها كلها، والجهد بيتقسم عليها، فالمصباحان على التوالي أخفت من مصباح واحد.",
              "parts share one path — the same current flows through all of them and the voltage splits between them, so two lamps in series glow dimmer than one.")}
          </p>
          <p>
            <strong>{L(lang, "التوازي: ", "Parallel: ")}</strong>
            {L(lang,
              "لكل جزء طريقه الخاص — كل مصباح ياخد جهد البطارية كاملاً فينوّر بقوته، والتيار الكلي بيتجمع من الفروع.",
              "each part has its own path — every lamp gets the full battery voltage and shines at full strength, and the total current is the sum of the branches.")}
          </p>
        </div>
      </div>
    </main>
  );
}
