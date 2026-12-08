// Pure logic-gates model for the logic gates workshop
// (ورشة البوابات المنطقية). Batch queue #3 of 14, 2026-12-07;
// built and tested individually, held for the batch publish.
//
// Everything here is exact Boolean algebra: the six gates
// (AND / OR / NOT / XOR / NAND / NOR), their truth tables, a
// two-gate decision machine evaluated over all 8 input
// combinations, and the half adder (SUM = XOR, CARRY = AND)
// that adds two binary digits the way a real processor does.

export type Bit = 0 | 1;
export type GateType = "AND" | "OR" | "NOT" | "XOR" | "NAND" | "NOR";
export type BinaryGate = Exclude<GateType, "NOT">;

export const GATE_TYPES: GateType[] = ["AND", "OR", "NOT", "XOR", "NAND", "NOR"];
export const BINARY_GATES: BinaryGate[] = ["AND", "OR", "XOR", "NAND", "NOR"];

/** Evaluate one gate. NOT ignores the second input. */
export function evalGate(gate: GateType, a: Bit, b: Bit): Bit {
  switch (gate) {
    case "AND":
      return a === 1 && b === 1 ? 1 : 0;
    case "OR":
      return a === 1 || b === 1 ? 1 : 0;
    case "NOT":
      return a === 1 ? 0 : 1;
    case "XOR":
      return a !== b ? 1 : 0;
    case "NAND":
      return a === 1 && b === 1 ? 0 : 1;
    case "NOR":
      return a === 1 || b === 1 ? 0 : 1;
  }
}

export interface TruthRow {
  a: Bit;
  b: Bit;
  out: Bit;
}

/** The full truth table of a gate (2 rows for NOT, 4 otherwise). */
export function truthTable(gate: GateType): TruthRow[] {
  if (gate === "NOT") {
    return ([0, 1] as Bit[]).map((a) => ({ a, b: 0 as Bit, out: evalGate(gate, a, 0) }));
  }
  const rows: TruthRow[] = [];
  for (const a of [0, 1] as Bit[]) {
    for (const b of [0, 1] as Bit[]) {
      rows.push({ a, b, out: evalGate(gate, a, b) });
    }
  }
  return rows;
}

/**
 * A two-gate decision machine: the first gate combines inputs A and
 * B, the second combines that result with input C.
 * out = gate2(gate1(A, B), C)
 */
export function evalMachine(gate1: BinaryGate, gate2: BinaryGate, a: Bit, b: Bit, c: Bit): Bit {
  return evalGate(gate2, evalGate(gate1, a, b), c);
}

/** All 8 input combinations, in counting order 000 … 111. */
export const ALL_COMBOS: { a: Bit; b: Bit; c: Bit }[] = (() => {
  const combos: { a: Bit; b: Bit; c: Bit }[] = [];
  for (const a of [0, 1] as Bit[])
    for (const b of [0, 1] as Bit[])
      for (const c of [0, 1] as Bit[]) combos.push({ a, b, c });
  return combos;
})();

/**
 * How many of the 8 combinations a chosen machine gets right
 * against a mission's target function. 8 means the machine is
 * exactly the decision the mission asked for.
 */
export function machineScore(
  gate1: BinaryGate,
  gate2: BinaryGate,
  target: (a: Bit, b: Bit, c: Bit) => Bit,
): number {
  return ALL_COMBOS.reduce(
    (n, { a, b, c }) => n + (evalMachine(gate1, gate2, a, b, c) === target(a, b, c) ? 1 : 0),
    0,
  );
}

/** The half adder: adds two bits. SUM is XOR, CARRY is AND. */
export function halfAdder(a: Bit, b: Bit): { sum: Bit; carry: Bit; value: number } {
  const sum = evalGate("XOR", a, b);
  const carry = evalGate("AND", a, b);
  return { sum, carry, value: carry * 2 + sum };
}
