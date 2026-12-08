// نموذج مختبر الانتشار والتناضح — pure model for the diffusion &
// osmosis lab (batch queue #9 of 14, 2026-12-07).
//
// Everything here is deterministic and testable. Honest teaching
// models, each labelled as simplified in the UI:
//
// 1) Diffusion: particles move randomly, but the NET movement is
//    down the concentration gradient (from higher to lower
//    concentration) until dynamic equilibrium — particles keep
//    moving, the counts stop changing. The net rate grows with the
//    concentration difference and the temperature (Fick's-law idea:
//    rate ∝ ΔC × area / distance; temperature speeds the particles).
//
// 2) Osmosis: water crosses a selectively permeable membrane toward
//    the side with more solute (lower water potential). A cell in a
//    hypotonic solution gains water, in an isotonic solution nothing
//    net happens, in a hypertonic solution it loses water. The
//    volume follows the ideal-osmometer relation V ∝ 1/C_out
//    (Boyle–van't Hoff idea): an animal cell (red blood cell) swells
//    and bursts with no wall to stop it, shrinks and crenates in
//    strong salt; a plant cell's wall stops the swelling (turgid),
//    and in strong salt the protoplast pulls away from the wall
//    (plasmolysis). The reference concentration is the familiar
//    0.9% saline that is isotonic with blood.
//
// 3) The potato-strip practical: strips in sucrose solutions gain
//    mass below the tissue's own concentration and lose mass above
//    it; the zero crossing estimates the tissue concentration.
//    Simplified typical school-lab values.
//
// 4) Membrane routes: small non-polar molecules diffuse straight
//    through, water slips through aquaporins (and slowly through
//    the bilayer), glucose and ions need channel/carrier proteins
//    (facilitated diffusion, still down the gradient), moving
//    against the gradient needs ATP (active transport), and big
//    molecules like starch and proteins cannot cross at all.

// ------------------------------------------------------------------
// 1) Diffusion across a membrane / between two chambers.
// ------------------------------------------------------------------

/** Equilibrium concentration when two equal-or-not volumes mix. */
export function equilibriumConcentration(
  cLeft: number,
  vLeft: number,
  cRight: number,
  vRight: number,
): number {
  const totalV = vLeft + vRight;
  if (totalV <= 0) return 0;
  return (cLeft * vLeft + cRight * vRight) / totalV;
}

export type NetDirection = "left-to-right" | "right-to-left" | "equilibrium";

/** Direction of NET particle movement from the two concentrations. */
export function netDirection(cLeft: number, cRight: number, tolerance = 0.5): NetDirection {
  if (Math.abs(cLeft - cRight) <= tolerance) return "equilibrium";
  return cLeft > cRight ? "left-to-right" : "right-to-left";
}

/**
 * Relative net diffusion rate (teaching units): proportional to the
 * concentration difference and membrane area, inversely to the
 * distance/thickness, and faster when warm — particle speed scales
 * roughly with the square root of absolute temperature, normalised
 * so 25 °C gives a factor of 1.
 */
export function diffusionRate(
  deltaC: number,
  tempC: number,
  area = 1,
  distance = 1,
): number {
  const tempFactor = Math.sqrt(Math.max(1, tempC + 273) / 298);
  return (Math.abs(deltaC) * area * tempFactor) / Math.max(0.1, distance);
}

/**
 * Left-chamber count over time as diffusion approaches equilibrium:
 * the gap decays exponentially (each step closes a fixed fraction
 * of what is left), which is how the real approach slows down.
 */
export function diffusionApproach(
  startLeft: number,
  equilibrium: number,
  steps: number,
  fractionPerStep = 0.18,
): number[] {
  const out: number[] = [];
  let current = startLeft;
  for (let i = 0; i <= steps; i++) {
    out.push(current);
    current += (equilibrium - current) * fractionPerStep;
  }
  return out;
}

// ------------------------------------------------------------------
// 2) Osmosis and cells. Concentrations in % salt-equivalent; the
//    cell interior reference is 0.9% (isotonic saline).
// ------------------------------------------------------------------
export const ISOTONIC_PCT = 0.9;
export const SEAWATER_PCT = 3.5;

export type SolutionType = "hypotonic" | "isotonic" | "hypertonic";
export type CellKind = "animal" | "plant";

/** Solution type RELATIVE to the cell (outside vs inside). */
export function solutionType(outsidePct: number, insidePct = ISOTONIC_PCT): SolutionType {
  if (Math.abs(outsidePct - insidePct) <= 0.1) return "isotonic";
  return outsidePct < insidePct ? "hypotonic" : "hypertonic";
}

/** Which way water moves on net: into the cell, out, or balanced. */
export function waterFlow(outsidePct: number, insidePct = ISOTONIC_PCT): "in" | "out" | "balanced" {
  const type = solutionType(outsidePct, insidePct);
  if (type === "hypotonic") return "in";
  if (type === "hypertonic") return "out";
  return "balanced";
}

export interface CellState {
  /** Volume relative to the isotonic volume (1 = normal). */
  volumeRatio: number;
  type: SolutionType;
  flow: "in" | "out" | "balanced";
  /** Animal cell burst (lysis) — only without a wall. */
  burst: boolean;
  /** Plant protoplast pulled away from the wall. */
  plasmolysed: boolean;
  /** Plant cell pressed firm against its wall. */
  turgid: boolean;
  /** Animal cell shrivelled with spiky edges. */
  crenated: boolean;
}

const ANIMAL_BURST_RATIO = 1.7; // membrane can stretch only so far
const PLANT_MAX_RATIO = 1.12; // the wall stops further swelling
const PLANT_MIN_RATIO = 0.5;
const ANIMAL_MIN_RATIO = 0.45;

/**
 * Cell volume in a solution of `outsidePct`. Ideal osmometer:
 * V/V0 = C_in / C_out. Pure water (0%) would demand infinite
 * volume — an animal cell bursts long before; a plant cell is
 * capped by its wall and becomes turgid instead.
 */
export function cellState(kind: CellKind, outsidePct: number, insidePct = ISOTONIC_PCT): CellState {
  const type = solutionType(outsidePct, insidePct);
  const flow = waterFlow(outsidePct, insidePct);
  const raw = outsidePct <= 0.01 ? Number.POSITIVE_INFINITY : insidePct / outsidePct;
  if (kind === "animal") {
    const burst = raw >= ANIMAL_BURST_RATIO;
    const volumeRatio = burst
      ? ANIMAL_BURST_RATIO
      : Math.min(ANIMAL_BURST_RATIO, Math.max(ANIMAL_MIN_RATIO, raw));
    return {
      volumeRatio,
      type,
      flow,
      burst,
      plasmolysed: false,
      turgid: false,
      crenated: type === "hypertonic" && volumeRatio <= 0.8,
    };
  }
  const volumeRatio = Math.min(PLANT_MAX_RATIO, Math.max(PLANT_MIN_RATIO, raw));
  return {
    volumeRatio,
    type,
    flow,
    burst: false,
    plasmolysed: volumeRatio <= 0.85,
    turgid: type === "hypotonic" && volumeRatio >= 1.05,
    crenated: false,
  };
}

// ------------------------------------------------------------------
// 3) Potato-strip practical (sucrose, mol/L).
// ------------------------------------------------------------------
export const POTATO_CONCENTRATIONS = [0, 0.2, 0.4, 0.6, 0.8, 1.0];

/**
 * Percentage mass change of a potato strip after soaking.
 * Simplified typical results: gain in dilute solutions, loss in
 * concentrated ones, zero near the tissue's own concentration
 * (≈0.38 mol/L sucrose-equivalent).
 */
export function potatoMassChangePct(concMol: number): number {
  return Math.round((13.5 - 36 * concMol) * 10) / 10;
}

/** Concentration where the mass change crosses zero (isotonic point). */
export function potatoIsotonicMol(): number {
  return 13.5 / 36;
}

// ------------------------------------------------------------------
// 4) Membrane routes — the gatekeeper game.
// ------------------------------------------------------------------
export type MembraneRoute = "simple" | "facilitated" | "active" | "blocked";

export interface MoleculeDef {
  id: string;
  ar: string;
  en: string;
  route: MembraneRoute;
  whyAr: string;
  whyEn: string;
}

export const MOLECULES: MoleculeDef[] = [
  {
    id: "oxygen",
    ar: "الأكسجين O₂",
    en: "Oxygen O₂",
    route: "simple",
    whyAr: "جزيء صغير غير قطبي، يعبر طبقة الدهون مباشرة مع منحدر التركيز.",
    whyEn: "Small and non-polar, it slips straight through the lipid layer down its gradient.",
  },
  {
    id: "co2",
    ar: "ثاني أكسيد الكربون CO₂",
    en: "Carbon dioxide CO₂",
    route: "simple",
    whyAr: "صغير وغير قطبي مثل الأكسجين، ينتشر مباشرة خارج الخلية.",
    whyEn: "Small and non-polar like oxygen, it diffuses straight out of the cell.",
  },
  {
    id: "water",
    ar: "الماء H₂O",
    en: "Water H₂O",
    route: "facilitated",
    whyAr: "يعبر ببطء عبر الدهون، لكن معظمه يمر سريعًا عبر قنوات الأكوابورين — وهذا هو التناضح.",
    whyEn: "It crosses the lipids slowly, but most rushes through aquaporin channels — that is osmosis.",
  },
  {
    id: "glucose",
    ar: "الجلوكوز",
    en: "Glucose",
    route: "facilitated",
    whyAr: "كبير وقطبي، يحتاج بروتينًا ناقلًا، لكنه ما زال يتحرك مع منحدر التركيز بلا طاقة.",
    whyEn: "Large and polar, it needs a carrier protein, but still moves down its gradient with no energy cost.",
  },
  {
    id: "sodium-in",
    ar: "أيونات الصوديوم Na⁺ (داخلة مع المنحدر)",
    en: "Sodium ions Na⁺ (entering down the gradient)",
    route: "facilitated",
    whyAr: "الأيونات مشحونة فلا تعبر الدهون، تمر عبر قنوات أيونية خاصة مع المنحدر.",
    whyEn: "Charged ions cannot cross the lipids; they pass through specific ion channels down the gradient.",
  },
  {
    id: "sodium-pump",
    ar: "ضخ الصوديوم Na⁺ للخارج ضد المنحدر",
    en: "Pumping Na⁺ out against the gradient",
    route: "active",
    whyAr: "ضد منحدر التركيز لا يحدث وحده — مضخة الصوديوم والبوتاسيوم تستهلك ATP.",
    whyEn: "Uphill movement never happens alone — the sodium–potassium pump burns ATP.",
  },
  {
    id: "amino-uphill",
    ar: "امتصاص الأحماض الأمينية ضد المنحدر",
    en: "Taking up amino acids against the gradient",
    route: "active",
    whyAr: "الخلية تجمعها رغم تركيزها الأعلى بالداخل، فتدفع طاقة ATP في نقل نشط.",
    whyEn: "The cell gathers them despite their higher concentration inside, paying ATP in active transport.",
  },
  {
    id: "starch",
    ar: "النشا",
    en: "Starch",
    route: "blocked",
    whyAr: "جزيء ضخم، لا يعبر الغشاء أبدًا — لهذا يبقى مخزون الطاقة داخل الخلية.",
    whyEn: "A giant molecule that never crosses — which is why the energy store stays inside the cell.",
  },
  {
    id: "protein",
    ar: "بروتين كبير",
    en: "A large protein",
    route: "blocked",
    whyAr: "أكبر من أن يعبر القنوات أو الدهون، يبقى حيث صُنع.",
    whyEn: "Too big for channels or lipids, it stays where it was made.",
  },
];

// ------------------------------------------------------------------
// 5) The particle tank: random motion, membrane with pores.
//    Small particles cross only through the pores; large ones
//    (starch-sized) always bounce off. Net movement emerges from
//    the random motion itself — nothing pushes particles downhill.
// ------------------------------------------------------------------
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export const TANK_W = 100;
export const TANK_H = 54;
export const MEMBRANE_X = 50;
export const MEMBRANE_PORES: [number, number][] = [
  [6, 16],
  [22, 32],
  [38, 48],
];
export const SMALL_RADIUS = 1.1;
export const LARGE_RADIUS = 2.3;

/** Deterministic particle layout (seeded LCG) for a fresh tank. */
export function makeParticles(left: number, right: number, seed = 7): Particle[] {
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const out: Particle[] = [];
  const place = (count: number, xMin: number, xMax: number) => {
    for (let i = 0; i < count; i++) {
      const angle = rand() * Math.PI * 2;
      const speed = 0.85 + rand() * 0.5;
      out.push({
        x: xMin + rand() * (xMax - xMin),
        y: 4 + rand() * (TANK_H - 8),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
      });
    }
  };
  place(left, 4, MEMBRANE_X - 4);
  place(right, MEMBRANE_X + 4, TANK_W - 4);
  return out;
}

export function countSides(particles: Particle[]): { left: number; right: number } {
  let left = 0;
  for (const p of particles) if (p.x < MEMBRANE_X) left++;
  return { left, right: particles.length - left };
}

/** One animation step of the tank. `speed` scales particle motion. */
export function stepParticles(
  particles: Particle[],
  opts: { small: boolean; speed: number },
): Particle[] {
  const r = opts.small ? SMALL_RADIUS : LARGE_RADIUS;
  return particles.map((p) => {
    let { x, y, vx, vy } = p;
    const prevX = x;
    x += vx * opts.speed;
    y += vy * opts.speed;
    // Walls.
    if (x < r) { x = r + (r - x); vx = Math.abs(vx); }
    if (x > TANK_W - r) { x = TANK_W - r - (x - (TANK_W - r)); vx = -Math.abs(vx); }
    if (y < r) { y = r + (r - y); vy = Math.abs(vy); }
    if (y > TANK_H - r) { y = TANK_H - r - (y - (TANK_H - r)); vy = -Math.abs(vy); }
    // Membrane: cross only through a pore, and only if small.
    const crossed =
      (prevX < MEMBRANE_X && x >= MEMBRANE_X) ||
      (prevX > MEMBRANE_X && x <= MEMBRANE_X);
    if (crossed) {
      const inPore = MEMBRANE_PORES.some(([a, b]) => y >= a && y <= b);
      if (!opts.small || !inPore) {
        vx = -vx;
        x = prevX < MEMBRANE_X ? MEMBRANE_X - r : MEMBRANE_X + r;
      }
    }
    return { x, y, vx, vy };
  });
}
