// Pure, deterministic model for the immune-system simulation.
//
// This is an educational model, not a medical prediction. It compresses
// the real sequence — innate first response, antigen presentation,
// B-cell antibodies, T-cell help/killing and immunological memory —
// into comparable 14-day infection waves. The important qualitative
// relationships are preserved for every supported scenario:
//   * a first encounter needs several days to build an adaptive response;
//   * vaccination or a previous infection leaves memory, so the same
//     antigen is met sooner and reaches a lower peak;
//   * a changed variant is still recognised partly, but less well than
//     the original antigen, so its wave is larger and slower to clear.

export type PathogenKind = "virus" | "bacteria" | "fungus";
export type Preparation = "none" | "vaccine" | "prior";

export interface ImmuneScenario {
  pathogen: PathogenKind;
  /** Starting exposure in simplified model units (10–100). */
  dose: number;
  preparation: Preparation;
  /** True when the antigen has changed since memory was formed. */
  variant: boolean;
}

export interface ImmunePoint {
  day: number;
  pathogenLoad: number;
  antibodies: number;
  whiteCellActivity: number;
  symptoms: number;
  adaptiveResponse: number;
}

export interface ImmuneSummary {
  peakLoad: number;
  peakDay: number;
  clearanceDay: number | null;
  maxSymptoms: number;
  finalAntibodies: number;
  responseDelayDays: number;
  memoryMatch: number;
}

export interface ImmuneWave {
  points: ImmunePoint[];
  summary: ImmuneSummary;
}

interface PathogenProfile {
  growthPerDay: number;
  carryingCapacity: number;
  innateClearance: number;
  antibodyClearance: number;
  tCellClearance: number;
}

const PATHOGENS: Record<PathogenKind, PathogenProfile> = {
  // Viruses replicate inside host cells, so cytotoxic T cells carry a
  // large share of the clearance once the adaptive response starts.
  virus: {
    growthPerDay: 0.78,
    carryingCapacity: 1400,
    innateClearance: 0.1,
    antibodyClearance: 0.016,
    tCellClearance: 0.018,
  },
  // Many bacteria live outside cells, where neutrophils, macrophages
  // and antibody tagging are especially effective.
  bacteria: {
    growthPerDay: 0.62,
    carryingCapacity: 1200,
    innateClearance: 0.22,
    antibodyClearance: 0.018,
    tCellClearance: 0.007,
  },
  // The fungal example grows more slowly and is handled heavily by
  // phagocytes such as neutrophils and macrophages.
  fungus: {
    growthPerDay: 0.42,
    carryingCapacity: 900,
    innateClearance: 0.2,
    antibodyClearance: 0.013,
    tCellClearance: 0.01,
  },
};

const MEMORY_STRENGTH: Record<Preparation, number> = {
  none: 0,
  vaccine: 0.82,
  prior: 1,
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const logistic = (value: number) => 1 / (1 + Math.exp(-value));

export function simulateImmuneWave(scenario: ImmuneScenario): ImmuneWave {
  const profile = PATHOGENS[scenario.pathogen];
  const dose = clamp(Math.round(scenario.dose), 10, 100);
  const memory = MEMORY_STRENGTH[scenario.preparation];
  const memoryMatch = memory * (scenario.variant ? 0.38 : 1);
  const responseDelayDays =
    memory === 0 ? 5 : scenario.variant ? 3.4 : 2;
  const maxAntibodies = memory === 0 ? 95 : 84 + 28 * memoryMatch;
  const baselineAntibodies = 24 * memoryMatch;

  const points: ImmunePoint[] = [];
  let pathogenLoad = dose;
  let peakLoad = dose;
  let peakDay = 0;
  let clearanceDay: number | null = null;
  let maxSymptoms = 0;

  // Half-day steps keep the animation and chart smooth while the whole
  // wave remains small enough to recompute instantly on every control.
  for (let step = 0; step <= 28; step++) {
    const day = step / 2;
    let antibodies =
      baselineAntibodies +
      (maxAntibodies - baselineAntibodies) *
        logistic(1.2 * (day - (responseDelayDays + 2)));

    // In a first encounter there is no useful specific antibody level
    // before B cells have been activated and plasma cells expand.
    if (memory === 0 && day < responseDelayDays) {
      antibodies = Math.min(antibodies, 2 + day);
    }

    const adaptiveResponse = logistic(1.35 * (day - responseDelayDays));
    const whiteCellActivity = clamp(
      24 +
        42 * (1 - Math.exp(-pathogenLoad / 260)) +
        34 * adaptiveResponse * (0.45 + 0.55 * Math.max(memoryMatch, 0.25)),
      0,
      100,
    );
    let symptoms = clamp(
      8 +
        58 * (1 - Math.exp(-pathogenLoad / 420)) +
        18 * adaptiveResponse * (1 - Math.exp(-pathogenLoad / 500)),
      0,
      100,
    );
    if (pathogenLoad < 1) symptoms = Math.min(symptoms, 8);

    points.push({
      day,
      pathogenLoad,
      antibodies,
      whiteCellActivity,
      symptoms,
      adaptiveResponse,
    });

    if (pathogenLoad > peakLoad) {
      peakLoad = pathogenLoad;
      peakDay = day;
    }
    if (clearanceDay === null && day > 0 && pathogenLoad < 1) {
      clearanceDay = day;
    }
    maxSymptoms = Math.max(maxSymptoms, symptoms);
    if (step === 28) break;

    const growth =
      profile.growthPerDay * (1 - pathogenLoad / profile.carryingCapacity);
    const innateClearance =
      profile.innateClearance *
      (0.65 + 0.35 * (1 - Math.exp(-pathogenLoad / 300)));
    const antibodyClearance =
      profile.antibodyClearance *
      antibodies *
      (memory === 0 ? 0.3 + 0.7 * adaptiveResponse : 1);
    const tCellClearance =
      profile.tCellClearance *
      100 *
      adaptiveResponse *
      (0.35 + 0.65 * Math.max(memoryMatch, 0.2));

    pathogenLoad = Math.max(
      0.05,
      pathogenLoad *
        Math.exp(
          (growth - innateClearance - antibodyClearance - tCellClearance) *
            0.5,
        ),
    );
  }

  const finalPoint = points[points.length - 1] as ImmunePoint;
  return {
    points,
    summary: {
      peakLoad,
      peakDay,
      clearanceDay,
      maxSymptoms,
      finalAntibodies: finalPoint.antibodies,
      responseDelayDays,
      memoryMatch,
    },
  };
}
