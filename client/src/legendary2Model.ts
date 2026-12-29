// Pure models for the «ميزات متقدمة» waves 2–3 (2026-12-29): real
// physics/economics/ecology formulas, kept separate from the screens
// so they can be unit-checked headlessly (bun) against known values.

// ---------- 1) Earth→Mars Hohmann transfer (real orbital mechanics) ----------
export const AU_KM = 149_597_870.7;
export const MARS_AU = 1.523679;
const MU_SUN = 1.32712440018e11; // km^3/s^2

export interface MarsPlan {
  dvDepartKmS: number; dvArriveKmS: number; dvTotalKmS: number;
  transferDays: number; phaseAngleDeg: number; synodicDays: number;
  distanceKm: number; lightMinutes: number;
}
export function marsHohmann(): MarsPlan {
  const r1 = AU_KM, r2 = MARS_AU * AU_KM, a = (r1 + r2) / 2;
  const vEarth = Math.sqrt(MU_SUN / r1);
  const vMars = Math.sqrt(MU_SUN / r2);
  const vPeri = Math.sqrt(MU_SUN * (2 / r1 - 1 / a));
  const vApo = Math.sqrt(MU_SUN * (2 / r2 - 1 / a));
  const transferDays = Math.PI * Math.sqrt((a ** 3) / MU_SUN) / 86400;
  const marsYear = 686.98, earthYear = 365.256;
  const synodicDays = 1 / Math.abs(1 / earthYear - 1 / marsYear);
  // Mars must lead Earth by this angle at departure so both arrive together.
  const phaseAngleDeg = 180 - (360 / marsYear) * transferDays;
  const distanceKm = Math.abs(r2 - r1);
  return {
    dvDepartKmS: vPeri - vEarth, dvArriveKmS: vMars - vApo,
    dvTotalKmS: (vPeri - vEarth) + (vMars - vApo),
    transferDays, phaseAngleDeg, synodicDays, distanceKm,
    lightMinutes: distanceKm / 299_792.458 / 60,
  };
}
/** Tsiolkovsky: propellant needed for dv with a given Isp and dry mass. */
export function propellantKg(dryKg: number, dvKmS: number, ispSec: number): number {
  const ve = ispSec * 9.80665 / 1000; // km/s
  return dryKg * (Math.exp(dvKmS / ve) - 1);
}

// ---------- 2) Invention lab physics ----------
export interface InventionResult {
  powerW: number; torqueNm: number; energyWh: number; massKg: number;
  cost: number; score: number; verdict: "great" | "works" | "weak" | "fail";
}
export function inventionTest(goal: "lift" | "move" | "pump" | "light",
  powerW: number, gearRatio: number, batteryWh: number, massKg: number, cost: number): InventionResult {
  const eff = 0.82; // motor+gear efficiency
  const torqueNm = (powerW * eff * gearRatio) / 60; // at 60 rpm output shaft
  const energyWh = batteryWh;
  // Goal thresholds from real physics: lift 20 kg at 0.5 m/s needs
  // m·g·v ≈ 98 W; move a 60 kg cart at 3 m/s vs rolling friction
  // (μ=0.02) ≈ 35 W + acceleration; pump 10 L/min up 5 m ≈ 8.2 W
  // hydraulic (≈40 W with losses); light a room ≈ 30 W of LED.
  const need = { lift: 98, move: 90, pump: 40, light: 30 }[goal];
  const ratio = (powerW * eff) / need;
  const runtimeH = powerW > 0 ? batteryWh / powerW : 0;
  let score = Math.min(60, ratio * 45) + Math.min(25, runtimeH * 6) + Math.max(0, 15 - cost / 400);
  if (goal === "lift" && torqueNm < 20) score -= 25; // can't hold the load
  score = Math.max(0, Math.min(100, Math.round(score)));
  const verdict = score >= 80 ? "great" : score >= 55 ? "works" : score >= 30 ? "weak" : "fail";
  return { powerW, torqueNm, energyWh, massKg, cost, score, verdict };
}

// ---------- 6) Fitness rep counting (joint-angle state machine) ----------
export function jointAngleDeg(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  const v1x = ax - bx, v1y = ay - by, v2x = cx - bx, v2y = cy - by;
  const dot = v1x * v2x + v1y * v2y;
  const m = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (m === 0) return 180;
  return Math.acos(Math.max(-1, Math.min(1, dot / m))) * 180 / Math.PI;
}
export interface RepCounter { phase: "up" | "down"; reps: number; bestDepth: number }
export function repStep(state: RepCounter, angle: number, downBelow: number, upAbove: number): RepCounter {
  const bestDepth = Math.min(state.bestDepth, angle);
  if (state.phase === "up" && angle < downBelow) return { phase: "down", reps: state.reps, bestDepth };
  if (state.phase === "down" && angle > upAbove) return { phase: "up", reps: state.reps + 1, bestDepth };
  return { ...state, bestDepth };
}

// ---------- 8) Virtual portfolio on real prices ----------
export interface Holding { symbol: string; shares: number; avgCost: number }
export function portfolioValue(cash: number, holdings: Holding[], prices: Record<string, number>): number {
  return cash + holdings.reduce((s, h) => s + h.shares * (prices[h.symbol] ?? h.avgCost), 0);
}
export function encodeChallenge(cash: number, holdings: Holding[], startValue: number): string {
  const payload = JSON.stringify({ c: Math.round(cash), h: holdings.map((h) => [h.symbol, h.shares, Math.round(h.avgCost * 100) / 100]), s: startValue });
  return btoa(unescape(encodeURIComponent(payload))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function decodeChallenge(code: string): { cash: number; holdings: Holding[]; startValue: number } | null {
  try {
    const b64 = code.trim().replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(decodeURIComponent(escape(atob(b64)))) as { c: number; h: [string, number, number][]; s: number };
    if (typeof payload.c !== "number" || !Array.isArray(payload.h)) return null;
    return {
      cash: payload.c, startValue: payload.s || 100000,
      holdings: payload.h.map(([symbol, shares, avgCost]) => ({ symbol: String(symbol), shares: Number(shares), avgCost: Number(avgCost) })),
    };
  } catch { return null; }
}

// ---------- 9) Deep dive physics ----------
export function divePressureBar(depthM: number): number {
  return 1 + depthM / 10.06; // seawater: +1 bar per ~10.06 m
}
export function diveTempC(depthM: number): number {
  // Red Sea surface ~27°C, thermocline to ~21.5°C deep water (the Red
  // Sea stays warm at depth because of its sill — a real oddity).
  if (depthM <= 30) return 27 - depthM * 0.06;
  if (depthM <= 200) return 25.2 - (depthM - 30) * 0.02;
  return Math.max(21.5, 21.8 - (depthM - 200) * 0.0004);
}
export function diveLightPct(depthM: number): number {
  return Math.max(0, 100 * Math.exp(-depthM / 28)); // clear Red Sea water
}

// ---------- 10) Universe scale ----------
export function lightTravelLabel(km: number): { value: number; unit: "sec" | "min" | "hour" | "day" | "year" } {
  const sec = km / 299_792.458;
  if (sec < 120) return { value: sec, unit: "sec" };
  if (sec < 7200) return { value: sec / 60, unit: "min" };
  if (sec < 172800) return { value: sec / 3600, unit: "hour" };
  if (sec < 63072000) return { value: sec / 86400, unit: "day" };
  return { value: sec / 31557600, unit: "year" };
}

// ---------- B2) Future city 2050 ----------
export interface CityResult { co2: number; temp: number; traffic: number; happiness: number; score: number }
export function futureCity(energy: number, transport: number, green: number, water: number, housing: number): CityResult {
  // Each slider 0..100 = investment level. Baselines: a 2025 city.
  const co2 = Math.max(2, 100 - energy * 0.55 - transport * 0.3 - green * 0.15);
  const temp = Math.max(0, 2.4 - green * 0.014 - energy * 0.006);
  const traffic = Math.max(5, 100 - transport * 0.75 - housing * 0.1);
  const happiness = Math.min(100, 30 + green * 0.25 + housing * 0.2 + water * 0.15 + transport * 0.15 - Math.max(0, co2 - 60) * 0.2);
  const score = Math.round(Math.max(0, Math.min(100,
    (100 - co2) * 0.3 + (100 - traffic) * 0.2 + happiness * 0.3 + (100 - temp * 30) * 0.2)));
  return { co2: Math.round(co2), temp: Math.round(temp * 10) / 10, traffic: Math.round(traffic), happiness: Math.round(happiness), score };
}

// ---------- B5) Smart farmer ----------
export function cropYield(baseYield: number, waterPct: number, fertilizer: number, pestLossPct: number): number {
  const waterFactor = waterPct >= 100 ? 1 : Math.max(0.25, waterPct / 100);
  const fertFactor = 0.7 + Math.min(0.45, fertilizer / 200);
  return Math.round(baseYield * waterFactor * fertFactor * (1 - pestLossPct / 100));
}

// ---------- B6) Fighter-pilot flight physics ----------
export function liftNewtons(speedMs: number, wingM2: number, cl: number, rho = 1.225): number {
  return 0.5 * rho * speedMs * speedMs * wingM2 * cl;
}
export function stallSpeedMs(weightKg: number, wingM2: number, clMax = 1.6, rho = 1.225): number {
  return Math.sqrt((2 * weightKg * 9.81) / (rho * wingM2 * clMax));
}

// ---------- B9) Entrepreneur ----------
export function businessMonth(price: number, unitCost: number, marketing: number, quality: number, month: number): { units: number; revenue: number; profit: number } {
  const demandBase = 400 * (0.5 + quality / 100) * (1 + Math.min(1.2, marketing / 4000));
  const priceFactor = Math.max(0.1, Math.exp(-(price - unitCost * 1.8) / (unitCost * 1.5 + 1)));
  const growth = 1 + Math.min(0.8, month * 0.06);
  const units = Math.round(demandBase * priceFactor * growth);
  const revenue = units * price;
  const profit = units * (price - unitCost) - marketing - 3000; // rent+salaries
  return { units, revenue, profit: Math.round(profit) };
}

// ---------- B10) Nature guardian ----------
export function speciesNext(pop: number, carrying: number, threat: number, protection: number): number {
  const growth = 0.12 * pop * (1 - pop / carrying);
  const loss = pop * Math.max(0, threat - protection) / 100;
  return Math.max(0, Math.round(pop + growth - loss));
}
