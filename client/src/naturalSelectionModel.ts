// نموذج محاكاة الانتخاب الطبيعي — pure model for the natural
// selection simulation (batch queue #8 of 14, 2026-12-07).
//
// Everything here is deterministic and testable. Three honest
// teaching models, each labelled as simplified in the UI:
//
// 1) Peppered moths (Biston betularia): the dark form is controlled
//    by a dominant allele. Each generation, genotype shares follow
//    Hardy–Weinberg proportions from the dark-allele frequency p,
//    birds remove the moths that stand out against the bark
//    (fitness depends on bark darkness), and the survivors breed —
//    so p moves by the standard one-locus selection recursion
//    p' = p·w(dark) / w̄. This is the real mechanism behind the
//    famous industrial-melanism story: dark moths rose when soot
//    blackened the trees and fell again when the air cleaned.
//
// 2) Finch beaks: a quantitative trait. The population mean beak
//    depth responds to selection by the breeder's equation
//    R = h²·S, where S is how far the food's optimum pulls the
//    survivors' mean and h² (heritability) is the share of the
//    variation that is inherited. No inheritance (h² = 0) means no
//    response, however strong the selection — the equation says so.
//
// 3) The three ingredients: variation, inheritance and selection
//    are each switched on/off. Only with all three does the favoured
//    trait spread through the generations; missing any one, the
//    population does not evolve. This is the core logic of natural
//    selection, made switchable.

// ------------------------------------------------------------------
// 1) Peppered moths.
// ------------------------------------------------------------------
export type MothEnv = "clean" | "soot" | "recovery";

export interface MothGen {
  gen: number;
  darkness: number; // 0 = pale lichen bark, 1 = soot-black bark
  pDark: number; // frequency of the dominant dark allele
  darkShare: number; // phenotype share (AA + Aa)
  lightShare: number; // phenotype share (aa)
  wDark: number; // relative fitness (survival to breed)
  wLight: number;
}

export const MOTH_GENS = 30;

/** Bark darkness in a scenario at a given generation. */
export function barkDarkness(env: MothEnv, gen: number, _gens = MOTH_GENS): number {
  if (env === "clean") return 0.1;
  if (env === "soot") return 0.92;
  // Recovery: clean-air laws wash the soot away over the first
  // dozen generations, then the bark stays pale.
  const t = Math.min(1, gen / 12);
  return 0.92 + (0.1 - 0.92) * t;
}

/** Starting dark-allele frequency per scenario. */
export function mothStartP(env: MothEnv): number {
  // Recovery starts where the soot era ended: dark moths dominate.
  return env === "recovery" ? 0.75 : 0.05;
}

/**
 * Fitness = chance of surviving bird predation to breed. A moth
 * that matches the bark is hard to spot; one that stands out is
 * eaten more. Simplified linear teaching values.
 */
export function mothFitness(darkness: number): { wDark: number; wLight: number } {
  return {
    wDark: 0.45 + 0.55 * darkness,
    wLight: 1 - 0.55 * darkness,
  };
}

const MUTATION = 0.001; // rare new copies keep variation alive

export function simulateMoths(env: MothEnv, gens = MOTH_GENS): MothGen[] {
  const out: MothGen[] = [];
  let p = mothStartP(env);
  for (let gen = 0; gen <= gens; gen++) {
    const darkness = barkDarkness(env, gen, gens);
    const { wDark, wLight } = mothFitness(darkness);
    const q = 1 - p;
    const darkShare = 1 - q * q; // AA + Aa (dark is dominant)
    const lightShare = q * q;
    out.push({ gen, darkness, pDark: p, darkShare, lightShare, wDark, wLight });
    if (gen === gens) break;
    // Selection: survivors breed. p' = p·w(dark)/w̄ because every
    // dark-allele copy sits in a dark moth (AA or Aa).
    const wBar = darkShare * wDark + lightShare * wLight;
    let next = wBar > 0 ? (p * wDark) / wBar : p;
    next = next * (1 - MUTATION) + (1 - next) * MUTATION;
    p = Math.min(0.999, Math.max(0.001, next));
  }
  return out;
}

// ------------------------------------------------------------------
// 2) Finch beaks — breeder's equation R = h²·S.
// ------------------------------------------------------------------
export type FoodKind = "small" | "large" | "insects";

export interface FoodDef {
  id: FoodKind;
  optimumMm: number; // beak depth that handles this food best
}

export const FOODS: FoodDef[] = [
  { id: "small", optimumMm: 8 },
  { id: "insects", optimumMm: 10.5 },
  { id: "large", optimumMm: 14 },
];

export const BEAK_GENS = 20;
export const BEAK_START_MEAN = 10.5; // mm
export const BEAK_SD = 1.4; // mm, spread of the population
export const HERITABILITY = 0.6; // h² for beak depth (teaching value)
const SELECTION_PULL = 0.22; // S = pull × (optimum − mean)

export interface BeakGen {
  gen: number;
  meanMm: number;
  /** Share of birds whose beak is within ±1.5 mm of the optimum. */
  wellFittedShare: number;
}

function normalCdf(x: number): number {
  // Abramowitz–Stegun approximation, plenty for a teaching chart.
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const poly =
    t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const upper = 1 - Math.exp(-(x * x) / 2) / Math.sqrt(2 * Math.PI) * poly;
  return x >= 0 ? upper : 1 - upper;
}

export function wellFittedShare(meanMm: number, optimumMm: number, sd = BEAK_SD): number {
  const hi = normalCdf((optimumMm + 1.5 - meanMm) / sd);
  const lo = normalCdf((optimumMm - 1.5 - meanMm) / sd);
  return Math.min(1, Math.max(0, hi - lo));
}

export function simulateBeaks(food: FoodKind, gens = BEAK_GENS): BeakGen[] {
  const def = FOODS.find((f) => f.id === food) ?? (FOODS[1] as FoodDef);
  const out: BeakGen[] = [];
  let mean = BEAK_START_MEAN;
  for (let gen = 0; gen <= gens; gen++) {
    out.push({ gen, meanMm: mean, wellFittedShare: wellFittedShare(mean, def.optimumMm) });
    if (gen === gens) break;
    const s = SELECTION_PULL * (def.optimumMm - mean); // selection differential
    mean += HERITABILITY * s; // response R = h²·S
  }
  return out;
}

/** Histogram of beak depths (6–16 mm in 1 mm bins) for a mean. */
export function beakHistogram(meanMm: number, sd = BEAK_SD): { mm: number; share: number }[] {
  const bins: { mm: number; share: number }[] = [];
  for (let mm = 6; mm <= 16; mm++) {
    const share =
      normalCdf((mm + 0.5 - meanMm) / sd) - normalCdf((mm - 0.5 - meanMm) / sd);
    bins.push({ mm, share: Math.max(0, share) });
  }
  return bins;
}

// ------------------------------------------------------------------
// 3) The three ingredients.
// ------------------------------------------------------------------
export interface Ingredients {
  variation: boolean;
  inheritance: boolean;
  selection: boolean;
}

export const INGREDIENT_GENS = 15;
const TRAIT_START = 0.2; // favoured trait starts in 20% of the population
const TRAIT_FITNESS = 1.3; // favoured individuals leave 30% more offspring

/**
 * Share of the favoured trait each generation. The rules encode the
 * logic of natural selection:
 * - no variation: the trait does not exist in the population (0%).
 * - no selection: the trait neither helps nor harms, share stays.
 * - no inheritance: selected parents' offspring start over from the
 *   same baseline every generation — selection happens, evolution
 *   does not.
 * - all three: the trait spreads generation after generation.
 */
export function simulateIngredients(ing: Ingredients, gens = INGREDIENT_GENS): number[] {
  const out: number[] = [];
  let share = ing.variation ? TRAIT_START : 0;
  for (let gen = 0; gen <= gens; gen++) {
    out.push(share);
    if (gen === gens) break;
    if (!ing.variation) {
      share = 0;
    } else if (!ing.selection) {
      share = TRAIT_START;
    } else if (!ing.inheritance) {
      share = TRAIT_START; // offspring do not resemble their parents
    } else {
      const wBar = share * TRAIT_FITNESS + (1 - share) * 1;
      share = (share * TRAIT_FITNESS) / wBar;
    }
  }
  return out;
}

export function evolves(ing: Ingredients): boolean {
  return ing.variation && ing.inheritance && ing.selection;
}
