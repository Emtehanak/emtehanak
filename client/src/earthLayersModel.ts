// Pure model for the Earth-layers journey (رحلة طبقات الأرض).
// (Batch queue #4 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Standard textbook values (USGS / PREM-style round numbers):
//   crust       0 – ~35 km     solid silicate rock (granite/basalt)
//   mantle      ~35 – 2,890    solid peridotite that flows slowly
//   outer core  2,890 – 5,150  liquid iron–nickel
//   inner core  5,150 – 6,371  solid iron–nickel (pressure wins)
// Boundaries: Moho ~35 km (5–10 under oceans, 30–70 under
// continents), Gutenberg discontinuity 2,890 km, Lehmann
// discontinuity 5,150 km. Temperature/pressure/density at a depth
// are piecewise-linear interpolations between published anchor
// values — honest approximations, labelled as such in the UI.
// Seismic shadow zones: S-waves cannot cross the liquid outer
// core, so no direct S beyond ~103° from the epicentre; P-waves
// refract through the core and leave a shadow between ~103° and
// ~143°.

export type LayerId = "crust" | "mantle" | "outer" | "inner";

export interface EarthLayer {
  id: LayerId;
  topKm: number;
  bottomKm: number;
  /** Representative temperature range, °C. */
  tempTopC: number;
  tempBottomC: number;
  /** Pressure range, gigapascals. */
  pressureTopGPa: number;
  pressureBottomGPa: number;
  densityTop: number; // g/cm³
  densityBottom: number;
  state: "solid" | "solid-flowing" | "liquid";
}

export const EARTH_RADIUS_KM = 6371;

export const LAYERS: EarthLayer[] = [
  {
    id: "crust", topKm: 0, bottomKm: 35,
    tempTopC: 15, tempBottomC: 400,
    pressureTopGPa: 0, pressureBottomGPa: 1,
    densityTop: 2.7, densityBottom: 3.0, state: "solid",
  },
  {
    id: "mantle", topKm: 35, bottomKm: 2890,
    tempTopC: 500, tempBottomC: 3700,
    pressureTopGPa: 1, pressureBottomGPa: 136,
    densityTop: 3.3, densityBottom: 5.6, state: "solid-flowing",
  },
  {
    id: "outer", topKm: 2890, bottomKm: 5150,
    tempTopC: 4000, tempBottomC: 5200,
    pressureTopGPa: 136, pressureBottomGPa: 330,
    densityTop: 9.9, densityBottom: 12.2, state: "liquid",
  },
  {
    id: "inner", topKm: 5150, bottomKm: 6371,
    tempTopC: 5200, tempBottomC: 6000,
    pressureTopGPa: 330, pressureBottomGPa: 364,
    densityTop: 12.8, densityBottom: 13.1, state: "solid",
  },
];

export function layerById(id: LayerId): EarthLayer {
  return LAYERS.find((l) => l.id === id) ?? (LAYERS[0] as EarthLayer);
}

export function layerAtDepth(depthKm: number): EarthLayer {
  const d = Math.min(EARTH_RADIUS_KM, Math.max(0, depthKm));
  for (const l of LAYERS) {
    if (d < l.bottomKm) return l;
  }
  return LAYERS[LAYERS.length - 1] as EarthLayer;
}

export function layerThicknessKm(l: EarthLayer): number {
  return l.bottomKm - l.topKm;
}

// Anchor points [depthKm, tempC, pressureGPa, density] for the
// probe readouts. Sharp jumps at the core boundaries are kept as
// short ramps so the readout stays continuous while dragging.
const ANCHORS: [number, number, number, number][] = [
  [0, 15, 0, 2.7],
  [35, 450, 1, 3.3],
  [410, 1400, 14, 3.9],
  [660, 1700, 24, 4.4],
  [2000, 2600, 85, 5.0],
  [2890, 3700, 136, 5.6],
  [3000, 4000, 145, 10.0],
  [5150, 5200, 330, 12.2],
  [5300, 5400, 335, 12.8],
  [6371, 6000, 364, 13.1],
];

export interface DepthReading {
  depthKm: number;
  layer: EarthLayer;
  tempC: number;
  pressureGPa: number;
  /** Pressure in atmospheres (1 GPa ≈ 9,869 atm). */
  pressureAtm: number;
  density: number;
}

export function readingAtDepth(depthKm: number): DepthReading {
  const d = Math.min(EARTH_RADIUS_KM, Math.max(0, depthKm));
  let lo = ANCHORS[0] as [number, number, number, number];
  let hi = ANCHORS[ANCHORS.length - 1] as [number, number, number, number];
  for (let i = 0; i < ANCHORS.length - 1; i++) {
    const a = ANCHORS[i] as [number, number, number, number];
    const b = ANCHORS[i + 1] as [number, number, number, number];
    if (d >= a[0] && d <= b[0]) {
      lo = a;
      hi = b;
      break;
    }
  }
  const span = hi[0] - lo[0];
  const f = span === 0 ? 0 : (d - lo[0]) / span;
  const mix = (x: number, y: number) => x + (y - x) * f;
  const pressureGPa = mix(lo[2], hi[2]);
  return {
    depthKm: d,
    layer: layerAtDepth(d),
    tempC: mix(lo[1], hi[1]),
    pressureGPa,
    pressureAtm: pressureGPa * 9869,
    density: mix(lo[3], hi[3]),
  };
}

// ------------------------------------------------------------------
// Seismic evidence: what reaches a station at a given angular
// distance from the epicentre.
// ------------------------------------------------------------------
export type WaveType = "P" | "S";
export type WaveResult = "arrives" | "s-shadow" | "p-shadow" | "through-core";

export const S_SHADOW_START_DEG = 103;
export const P_SHADOW_END_DEG = 143;

export function waveResult(wave: WaveType, angleDeg: number): WaveResult {
  const a = Math.min(180, Math.max(0, angleDeg));
  if (wave === "S") {
    // S-waves need a solid; the liquid outer core blocks them.
    return a <= S_SHADOW_START_DEG ? "arrives" : "s-shadow";
  }
  if (a <= S_SHADOW_START_DEG) return "arrives";
  if (a < P_SHADOW_END_DEG) return "p-shadow";
  return "through-core";
}

/** Deepest hole ever drilled (Kola Superdeep Borehole), km. */
export const KOLA_KM = 12.2;
/** Sun's surface temperature, °C, for the centre comparison. */
export const SUN_SURFACE_C = 5500;
