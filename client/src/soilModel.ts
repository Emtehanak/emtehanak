// نموذج مختبر التربة والزراعة — the pure soil & agriculture model.
// (Batch queue #13 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// A simplified but agronomically honest teaching model, with every
// approximation named:
//
//  • Texture is the sand / silt / clay split of the mineral soil
//    (always normalised to 100%). Particle sizes: sand 2–0.05 mm,
//    silt 0.05–0.002 mm, clay below 0.002 mm. Class names follow a
//    simplified USDA-style rule set. Field capacity and wilting
//    point (volume %) rise with silt and especially clay, so clay
//    holds the most water but drains and aerates worst; sand is the
//    reverse; loam balances all three — which is why farmers prize it.
//  • pH is logarithmic: each whole unit is a tenfold change in
//    acidity. Nutrient availability peaks near pH 6–7 for most
//    crops: phosphorus locks up with iron/aluminium in strong acid
//    and with calcium in alkali, iron/manganese/zinc become
//    unavailable in alkaline soil (lime-induced chlorosis), and
//    soluble aluminium turns toxic below about pH 5.5. Lime raises
//    pH (more needed on clay, which buffers), elemental sulfur
//    lowers it slowly as soil bacteria oxidise it to acid.
//  • NPK: nitrogen builds leaves and protein, phosphorus roots,
//    flowers and energy transfer, potassium water regulation,
//    disease resistance and fruit quality. Yield response to each
//    nutrient follows a Mitscherlich diminishing-returns curve, and
//    the scarcest factor limits the crop (Liebig's law of the
//    minimum) — extra nitrogen cannot replace missing potassium.
//    Legumes (faba bean) fix their own nitrogen with root-nodule
//    bacteria, so they need almost no nitrogen fertiliser.
//  • Irrigation: only the fraction that reaches the root zone
//    counts — flood ≈55%, sprinkler ≈75%, drip ≈90% application
//    efficiency in this teaching model. The root-zone bucket holds
//    plant-available water between field capacity and wilting
//    point; water above field capacity drains away (carrying
//    nitrate with it), and crops stress once roughly half the
//    available water is gone (readily available water).
//  • Crop potentials and needs are typical Egyptian teaching values
//    per feddan (1 feddan = 4,200 m²): wheat ≈3 t grain, maize
//    ≈3.5 t, tomato ≈25 t fruit, potato ≈12 t tubers, seed cotton
//    ≈1.2 t, faba bean ≈1.5 t. They are for learning the trade-offs,
//    not a fertiliser prescription for a real field.

export interface Texture {
  sand: number; // %
  silt: number; // %
  clay: number; // %
}

export function normaliseTexture(t: Texture): Texture {
  const sand = Math.max(0, t.sand);
  const silt = Math.max(0, t.silt);
  const clay = Math.max(0, t.clay);
  const total = sand + silt + clay;
  if (total <= 0) return { sand: 40, silt: 40, clay: 20 };
  return {
    sand: (sand / total) * 100,
    silt: (silt / total) * 100,
    clay: (clay / total) * 100,
  };
}

export type TextureClass =
  | "sand" | "loamySand" | "sandyLoam" | "loam"
  | "siltLoam" | "silt" | "clayLoam" | "clay";

// Simplified USDA-style classification for teaching.
export function classifyTexture(raw: Texture): TextureClass {
  const { sand, silt, clay } = normaliseTexture(raw);
  if (clay >= 40) return "clay";
  if (sand >= 85) return "sand";
  if (silt >= 80) return "silt";
  if (clay >= 27 && sand <= 45) return "clayLoam";
  if (sand >= 70) return "loamySand";
  if (silt >= 50) return "siltLoam";
  if (sand >= 52 && clay < 20) return "sandyLoam";
  return "loam";
}

export interface TextureProps {
  fieldCapacityPct: number; // volume % water held after drainage
  wiltingPointPct: number; // volume % below which plants wilt
  availableWaterPct: number; // field capacity − wilting point
  drainage: number; // 0..100 score, higher drains faster
  aeration: number; // 0..100 score
  nutrientHolding: number; // 0..100 score (CEC proxy)
  workability: number; // 0..100 score, ease of tillage
}

export function textureProps(raw: Texture): TextureProps {
  const { sand, silt, clay } = normaliseTexture(raw);
  const fieldCapacityPct = Math.min(42, 7 + 0.22 * silt + 0.38 * clay);
  const wiltingPointPct = Math.min(26, 2.5 + 0.07 * silt + 0.3 * clay);
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  return {
    fieldCapacityPct,
    wiltingPointPct,
    availableWaterPct: Math.max(0, fieldCapacityPct - wiltingPointPct),
    drainage: clamp(8 + 0.95 * sand - 0.55 * clay),
    aeration: clamp(12 + 0.85 * sand - 0.5 * clay),
    nutrientHolding: clamp(6 + 1.7 * clay + 0.35 * silt),
    workability: clamp(105 - 1.5 * Math.abs(clay - 18) - 0.35 * Math.max(0, sand - 70)),
  };
}

// ------------------------------------------------------------------
// pH and nutrient availability (0..1 factors).
// ------------------------------------------------------------------
export interface PhAvailability {
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  iron: number;
  aluminiumToxicity: number; // 0..1 risk
  overall: number; // mean of N/P/K availability
}

const bell = (ph: number, peak: number, width: number) =>
  Math.exp(-((ph - peak) ** 2) / (2 * width * width));

export function phAvailability(ph: number): PhAvailability {
  const p = Math.max(3, Math.min(10, ph));
  const nitrogen = 0.25 + 0.75 * bell(p, 6.8, 1.6);
  const phosphorus = 0.12 + 0.88 * bell(p, 6.5, 1.05);
  const potassium = 0.3 + 0.7 * bell(p, 7.0, 1.9);
  const iron = Math.max(0.04, Math.min(1, 1.25 - 0.22 * Math.max(0, p - 5.2) ** 1.6));
  const aluminiumToxicity = Math.max(0, Math.min(1, (5.6 - p) / 1.4));
  return {
    nitrogen, phosphorus, potassium, iron, aluminiumToxicity,
    overall: (nitrogen + phosphorus + potassium) / 3,
  };
}

export type PhClass = "strongAcid" | "acid" | "slightAcid" | "neutral" | "alkaline" | "strongAlkaline";

export function classifyPh(ph: number): PhClass {
  if (ph < 5) return "strongAcid";
  if (ph < 6) return "acid";
  if (ph < 6.8) return "slightAcid";
  if (ph <= 7.3) return "neutral";
  if (ph <= 8.2) return "alkaline";
  return "strongAlkaline";
}

// Amendment to move pH toward the 6.5 target, per feddan. Clay
// buffers pH, so clay soils need more lime per unit change.
export interface Amendment {
  kind: "lime" | "sulfur" | "none";
  amountKgPerFeddan: number;
}

export function amendmentFor(ph: number, clayPct: number, target = 6.5): Amendment {
  const clay = Math.max(0, Math.min(100, clayPct));
  if (ph < target - 0.15) {
    // tonnes of ground limestone per feddan ≈ 0.9–1.9 t per pH unit
    const tonnes = (target - ph) * (0.85 + clay / 55);
    return { kind: "lime", amountKgPerFeddan: Math.round(tonnes * 1000) };
  }
  if (ph > target + 0.15) {
    // elemental sulfur works slowly and is used in far smaller doses
    const kg = (ph - target) * (140 + clay * 2.2);
    return { kind: "sulfur", amountKgPerFeddan: Math.round(kg) };
  }
  return { kind: "none", amountKgPerFeddan: 0 };
}

// ------------------------------------------------------------------
// Crops, NPK and yield.
// ------------------------------------------------------------------
export type CropId = "wheat" | "maize" | "tomato" | "potato" | "cotton" | "faba";

export interface Crop {
  id: CropId;
  potentialTPerFeddan: number;
  needN: number; // kg N / feddan for the season
  needP: number; // kg P2O5 / feddan
  needK: number; // kg K2O / feddan
  waterMm: number; // seasonal crop water need, mm
  phLow: number;
  phHigh: number;
  legume: boolean;
}

export const CROPS: Record<CropId, Crop> = {
  wheat: { id: "wheat", potentialTPerFeddan: 3.0, needN: 75, needP: 30, needK: 24, waterMm: 450, phLow: 6.0, phHigh: 7.5, legume: false },
  maize: { id: "maize", potentialTPerFeddan: 3.5, needN: 120, needP: 30, needK: 48, waterMm: 600, phLow: 5.8, phHigh: 7.2, legume: false },
  tomato: { id: "tomato", potentialTPerFeddan: 25, needN: 120, needP: 60, needK: 120, waterMm: 600, phLow: 6.0, phHigh: 6.8, legume: false },
  potato: { id: "potato", potentialTPerFeddan: 12, needN: 150, needP: 60, needK: 96, waterMm: 500, phLow: 5.0, phHigh: 6.5, legume: false },
  cotton: { id: "cotton", potentialTPerFeddan: 1.2, needN: 60, needP: 30, needK: 48, waterMm: 700, phLow: 6.0, phHigh: 7.8, legume: false },
  faba: { id: "faba", potentialTPerFeddan: 1.5, needN: 15, needP: 30, needK: 24, waterMm: 400, phLow: 6.5, phHigh: 7.5, legume: true },
};

// What a medium-fertility soil itself supplies before fertiliser.
export const SOIL_SUPPLY = { n: 20, p: 10, k: 30 };

export type IrrigationMethod = "flood" | "sprinkler" | "drip";
export const IRRIGATION_EFFICIENCY: Record<IrrigationMethod, number> = {
  flood: 0.55,
  sprinkler: 0.75,
  drip: 0.9,
};

// Mitscherlich diminishing-returns factor, normalised so that
// meeting the need exactly gives 1.
export function nutrientFactor(available: number, need: number): number {
  if (need <= 0) return 1;
  const ratio = Math.max(0, available) / need;
  const f = (1 - Math.exp(-3 * ratio)) / (1 - Math.exp(-3));
  return Math.min(1, f);
}

export interface CropInput {
  crop: CropId;
  fertN: number; // kg N / feddan applied
  fertP: number; // kg P2O5 / feddan
  fertK: number; // kg K2O / feddan
  ph: number;
  irrigationMm: number; // water applied over the season
  method: IrrigationMethod;
}

export interface CropResult {
  factorN: number;
  factorP: number;
  factorK: number;
  factorWater: number;
  factorPh: number;
  limiting: "n" | "p" | "k" | "water" | "ph";
  yieldFraction: number; // 0..1 of potential
  yieldTPerFeddan: number;
  effectiveWaterMm: number;
  waterProductivityKgPerM3: number; // kg yield per m³ applied
  excessN: number; // kg N applied beyond need (leaching risk)
}

export function growCrop(input: CropInput): CropResult {
  const crop = CROPS[input.crop];
  const avail = phAvailability(input.ph);
  // pH scales how much of the applied nutrient the plant can reach.
  const effN = (SOIL_SUPPLY.n + Math.max(0, input.fertN)) * (0.45 + 0.55 * avail.nitrogen);
  const effP = (SOIL_SUPPLY.p + Math.max(0, input.fertP)) * (0.3 + 0.7 * avail.phosphorus);
  const effK = (SOIL_SUPPLY.k + Math.max(0, input.fertK)) * (0.5 + 0.5 * avail.potassium);
  const factorN = nutrientFactor(effN, crop.needN);
  const factorP = nutrientFactor(effP, crop.needP);
  const factorK = nutrientFactor(effK, crop.needK);

  const effectiveWaterMm = Math.max(0, input.irrigationMm) * IRRIGATION_EFFICIENCY[input.method];
  const waterRatio = effectiveWaterMm / crop.waterMm;
  // Too little: stress. Far too much: waterlogging + leaching.
  const factorWater = waterRatio <= 1
    ? nutrientFactor(effectiveWaterMm, crop.waterMm)
    : Math.max(0.55, 1 - 0.35 * (waterRatio - 1));

  const phMid = (crop.phLow + crop.phHigh) / 2;
  const phHalf = Math.max(0.4, (crop.phHigh - crop.phLow) / 2);
  const phDist = Math.max(0, Math.abs(input.ph - phMid) - phHalf);
  const factorPh = Math.max(0.35, 1 - 0.28 * phDist - 0.35 * avail.aluminiumToxicity);

  const factors: [CropResult["limiting"], number][] = [
    ["n", factorN], ["p", factorP], ["k", factorK],
    ["water", factorWater], ["ph", factorPh],
  ];
  const limiting = factors.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
  // Liebig-leaning combination: the minimum dominates, the rest
  // still matter a little.
  const minF = Math.min(factorN, factorP, factorK, factorWater, factorPh);
  const geo = Math.pow(factorN * factorP * factorK * factorWater * factorPh, 1 / 5);
  const yieldFraction = Math.max(0, Math.min(1, 0.65 * minF + 0.35 * geo));
  const yieldTPerFeddan = crop.potentialTPerFeddan * yieldFraction;
  // 1 mm over a feddan (4,200 m²) = 4.2 m³.
  const appliedM3 = Math.max(1, input.irrigationMm) * 4.2;
  return {
    factorN, factorP, factorK, factorWater, factorPh,
    limiting, yieldFraction, yieldTPerFeddan, effectiveWaterMm,
    waterProductivityKgPerM3: (yieldTPerFeddan * 1000) / appliedM3,
    excessN: Math.max(0, SOIL_SUPPLY.n + input.fertN - crop.needN * 1.25),
  };
}

// ------------------------------------------------------------------
// Irrigation bucket: 8 weeks of root-zone water balance.
// ------------------------------------------------------------------
export interface BucketInput {
  texture: Texture;
  rootDepthMm: number;
  weeklyEtMm: number; // crop evapotranspiration per week
  weeklyIrrigationMm: number; // applied per week
  method: IrrigationMethod;
  weeks?: number;
}

export interface BucketWeek {
  moistureMm: number; // plant-available water left at week end
  drainageMm: number;
  stressed: boolean;
}

export interface BucketResult {
  capacityMm: number; // plant-available water the root zone can hold
  readilyAvailableMm: number; // stress begins below capacity − this
  weeks: BucketWeek[];
  totalAppliedMm: number;
  totalDrainageMm: number;
  stressWeeks: number;
  finalMoistureMm: number;
}

export function runBucket(input: BucketInput): BucketResult {
  const props = textureProps(input.texture);
  const capacityMm = (props.availableWaterPct / 100) * input.rootDepthMm;
  const readilyAvailableMm = capacityMm * 0.5;
  const stressLine = capacityMm - readilyAvailableMm;
  const eff = IRRIGATION_EFFICIENCY[input.method];
  const nWeeks = input.weeks ?? 8;
  let moisture = capacityMm * 0.6; // start mid-range, above stress
  const weeks: BucketWeek[] = [];
  let totalDrainageMm = 0;
  let stressWeeks = 0;
  for (let w = 0; w < nWeeks; w++) {
    moisture += Math.max(0, input.weeklyIrrigationMm) * eff;
    let drainage = 0;
    if (moisture > capacityMm) {
      drainage = moisture - capacityMm;
      moisture = capacityMm;
    }
    moisture -= Math.max(0, input.weeklyEtMm);
    if (moisture < 0) moisture = 0;
    const stressed = moisture < stressLine;
    if (stressed) stressWeeks++;
    totalDrainageMm += drainage;
    weeks.push({ moistureMm: moisture, drainageMm: drainage, stressed });
  }
  return {
    capacityMm, readilyAvailableMm, weeks,
    totalAppliedMm: Math.max(0, input.weeklyIrrigationMm) * nWeeks,
    totalDrainageMm, stressWeeks, finalMoistureMm: moisture,
  };
}
