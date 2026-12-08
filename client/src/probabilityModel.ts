// Pure probability model for the probability lab (مختبر الاحتمالات).
//
// The UI uses these helpers for every experiment so the numbers it
// shows are the real mathematics, not staged results:
//   * fair coin / one die / two-dice-sum distributions;
//   * cumulative relative-frequency checkpoints for the law of large
//     numbers;
//   * Monty Hall, where switching wins exactly when the first pick
//     was a goat (probability 2/3) because the host always reveals a
//     different goat;
//   * a school survey whose true support is known, sampled either
//     representatively or from one biased subgroup, so a large biased
//     sample can be shown converging to the wrong answer.
//
// Randomness is injectable: the screen passes Math.random, while tests
// pass a seeded generator and assert the distributions and orderings.

export type Rng = () => number;

/** Small deterministic generator for tests and reproducible checks. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clampTrials = (trials: number) =>
  Math.max(0, Math.min(100_000, Math.floor(trials)));

export function flipCoin(rng: Rng = Math.random): "heads" | "tails" {
  return rng() < 0.5 ? "heads" : "tails";
}

export function rollDie(rng: Rng = Math.random): number {
  return 1 + Math.floor(rng() * 6);
}

/** Exact two-dice sum probabilities: counts out of 36 equally likely pairs. */
export const TWO_DICE_SUMS: { sum: number; ways: number; probability: number }[] =
  Array.from({ length: 11 }, (_, i) => {
    const sum = i + 2;
    const ways = 6 - Math.abs(7 - sum);
    return { sum, ways, probability: ways / 36 };
  });

export interface FrequencyPoint {
  trials: number;
  successes: number;
  frequency: number;
}

/**
 * Run Bernoulli trials and record the running relative frequency at
 * useful checkpoints (every trial early on, then widening gaps), which
 * is exactly the curve the law-of-large-numbers station draws.
 */
export function convergencePoints(
  probability: number,
  trials: number,
  rng: Rng = Math.random,
): FrequencyPoint[] {
  const n = clampTrials(trials);
  const p = Math.min(1, Math.max(0, probability));
  const points: FrequencyPoint[] = [];
  let successes = 0;
  for (let i = 1; i <= n; i++) {
    if (rng() < p) successes += 1;
    const checkpoint =
      i <= 20 || i % 10 === 0 && i <= 200 || i % 100 === 0 && i <= 2000 || i % 500 === 0 || i === n;
    if (checkpoint) {
      points.push({ trials: i, successes, frequency: successes / i });
    }
  }
  return points;
}

/**
 * Append a batch of Bernoulli trials to an existing run, returning the
 * new checkpoints. This lets the station add 10, then 100, then 1,000
 * trials to the SAME experiment instead of restarting the curve.
 */
export function appendBernoulliTrials(
  probability: number,
  alreadyRun: number,
  alreadySucceeded: number,
  batch: number,
  rng: Rng = Math.random,
): FrequencyPoint[] {
  const p = Math.min(1, Math.max(0, probability));
  const start = Math.max(0, Math.floor(alreadyRun));
  const n = clampTrials(batch);
  const points: FrequencyPoint[] = [];
  let successes = Math.max(0, Math.floor(alreadySucceeded));
  for (let i = 1; i <= n; i++) {
    if (rng() < p) successes += 1;
    const total = start + i;
    const checkpoint =
      total <= 20 ||
      (total % 10 === 0 && total <= 200) ||
      (total % 100 === 0 && total <= 2000) ||
      total % 500 === 0 ||
      i === n;
    if (checkpoint) {
      points.push({ trials: total, successes, frequency: successes / total });
    }
  }
  return points;
}

// ------------------------------------------------------------------
// Monty Hall.
// ------------------------------------------------------------------
export interface MontyHallGame {
  prizeDoor: number;
  firstPick: number;
  hostOpened: number;
  switchDoor: number;
  stayWins: boolean;
  switchWins: boolean;
}

/**
 * One Monty Hall game. The host knows the prize and always opens a
 * goat door that is neither the prize nor the player's first pick.
 * When the first pick already hides the prize, the host chooses
 * between the two goat doors at random.
 */
export function playMontyHall(firstPick: number, rng: Rng = Math.random): MontyHallGame {
  const pick = Math.min(2, Math.max(0, Math.floor(firstPick)));
  const prizeDoor = Math.floor(rng() * 3);
  const goatDoors = [0, 1, 2].filter((d) => d !== pick && d !== prizeDoor);
  const hostOpened = goatDoors[Math.floor(rng() * goatDoors.length)] as number;
  const switchDoor = [0, 1, 2].find((d) => d !== pick && d !== hostOpened) as number;
  return {
    prizeDoor,
    firstPick: pick,
    hostOpened,
    switchDoor,
    stayWins: pick === prizeDoor,
    switchWins: switchDoor === prizeDoor,
  };
}

export interface MontyHallSimulation {
  trials: number;
  stayWins: number;
  switchWins: number;
  stayRate: number;
  switchRate: number;
}

/** Paired simulation: both strategies are judged on the same games. */
export function simulateMontyHall(trials: number, rng: Rng = Math.random): MontyHallSimulation {
  const n = clampTrials(trials);
  let stayWins = 0;
  let switchWins = 0;
  for (let i = 0; i < n; i++) {
    const game = playMontyHall(Math.floor(rng() * 3), rng);
    if (game.stayWins) stayWins += 1;
    if (game.switchWins) switchWins += 1;
  }
  return {
    trials: n,
    stayWins,
    switchWins,
    stayRate: n ? stayWins / n : 0,
    switchRate: n ? switchWins / n : 0,
  };
}

// ------------------------------------------------------------------
// Biased samples: a school survey with a known true answer.
// ------------------------------------------------------------------
export type SampleMethod = "random" | "sports" | "library";

export interface SchoolGroup {
  id: "sports" | "library" | "rest";
  students: number;
  /** Share supporting a longer break inside this group. */
  supportRate: number;
}

// 1,000 students. True support = 160 + 60 + 300 = 520 (52%), but the
// sports club supports at 80% and the library group at only 30%, so
// sampling either subgroup alone gives a confidently wrong estimate.
export const SCHOOL_GROUPS: SchoolGroup[] = [
  { id: "sports", students: 200, supportRate: 0.8 },
  { id: "library", students: 200, supportRate: 0.3 },
  { id: "rest", students: 600, supportRate: 0.5 },
];

export const TRUE_SUPPORT_RATE =
  SCHOOL_GROUPS.reduce((s, g) => s + g.students * g.supportRate, 0) /
  SCHOOL_GROUPS.reduce((s, g) => s + g.students, 0);

export interface SurveySample {
  method: SampleMethod;
  sampleSize: number;
  supporters: number;
  estimate: number;
  trueRate: number;
  /** Signed error in percentage points (estimate − truth). */
  errorPoints: number;
}

export function drawSurveySample(
  method: SampleMethod,
  sampleSize: number,
  rng: Rng = Math.random,
): SurveySample {
  const n = Math.max(1, Math.min(100_000, Math.floor(sampleSize)));
  let supporters = 0;
  for (let i = 0; i < n; i++) {
    let rate: number;
    if (method === "sports") {
      rate = 0.8;
    } else if (method === "library") {
      rate = 0.3;
    } else {
      // Representative draw: first choose a group in proportion to its
      // size in the school, then draw that student's opinion.
      const r = rng();
      rate = r < 0.2 ? 0.8 : r < 0.4 ? 0.3 : 0.5;
    }
    if (rng() < rate) supporters += 1;
  }
  const estimate = supporters / n;
  return {
    method,
    sampleSize: n,
    supporters,
    estimate,
    trueRate: TRUE_SUPPORT_RATE,
    errorPoints: (estimate - TRUE_SUPPORT_RATE) * 100,
  };
}
