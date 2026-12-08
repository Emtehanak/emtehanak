// نموذج خلية النحل والتلقيح — the pure bee-colony model.
// (Batch queue #10 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Real, checkable bee biology in numbers:
//  • Colony castes: one queen, tens of thousands of workers (all
//    female), and a few hundred drones (male) in season.
//  • A worker's jobs change with age: cleaner (days 1–3), nurse
//    (4–12), builder / wax & food handling (12–18), guard (18–21),
//    forager (21 until death at ~6 weeks in summer).
//  • The waggle dance: the angle of the waggle run against the
//    vertical on the comb equals the angle between the sun and the
//    food source; the waggle duration grows with distance — roughly
//    one second of waggle per kilometre (about 75 ms per 100 m in
//    many races; we use the round teaching figure and say so).
//    Very close food (under ~50 m) gets a round dance instead.
//  • Pollination: fruit set rises with bee visits and saturates;
//    crops differ in how much they depend on insect pollinators.
//  • Honey: nectar is mostly water (~80%); bees evaporate it down
//    to about 17.5% water, so honey mass = nectar solids / 0.825.

export type CasteId = "queen" | "worker" | "drone";

export interface Caste {
  id: CasteId;
  countTypical: number; // in a strong summer colony
  lifespanDays: number; // typical adult lifespan
  abdomenMm: number; // rough body length, mm
}

export const CASTES: Caste[] = [
  { id: "queen", countTypical: 1, lifespanDays: 4 * 365, abdomenMm: 20 },
  { id: "worker", countTypical: 50000, lifespanDays: 42, abdomenMm: 15 },
  { id: "drone", countTypical: 500, lifespanDays: 60, abdomenMm: 17 },
];

export function casteShare(id: CasteId): number {
  const total = CASTES.reduce((s, c) => s + c.countTypical, 0);
  const c = CASTES.find((x) => x.id === id);
  return c ? c.countTypical / total : 0;
}

// Eggs the queen can lay per day at peak season.
export const QUEEN_EGGS_PER_DAY = 2000;

// Worker age jobs (days since emergence).
export interface WorkerJob {
  id: string;
  fromDay: number;
  toDay: number;
}
export const WORKER_JOBS: WorkerJob[] = [
  { id: "cleaner", fromDay: 1, toDay: 3 },
  { id: "nurse", fromDay: 4, toDay: 12 },
  { id: "builder", fromDay: 12, toDay: 18 },
  { id: "guard", fromDay: 18, toDay: 21 },
  { id: "forager", fromDay: 21, toDay: 42 },
];

export function workerJobAt(ageDays: number): WorkerJob {
  const job =
    WORKER_JOBS.find((j) => ageDays >= j.fromDay && ageDays < j.toDay) ??
    WORKER_JOBS[WORKER_JOBS.length - 1];
  return job as WorkerJob;
}

// ---- Waggle dance ----
// Teaching approximation: ~1 s of waggle run ≈ 1 km.
export const WAGGLE_SEC_PER_KM = 1;
// Food closer than this gets a round dance (no direction given).
export const ROUND_DANCE_MAX_M = 50;

export function waggleDurationSec(distanceM: number): number {
  return (distanceM / 1000) * WAGGLE_SEC_PER_KM;
}
export function distanceFromWaggle(durationSec: number): number {
  return (durationSec / WAGGLE_SEC_PER_KM) * 1000;
}
export function danceType(distanceM: number): "round" | "waggle" {
  return distanceM < ROUND_DANCE_MAX_M ? "round" : "waggle";
}
// Normalise an angle to (-180, 180].
export function normAngle(deg: number): number {
  let a = ((deg + 540) % 360) - 180;
  if (a === -180) a = 180;
  return a;
}
// Compass bearing of the food = sun bearing + waggle angle (the
// waggle angle is measured from the sun direction, signed).
export function foodBearing(sunBearing: number, waggleAngle: number): number {
  return ((sunBearing + waggleAngle) % 360 + 360) % 360;
}

// ---- Pollination & crop yield ----
export interface Crop {
  id: string;
  // Share of yield lost with no insect pollinators at all (0..1).
  dependence: number;
  // Bee visits per flower needed to approach full set.
  visitsForFull: number;
}
export const CROPS: Crop[] = [
  { id: "almond", dependence: 0.95, visitsForFull: 12 },
  { id: "apple", dependence: 0.85, visitsForFull: 8 },
  { id: "strawberry", dependence: 0.7, visitsForFull: 10 },
  { id: "cucumber", dependence: 0.8, visitsForFull: 9 },
  { id: "wheat", dependence: 0.05, visitsForFull: 1 },
];

// Fruit set as % of the crop's maximum: wind/self pollination gives
// the (1-dependence) floor; bee visits add the rest with saturation.
export function fruitSetPct(crop: Crop, visitsPerFlower: number): number {
  const floor = (1 - crop.dependence) * 100;
  const beePart = crop.dependence * 100 * (1 - Math.exp(-visitsPerFlower / (crop.visitsForFull / 3)));
  return Math.min(100, floor + beePart);
}

// Roughly: one strong hive sends out this many foragers on a good day.
export const FORAGERS_PER_HIVE = 10000;
// Flowers a forager visits per trip (typical range 50–100).
export const FLOWERS_PER_TRIP = 75;

// ---- Honey ----
export const NECTAR_WATER_PCT = 80;
export const HONEY_WATER_PCT = 17.5;
// Honey mass from a mass of nectar: solids are conserved.
export function honeyFromNectarKg(nectarKg: number, nectarWaterPct = NECTAR_WATER_PCT): number {
  const solids = nectarKg * (1 - nectarWaterPct / 100);
  return solids / (1 - HONEY_WATER_PCT / 100);
}
export function waterEvaporatedKg(nectarKg: number, nectarWaterPct = NECTAR_WATER_PCT): number {
  return nectarKg - honeyFromNectarKg(nectarKg, nectarWaterPct);
}
// A forager's nectar load per trip, mg (about 40 mg).
export const NECTAR_LOAD_MG = 40;
export function tripsForHoneyKg(honeyKg: number): number {
  // Nectar needed for that honey, divided by one load.
  const nectarKg = honeyKg / (honeyFromNectarKg(1) || 1);
  return Math.round((nectarKg * 1e6) / NECTAR_LOAD_MG);
}
// One worker makes about 1/12 teaspoon of honey in her whole life.
export const LIFETIME_HONEY_TSP = 1 / 12;
