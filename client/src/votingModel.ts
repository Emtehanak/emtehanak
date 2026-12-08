// نموذج محاكاة التصويت والانتخابات — the pure voting & elections model.
// (Batch queue #14 of 14, 2026-12-08; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// A neutral civics teaching model with fictional candidates and
// parties only. The same ballots are counted five ways so students
// can see that "who won?" depends on the counting rule, not only on
// the votes:
//
//  • Plurality (الأغلبية النسبية): most first preferences wins, even
//    below 50%.
//  • Two-round runoff (جولة إعادة): the top two meet again; here the
//    same voters keep the same preferences, so each ballot counts
//    for whichever finalist it ranks higher. Real runoffs can also
//    change turnout and campaigning — named in the UI.
//  • Instant runoff / ranked choice (التصويت التفضيلي): repeatedly
//    eliminate the lowest candidate and transfer each ballot to its
//    next ranked candidate still standing.
//  • Borda count (نقاط بوردا): with four candidates a ballot gives
//    3-2-1-0 points by rank, rewarding broad second-choice support.
//  • Approval voting (التصويت بالقبول): a voter may approve several
//    candidates; the most-approved wins. Approval sets are part of
//    each ballot profile, not derived from the ranking.
//
// District representation uses 12 equal districts of 100 voters and
// three fictional parties. First-past-the-post gives each district
// to its plurality winner; proportional representation pools the
// same votes nationally and allocates 12 seats by D'Hondt quotients
// (votes / 1, votes / 2, votes / 3, …). Disproportionality is the
// Gallagher index, sqrt(½Σ(vote% − seat%)²).
//
// The boundary lab keeps one fixed 5×5 precinct map (2,500 voters)
// and only redraws five equal, contiguous districts. Packing
// concentrates one side's voters into a district it wins by a
// landslide; cracking splits them so they lose narrowly in several
// districts. Wasted votes are the classic count: every vote for a
// loser, plus a winner's votes above runner-up + 1. The efficiency
// gap is (wasted Sun − wasted River) / total votes; its sign says
// which side the map wastes more of. An effect alone does not prove
// intent — equal population, contiguity and keeping communities
// together are the neutral criteria named in the UI.
//
// The coalition station allocates 100 seats by D'Hondt among parties
// at or above a chosen vote threshold; votes below the threshold
// elect nobody. A coalition needs 51 seats; its policy span is the
// distance between its furthest-apart members on a 0–10 scale.

export type CandidateId = "layla" | "omar" | "sara" | "karim";
export const CANDIDATES: CandidateId[] = ["layla", "omar", "sara", "karim"];

export interface BallotProfile {
  count: number;
  ranking: CandidateId[]; // most preferred first; may be partial
  approvals: CandidateId[];
}

export type CountingSystem = "plurality" | "runoff" | "irv" | "borda" | "approval";
export const COUNTING_SYSTEMS: CountingSystem[] = [
  "plurality", "runoff", "irv", "borda", "approval",
];

export type CountingScenarioId = "close" | "spoiler" | "consensus" | "polarized";

export const COUNTING_SCENARIOS: Record<CountingScenarioId, BallotProfile[]> = {
  // A close race where the plurality winner, the runoff/Borda/
  // approval winner and the instant-runoff winner are not all the
  // same person: Layla 34 first preferences, Omar the broad second
  // choice, Sara strengthened by transfers.
  close: [
    { count: 34, ranking: ["layla", "omar", "sara", "karim"], approvals: ["layla", "omar"] },
    { count: 32, ranking: ["omar", "layla", "sara", "karim"], approvals: ["omar", "layla"] },
    { count: 20, ranking: ["sara", "omar", "layla", "karim"], approvals: ["sara", "omar"] },
    { count: 14, ranking: ["karim", "sara", "omar", "layla"], approvals: ["karim", "sara"] },
  ],
  // Vote splitting: Sara's voters mostly prefer Omar to Layla, so
  // Layla wins the plurality with 40% while Omar beats her head to
  // head 60–40. Sara is the broad compromise Borda rewards.
  spoiler: [
    { count: 40, ranking: ["layla", "sara", "omar", "karim"], approvals: ["layla"] },
    { count: 35, ranking: ["omar", "sara", "layla", "karim"], approvals: ["omar"] },
    { count: 25, ranking: ["sara", "omar", "layla", "karim"], approvals: ["sara", "omar"] },
  ],
  // A consensus favourite every system elects.
  consensus: [
    { count: 45, ranking: ["layla", "omar", "sara", "karim"], approvals: ["layla", "omar"] },
    { count: 30, ranking: ["omar", "layla", "sara", "karim"], approvals: ["omar", "layla"] },
    { count: 15, ranking: ["sara", "layla", "omar", "karim"], approvals: ["sara", "layla"] },
    { count: 10, ranking: ["karim", "layla", "omar", "sara"], approvals: ["karim", "layla"] },
  ],
  // Polarised camps with Karim as almost everyone's second choice:
  // plurality/runoff/IRV/approval pick a camp leader, Borda picks
  // the compromise almost nobody ranked first.
  polarized: [
    { count: 38, ranking: ["layla", "karim", "omar", "sara"], approvals: ["layla"] },
    { count: 37, ranking: ["omar", "karim", "layla", "sara"], approvals: ["omar"] },
    { count: 15, ranking: ["sara", "karim", "layla", "omar"], approvals: ["sara", "karim"] },
    { count: 10, ranking: ["karim", "sara", "omar", "layla"], approvals: ["karim", "sara"] },
  ],
};

export interface CountingRound {
  counts: Record<CandidateId, number>;
  eliminated: CandidateId | null;
  exhausted: number; // ballots with no ranked candidate still standing
}

export interface CountingResult {
  system: CountingSystem;
  totalBallots: number;
  scores: Record<CandidateId, number>; // final score under this system
  winner: CandidateId;
  tied: CandidateId[]; // everyone sharing the top score
  rounds: CountingRound[]; // runoff: [first round, runoff]; IRV: each round
  finalists: CandidateId[] | null; // runoff only
}

function emptyScores(): Record<CandidateId, number> {
  return { layla: 0, omar: 0, sara: 0, karim: 0 };
}

function topScorers(scores: Record<CandidateId, number>): CandidateId[] {
  const best = Math.max(...CANDIDATES.map((c) => scores[c]));
  return CANDIDATES.filter((c) => scores[c] === best);
}

export function firstPreferences(profiles: BallotProfile[]): Record<CandidateId, number> {
  const counts = emptyScores();
  for (const p of profiles) {
    const first = p.ranking[0];
    if (first) counts[first] += p.count;
  }
  return counts;
}

export function countElection(
  profiles: BallotProfile[],
  system: CountingSystem,
): CountingResult {
  const totalBallots = profiles.reduce((s, p) => s + p.count, 0);
  const first = firstPreferences(profiles);

  if (system === "plurality") {
    const tied = topScorers(first);
    return {
      system, totalBallots, scores: first,
      winner: tied[0] ?? "layla", tied,
      rounds: [{ counts: first, eliminated: null, exhausted: 0 }],
      finalists: null,
    };
  }

  if (system === "runoff") {
    const ranked = [...CANDIDATES].sort(
      (a, b) => first[b] - first[a] || CANDIDATES.indexOf(a) - CANDIDATES.indexOf(b),
    );
    const finalists = ranked.slice(0, 2);
    const scores = emptyScores();
    let exhausted = 0;
    for (const p of profiles) {
      const choice = p.ranking.find((c) => finalists.includes(c));
      if (choice) scores[choice] += p.count;
      else exhausted += p.count;
    }
    const tied = topScorers(scores);
    return {
      system, totalBallots, scores,
      winner: tied[0] ?? "layla", tied,
      rounds: [
        { counts: first, eliminated: null, exhausted: 0 },
        { counts: scores, eliminated: null, exhausted },
      ],
      finalists,
    };
  }

  if (system === "irv") {
    const standing = new Set<CandidateId>(CANDIDATES);
    const rounds: CountingRound[] = [];
    let scores = emptyScores();
    for (;;) {
      const counts = emptyScores();
      let exhausted = 0;
      for (const p of profiles) {
        const choice = p.ranking.find((c) => standing.has(c));
        if (choice) counts[choice] += p.count;
        else exhausted += p.count;
      }
      scores = counts;
      const continuing = totalBallots - exhausted;
      const leader = [...standing].sort((a, b) => counts[b] - counts[a])[0];
      const majority = leader !== undefined && counts[leader] * 2 > continuing;
      if (majority || standing.size <= 1) {
        rounds.push({ counts, eliminated: null, exhausted });
        break;
      }
      // Eliminate the lowest; ties break toward the candidate listed
      // last, a fixed rule stated here so results are reproducible.
      const lowest = [...standing].sort(
        (a, b) => counts[a] - counts[b] || CANDIDATES.indexOf(b) - CANDIDATES.indexOf(a),
      )[0];
      if (!lowest) break;
      rounds.push({ counts, eliminated: lowest, exhausted });
      standing.delete(lowest);
    }
    const tied = topScorers(scores);
    return {
      system, totalBallots, scores,
      winner: tied[0] ?? "layla", tied,
      rounds, finalists: null,
    };
  }

  if (system === "borda") {
    const scores = emptyScores();
    const top = CANDIDATES.length - 1; // 3 points for a first rank
    for (const p of profiles) {
      p.ranking.forEach((c, i) => {
        scores[c] += p.count * Math.max(0, top - i);
      });
    }
    const tied = topScorers(scores);
    return {
      system, totalBallots, scores,
      winner: tied[0] ?? "layla", tied,
      rounds: [{ counts: scores, eliminated: null, exhausted: 0 }],
      finalists: null,
    };
  }

  // Approval voting.
  const scores = emptyScores();
  for (const p of profiles) {
    for (const c of p.approvals) scores[c] += p.count;
  }
  const tied = topScorers(scores);
  return {
    system, totalBallots, scores,
    winner: tied[0] ?? "layla", tied,
    rounds: [{ counts: scores, eliminated: null, exhausted: 0 }],
    finalists: null,
  };
}

/** Head-to-head: how many ballots rank a above b. */
export function pairwiseVotes(
  profiles: BallotProfile[],
  a: CandidateId,
  b: CandidateId,
): number {
  let votes = 0;
  for (const p of profiles) {
    const ia = p.ranking.indexOf(a);
    const ib = p.ranking.indexOf(b);
    if (ia >= 0 && (ib < 0 || ia < ib)) votes += p.count;
  }
  return votes;
}

/** The Condorcet winner beats every rival head to head, if one exists. */
export function condorcetWinner(profiles: BallotProfile[]): CandidateId | null {
  for (const c of CANDIDATES) {
    const beatsAll = CANDIDATES.every(
      (other) =>
        other === c || pairwiseVotes(profiles, c, other) > pairwiseVotes(profiles, other, c),
    );
    if (beatsAll) return c;
  }
  return null;
}

// ------------------------------------------------------------------
// District representation: first-past-the-post vs proportional.
// ------------------------------------------------------------------
export type PartyId = "sun" | "river" | "palm";
export const PARTIES: PartyId[] = ["sun", "river", "palm"];

export type DistrictScenarioId = "uniform" | "concentrated" | "manufactured";
export type DistrictSystem = "fptp" | "pr";

// Each district: [Sun, River, Palm] votes out of 100.
export const DISTRICT_SCENARIOS: Record<DistrictScenarioId, number[][]> = {
  // Sun leads everywhere with about 45%: every district, half the
  // seats under PR.
  uniform: [
    [48, 34, 18], [44, 36, 20], [46, 33, 21], [43, 37, 20],
    [47, 35, 18], [45, 34, 21], [44, 35, 21], [46, 36, 18],
    [43, 34, 23], [45, 37, 18], [47, 32, 21], [42, 38, 20],
  ],
  // Each party has a home region: district seats track votes closely.
  concentrated: [
    [68, 19, 13], [64, 21, 15], [66, 18, 16], [62, 23, 15], [65, 19, 16],
    [24, 62, 14], [27, 58, 15], [22, 64, 14], [26, 59, 15],
    [24, 21, 55], [27, 19, 54], [23, 20, 57],
  ],
  // River wins the national vote but its support is packed into
  // three landslide districts, while Sun wins eight narrowly: a
  // manufactured Sun majority under first-past-the-post.
  manufactured: [
    [42, 38, 20], [43, 37, 20], [41, 39, 20], [44, 36, 20],
    [42, 37, 21], [43, 38, 19], [41, 38, 21], [44, 37, 19],
    [24, 66, 10], [26, 64, 10], [25, 65, 10],
    [20, 25, 55],
  ],
};

/** D'Hondt allocation: seats go to the highest votes/1, votes/2, … */
export function allocateDhondt(votes: number[], seats: number): number[] {
  const won = votes.map(() => 0);
  for (let s = 0; s < seats; s++) {
    let best = -1;
    let bestQuotient = -1;
    votes.forEach((v, i) => {
      if (v <= 0) return;
      const q = v / ((won[i] ?? 0) + 1);
      if (q > bestQuotient || (q === bestQuotient && v > (votes[best] ?? 0))) {
        best = i;
        bestQuotient = q;
      }
    });
    if (best < 0) break;
    won[best] = (won[best] ?? 0) + 1;
  }
  return won;
}

export interface DistrictOutcome {
  system: DistrictSystem;
  districtWinners: PartyId[];
  voteTotals: Record<PartyId, number>;
  votePct: Record<PartyId, number>;
  seats: Record<PartyId, number>;
  seatPct: Record<PartyId, number>;
  totalVotes: number;
  totalSeats: number;
  majoritySeats: number;
  gallagher: number;
  wastedVotes: number;
}

export function districtOutcome(
  scenario: DistrictScenarioId,
  system: DistrictSystem,
): DistrictOutcome {
  const districts = DISTRICT_SCENARIOS[scenario];
  const voteTotals: Record<PartyId, number> = { sun: 0, river: 0, palm: 0 };
  const districtWinners: PartyId[] = [];
  let fptpWasted = 0;
  for (const d of districts) {
    PARTIES.forEach((party, i) => {
      voteTotals[party] += d[i] ?? 0;
    });
    const order = PARTIES.map((party, i) => ({ party, votes: d[i] ?? 0 })).sort(
      (a, b) => b.votes - a.votes,
    );
    const winner = order[0]?.party ?? "sun";
    districtWinners.push(winner);
    const winnerVotes = order[0]?.votes ?? 0;
    const runnerUpVotes = order[1]?.votes ?? 0;
    const districtTotal = d.reduce((s, v) => s + v, 0);
    fptpWasted += districtTotal - runnerUpVotes - 1; // losers + surplus
    void winnerVotes;
  }
  const totalVotes = PARTIES.reduce((s, p) => s + voteTotals[p], 0);
  const totalSeats = districts.length;

  const seats: Record<PartyId, number> = { sun: 0, river: 0, palm: 0 };
  if (system === "fptp") {
    for (const w of districtWinners) seats[w] += 1;
  } else {
    const allocated = allocateDhondt(PARTIES.map((p) => voteTotals[p]), totalSeats);
    PARTIES.forEach((party, i) => {
      seats[party] = allocated[i] ?? 0;
    });
  }

  const votePct = { sun: 0, river: 0, palm: 0 } as Record<PartyId, number>;
  const seatPct = { sun: 0, river: 0, palm: 0 } as Record<PartyId, number>;
  for (const p of PARTIES) {
    votePct[p] = totalVotes > 0 ? (voteTotals[p] / totalVotes) * 100 : 0;
    seatPct[p] = totalSeats > 0 ? (seats[p] / totalSeats) * 100 : 0;
  }
  const gallagher = Math.sqrt(
    0.5 * PARTIES.reduce((s, p) => s + (votePct[p] - seatPct[p]) ** 2, 0),
  );
  const wastedVotes =
    system === "fptp"
      ? fptpWasted
      : PARTIES.reduce((s, p) => s + (seats[p] === 0 ? voteTotals[p] : 0), 0);

  return {
    system,
    districtWinners,
    voteTotals,
    votePct,
    seats,
    seatPct,
    totalVotes,
    totalSeats,
    majoritySeats: Math.floor(totalSeats / 2) + 1,
    gallagher,
    wastedVotes,
  };
}

// ------------------------------------------------------------------
// Boundary lab: one precinct map, three district plans.
// ------------------------------------------------------------------
export type BoundaryPlanId = "rows" | "columns" | "split";

// Sun votes per precinct out of 100 (River gets the rest). River
// voters are concentrated in the left column (90 of 100 each);
// everywhere else Sun leads narrowly 55–45. Nationally River has
// 54% of the vote, Sun 46% — under every plan.
export const PRECINCT_SUN: number[][] = Array.from({ length: 5 }, () => [10, 55, 55, 55, 55]);

// District number (0–4) for each precinct. Every plan is contiguous
// and every district holds exactly five precincts (500 voters).
export const BOUNDARY_PLANS: Record<BoundaryPlanId, number[][]> = {
  // Horizontal districts crack the River column across all five
  // districts: River wins every seat 270–230.
  rows: [
    [0, 0, 0, 0, 0],
    [1, 1, 1, 1, 1],
    [2, 2, 2, 2, 2],
    [3, 3, 3, 3, 3],
    [4, 4, 4, 4, 4],
  ],
  // Vertical districts pack River into one landslide district and
  // Sun wins the other four narrowly: Sun takes the majority of
  // seats with 46% of the vote.
  columns: [
    [0, 1, 2, 3, 4],
    [0, 1, 2, 3, 4],
    [0, 1, 2, 3, 4],
    [0, 1, 2, 3, 4],
    [0, 1, 2, 3, 4],
  ],
  // The River column is split between two districts; Sun wins the
  // remaining three: a 3–2 Sun seat majority, closer to the vote.
  split: [
    [0, 0, 2, 3, 4],
    [0, 0, 2, 3, 4],
    [0, 1, 2, 3, 4],
    [1, 1, 2, 3, 4],
    [1, 1, 2, 3, 4],
  ],
};

export interface BoundaryOutcome {
  plan: BoundaryPlanId;
  districts: { sun: number; river: number; winner: "sun" | "river" }[];
  seats: { sun: number; river: number };
  voteTotals: { sun: number; river: number };
  totalVotes: number;
  wasted: { sun: number; river: number };
  efficiencyGap: number; // (wasted Sun − wasted River) / total, −1..1
}

export function boundaryOutcome(plan: BoundaryPlanId): BoundaryOutcome {
  const assignment = BOUNDARY_PLANS[plan];
  const districts = Array.from({ length: 5 }, () => ({ sun: 0, river: 0 }));
  PRECINCT_SUN.forEach((row, r) => {
    row.forEach((sunVotes, c) => {
      const d = assignment[r]?.[c] ?? 0;
      const cell = districts[d];
      if (cell) {
        cell.sun += sunVotes;
        cell.river += 100 - sunVotes;
      }
    });
  });
  const seats = { sun: 0, river: 0 };
  const wasted = { sun: 0, river: 0 };
  const detailed = districts.map((d) => {
    const winner = d.sun > d.river ? ("sun" as const) : ("river" as const);
    seats[winner] += 1;
    if (winner === "sun") {
      wasted.sun += d.sun - (d.river + 1);
      wasted.river += d.river;
    } else {
      wasted.river += d.river - (d.sun + 1);
      wasted.sun += d.sun;
    }
    return { ...d, winner };
  });
  const voteTotals = {
    sun: districts.reduce((s, d) => s + d.sun, 0),
    river: districts.reduce((s, d) => s + d.river, 0),
  };
  const totalVotes = voteTotals.sun + voteTotals.river;
  return {
    plan,
    districts: detailed,
    seats,
    voteTotals,
    totalVotes,
    wasted,
    efficiencyGap: totalVotes > 0 ? (wasted.sun - wasted.river) / totalVotes : 0,
  };
}

// ------------------------------------------------------------------
// Threshold & coalition.
// ------------------------------------------------------------------
export type CoalitionPartyId =
  | "sun" | "river" | "palm" | "bridge" | "oasis" | "lantern" | "compass";

export interface CoalitionParty {
  id: CoalitionPartyId;
  votePct: number;
  position: number; // 0..10 policy scale
}

export const COALITION_PARTIES: CoalitionParty[] = [
  { id: "sun", votePct: 32, position: 2 },
  { id: "bridge", votePct: 12, position: 4 },
  { id: "river", votePct: 26, position: 5 },
  { id: "palm", votePct: 17, position: 7 },
  { id: "oasis", votePct: 7, position: 8 },
  { id: "lantern", votePct: 4, position: 6 },
  { id: "compass", votePct: 2, position: 3 },
];

export interface ThresholdOutcome {
  thresholdPct: number;
  seats: Record<CoalitionPartyId, number>;
  eligible: CoalitionPartyId[];
  wastedVotePct: number; // votes for parties below the threshold
  totalSeats: number;
  majoritySeats: number;
}

export function thresholdOutcome(thresholdPct: number, totalSeats = 100): ThresholdOutcome {
  const eligible = COALITION_PARTIES.filter((p) => p.votePct >= thresholdPct);
  const allocated = allocateDhondt(
    COALITION_PARTIES.map((p) => (p.votePct >= thresholdPct ? p.votePct : 0)),
    totalSeats,
  );
  const seats = {} as Record<CoalitionPartyId, number>;
  COALITION_PARTIES.forEach((party, i) => {
    seats[party.id] = allocated[i] ?? 0;
  });
  return {
    thresholdPct,
    seats,
    eligible: eligible.map((p) => p.id),
    wastedVotePct: COALITION_PARTIES.filter((p) => p.votePct < thresholdPct).reduce(
      (s, p) => s + p.votePct,
      0,
    ),
    totalSeats,
    majoritySeats: Math.floor(totalSeats / 2) + 1,
  };
}

export interface CoalitionEvaluation {
  seats: number;
  partyCount: number;
  span: number; // policy distance between furthest members
  hasMajority: boolean;
  surplus: number; // seats above the majority line (negative if short)
}

export function evaluateCoalition(
  selected: CoalitionPartyId[],
  outcome: ThresholdOutcome,
): CoalitionEvaluation {
  const members = COALITION_PARTIES.filter((p) => selected.includes(p.id));
  const seats = members.reduce((s, p) => s + outcome.seats[p.id], 0);
  const positions = members.map((p) => p.position);
  const span = positions.length > 1 ? Math.max(...positions) - Math.min(...positions) : 0;
  return {
    seats,
    partyCount: members.length,
    span,
    hasMajority: seats >= outcome.majoritySeats,
    surplus: seats - outcome.majoritySeats,
  };
}
