// نموذج محطة تحلية المياه — the pure water-desalination model.
// (Batch queue #12 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// A simplified but physically honest seawater reverse-osmosis (RO)
// model, with every teaching approximation named:
//
//  • Salinity is total dissolved solids (TDS) in mg/L. Ordinary
//    seawater is about 35,000 mg/L; the Mediterranean is saltier
//    (~38,000) and the Red Sea saltier still (~41,000). Brackish
//    well water may be only a few thousand. A common palatability
//    target for drinking water is below 500 mg/L.
//  • Osmotic pressure is approximated as 0.00077 bar per mg/L of
//    TDS at 25 °C, scaled by absolute temperature. That gives the
//    familiar ~27 bar for 35,000 mg/L seawater. RO only produces
//    permeate when applied pressure exceeds the feed-side osmotic
//    pressure; the excess is the net driving pressure (NDP).
//  • As water leaves through the membrane the remaining feed gets
//    saltier. The log-mean feed-side concentration over a recovery
//    R is Cf · ln(1/(1−R))/R, so higher recovery raises the average
//    osmotic pressure the pump must beat.
//  • Water flux (L/m²/h) = permeability × NDP. Salt passage is
//    modelled as a small, roughly constant salt flux, so permeate
//    TDS rises when water flux is low — the real behaviour of RO
//    membranes. A fouled membrane has lower water permeability and
//    higher salt passage.
//  • Recovery R = permeate ÷ feed. Brine TDS follows salt mass
//    balance exactly: (Cf·Qf − Cp·Qp) ÷ Qb. At 50% recovery the
//    brine is about twice as salty as the sea; the salt never
//    disappears, it leaves in the brine.
//  • Specific energy consumption (SEC, kWh per m³ of permeate)
//    comes from hydraulic power: 1 bar·m³ = 0.02778 kWh. The high-
//    pressure pump (85% efficient) pressurises all the feed; an
//    energy-recovery device (ERD, pressure exchanger, ~95%
//    efficient) returns most of the brine stream's pressure energy.
//    That is why modern seawater RO runs near 2.5–3.5 kWh/m³ with
//    an ERD and much more without one.
//  • Post-treatment targets are operational teaching ranges:
//    pH 7.0–8.5, alkalinity 40–120 mg/L as CaCO₃, calcium
//    20–80 mg/L, free-chlorine residual 0.2–0.5 mg/L. Raw permeate
//    is mineral-poor and can be corrosive until remineralised.

export const SEAWATER_TDS = 35000;
export const MEDITERRANEAN_TDS = 38000;
export const RED_SEA_TDS = 41000;
export const BRACKISH_TDS = 3000;
export const DRINKING_TDS_TARGET = 500;

// Osmotic pressure coefficient at 25 °C, bar per (mg/L TDS).
export const OSMOTIC_BAR_PER_MGL = 0.00077;

export function osmoticPressureBar(tdsMgL: number, tempC = 25): number {
  const tds = Math.max(0, tdsMgL);
  return OSMOTIC_BAR_PER_MGL * tds * ((tempC + 273.15) / 298.15);
}

// Log-mean feed-side concentration factor over recovery R (0..1):
// the feed concentrates from Cf at the inlet to Cf/(1−R) at the
// outlet (complete rejection), and the mean the membrane feels is
// Cf · ln(1/(1−R)) / R.
export function concentrationFactor(recovery: number): number {
  const r = Math.min(0.95, Math.max(0.001, recovery));
  return Math.log(1 / (1 - r)) / r;
}

export function averageFeedTds(feedTds: number, recovery: number): number {
  return feedTds * concentrationFactor(recovery);
}

// Brine TDS from exact salt mass balance.
export function brineTds(
  feedTds: number,
  permeateTds: number,
  recovery: number,
): number {
  const r = Math.min(0.95, Math.max(0, recovery));
  if (r >= 1) return Number.POSITIVE_INFINITY;
  return (feedTds - permeateTds * r) / (1 - r);
}

export type MembraneState = "clean" | "fouled";

// Water permeability A (L/m²/h per bar of NDP) and salt-passage
// coefficient B (L/m²/h equivalent) for the teaching membrane.
export const MEMBRANE: Record<MembraneState, { a: number; b: number }> = {
  clean: { a: 0.85, b: 0.075 },
  fouled: { a: 0.52, b: 0.16 },
};

// The teaching plant: 100 m³/h of feed across 3,500 m² of membrane.
export const FEED_FLOW_M3H = 100;
export const MEMBRANE_AREA_M2 = 3500;

export const PUMP_EFFICIENCY = 0.85;
export const ERD_EFFICIENCY = 0.95;
// Pressure lost across the membrane array before the brine reaches
// the energy-recovery device, bar.
export const ARRAY_PRESSURE_DROP_BAR = 2;
// 1 bar·m³ of hydraulic energy in kWh.
export const KWH_PER_BAR_M3 = 0.02778;

export interface RoInput {
  feedTds: number; // mg/L
  pressureBar: number; // applied feed pressure
  targetRecovery: number; // 0..1, the operator's recovery valve setting
  tempC?: number;
  membrane?: MembraneState;
  energyRecovery?: boolean;
}

export interface RoResult {
  feedOsmoticBar: number; // osmotic pressure of the incoming feed
  averageOsmoticBar: number; // mean feed-side osmotic pressure
  netDrivingBar: number; // applied − average osmotic (can be ≤ 0)
  fluxLmh: number; // water flux, L/m²/h
  permeateFlowM3h: number;
  brineFlowM3h: number;
  actualRecovery: number; // 0..1 actually achieved
  permeateTds: number; // mg/L (0 when nothing flows)
  brineTds: number; // mg/L
  saltRejectionPct: number; // vs feed TDS
  secKwhPerM3: number | null; // null when no permeate is produced
  powerKw: number; // net electrical power draw of the high-pressure train
  scalingRisk: "low" | "medium" | "high";
  flowing: boolean;
}

export function runReverseOsmosis(input: RoInput): RoResult {
  const tempC = input.tempC ?? 25;
  const membrane = MEMBRANE[input.membrane ?? "clean"];
  const feedTds = Math.max(0, input.feedTds);
  const pressure = Math.max(0, input.pressureBar);
  const targetRecovery = Math.min(0.9, Math.max(0.01, input.targetRecovery));

  const feedOsmoticBar = osmoticPressureBar(feedTds, tempC);
  const avgTds = averageFeedTds(feedTds, targetRecovery);
  const averageOsmoticBar = osmoticPressureBar(avgTds, tempC);
  const netDrivingBar = pressure - averageOsmoticBar;

  // Warmer water is less viscous and permeates faster (~3%/°C).
  const tempFactor = Math.max(0.55, 1 + 0.03 * (tempC - 25));
  const fluxLmh = Math.max(0, membrane.a * netDrivingBar * tempFactor);

  // The membrane area caps production; the recovery valve caps it
  // too. Actual recovery is whichever limit bites first.
  const capacityM3h = (fluxLmh * MEMBRANE_AREA_M2) / 1000;
  const permeateFlowM3h = Math.min(FEED_FLOW_M3H * targetRecovery, capacityM3h);
  const actualRecovery = permeateFlowM3h / FEED_FLOW_M3H;
  const brineFlowM3h = FEED_FLOW_M3H - permeateFlowM3h;
  // A trickle below half a percent recovery is not production; the
  // plant is effectively stalled against osmotic pressure.
  const flowing = permeateFlowM3h >= 0.5;

  // Salt passage: a near-constant salt flux diluted by water flux,
  // never saltier than the feed side it came from.
  const permeateTds = flowing
    ? Math.min(avgTds, (membrane.b * avgTds) / (fluxLmh + membrane.b))
    : 0;
  const brine = brineTds(feedTds, permeateTds, actualRecovery);
  const saltRejectionPct = flowing && feedTds > 0
    ? Math.max(0, (1 - permeateTds / feedTds) * 100)
    : 0;

  // Hydraulic power: pump everything, recover the brine's pressure.
  const pumpKw =
    (pressure * FEED_FLOW_M3H * KWH_PER_BAR_M3) / PUMP_EFFICIENCY;
  const recoveredKw = input.energyRecovery
    ? Math.max(0, pressure - ARRAY_PRESSURE_DROP_BAR) *
      brineFlowM3h * KWH_PER_BAR_M3 * ERD_EFFICIENCY
    : 0;
  const powerKw = Math.max(0, pumpKw - recoveredKw);
  const secKwhPerM3 = flowing ? powerKw / permeateFlowM3h : null;

  const scalingRisk: RoResult["scalingRisk"] =
    brine > 75000 ? "high" : brine > 60000 ? "medium" : "low";

  return {
    feedOsmoticBar,
    averageOsmoticBar,
    netDrivingBar,
    fluxLmh,
    permeateFlowM3h,
    brineFlowM3h,
    actualRecovery,
    permeateTds,
    brineTds: brine,
    saltRejectionPct,
    secKwhPerM3,
    powerKw,
    scalingRisk,
    flowing,
  };
}

// ---- Brine management & dilution ----

export interface BrinePlan {
  feedM3PerDay: number;
  brineM3PerDay: number;
  brineTds: number;
  saltTonnesPerDay: number; // salt leaving in the brine
  mixedTds: number; // after mixing with `dilutionRatio` parts seawater
  excessOverSea: number; // mixedTds − ambient seawater TDS
}

// A plant making `permeateM3PerDay` at `recovery` from seawater of
// `feedTds`, discharging brine mixed with `dilutionRatio` volumes
// of ambient seawater per volume of brine (the diffuser's job).
export function brinePlan(
  permeateM3PerDay: number,
  recovery: number,
  feedTds: number,
  dilutionRatio: number,
  permeateTds = 300,
): BrinePlan {
  const r = Math.min(0.9, Math.max(0.05, recovery));
  const feedM3PerDay = permeateM3PerDay / r;
  const brineM3PerDay = feedM3PerDay - permeateM3PerDay;
  const bTds = brineTds(feedTds, permeateTds, r);
  // mg/L × m³ = grams; ÷1e6 → tonnes.
  const saltTonnesPerDay = (bTds * brineM3PerDay) / 1e6;
  const ratio = Math.max(0, dilutionRatio);
  const mixedTds = (bTds + ratio * feedTds) / (1 + ratio);
  return {
    feedM3PerDay,
    brineM3PerDay,
    brineTds: bTds,
    saltTonnesPerDay,
    mixedTds,
    excessOverSea: mixedTds - feedTds,
  };
}

// Dilution ratio needed for the mixture to reach `targetTds`.
export function dilutionNeeded(
  brineTdsValue: number,
  seaTds: number,
  targetTds: number,
): number {
  if (targetTds <= seaTds) return Number.POSITIVE_INFINITY;
  if (brineTdsValue <= targetTds) return 0;
  return (brineTdsValue - targetTds) / (targetTds - seaTds);
}

// ---- Post-treatment (remineralisation + disinfection) ----

export interface PostTreatment {
  ph: number;
  alkalinityMgL: number; // as CaCO₃
  calciumMgL: number;
  chlorineMgL: number; // free residual
}

export interface PostVerdict {
  balanced: boolean;
  corrosive: boolean;
  scaleForming: boolean;
  disinfection: "low" | "good" | "high";
  issues: ("ph" | "alkalinity" | "calcium" | "chlorine")[];
}

export function judgePostTreatment(p: PostTreatment): PostVerdict {
  const issues: PostVerdict["issues"] = [];
  if (p.ph < 7.0 || p.ph > 8.5) issues.push("ph");
  if (p.alkalinityMgL < 40 || p.alkalinityMgL > 120) issues.push("alkalinity");
  if (p.calciumMgL < 20 || p.calciumMgL > 80) issues.push("calcium");
  const disinfection: PostVerdict["disinfection"] =
    p.chlorineMgL < 0.2 ? "low" : p.chlorineMgL > 0.5 ? "high" : "good";
  if (disinfection !== "good") issues.push("chlorine");
  return {
    balanced: issues.length === 0,
    corrosive: p.ph < 7.0 || p.alkalinityMgL < 40 || p.calciumMgL < 20,
    scaleForming: p.ph > 8.5 || p.alkalinityMgL > 120 || p.calciumMgL > 80,
    disinfection,
    issues,
  };
}
