import { pickOne, randInt, type PRNG } from '../core/prng';
import type { MathProblem, MonthId, PlayableWorldId } from '../core/types';
import { getMonthSpec } from './syllabus';

let problemSeq = 0;

function makeId(world: PlayableWorldId, month: MonthId): string {
  problemSeq += 1;
  return `${world}-m${month}-${problemSeq}`;
}

/**
 * Generates deterministic, age-calibrated, guaranteed-solvable math & physics rounds.
 */
export function generateProblem(
  world: PlayableWorldId,
  month: MonthId,
  rng: PRNG
): MathProblem {
  const spec = getMonthSpec(month);
  const op = pickOne(rng, spec.primaryOperations);

  if (world === 'hop-line') {
    return generateHopLineProblem(month, op, rng);
  }
  return generateSeesawProblem(month, op, rng);
}

function generateHopLineProblem(
  month: MonthId,
  op: MathProblem['operation'],
  rng: PRNG
): MathProblem {
  const spec = getMonthSpec(month);

  if (month === 1) {
    // 70% bridging-10 (e.g., 7+5, 8+6, 9+4), 30% teen + single digit (e.g., 12+5)
    const bridgeTen = rng() < 0.72;
    if (bridgeTen) {
      const startValue = randInt(rng, 6, 9);
      const minDelta = 11 - startValue;
      const maxDelta = Math.min(9, 18 - startValue);
      const deltaValue = randInt(rng, minDelta, maxDelta);
      const targetValue = startValue + deltaValue;
      const toTen = 10 - startValue;
      const rem = deltaValue - toTen;
      return {
        id: makeId('hop-line', month),
        world: 'hop-line',
        month,
        operation: 'add',
        startValue,
        deltaValue,
        targetValue,
        minLine: 0,
        maxLine: 20,
        jumpPads: [...spec.jumpPads],
        weightOptions: [...spec.weightOptions],
        initialRightWeight: 0,
        makeTenHint: `${startValue} + ${toTen} = 10, then + ${rem} = ${targetValue}`,
      };
    }
    const startValue = randInt(rng, 11, 15);
    const deltaValue = randInt(rng, 2, 20 - startValue);
    const targetValue = startValue + deltaValue;
    return {
      id: makeId('hop-line', month),
      world: 'hop-line',
      month,
      operation: 'add',
      startValue,
      deltaValue,
      targetValue,
      minLine: 0,
      maxLine: 20,
      jumpPads: [...spec.jumpPads],
      weightOptions: [...spec.weightOptions],
      initialRightWeight: 0,
      makeTenHint: `Start at ${startValue} and jump ${deltaValue} more!`,
    };
  }

  if (month === 2 || op === 'sub') {
    // Subtraction crossing 10 (e.g., 14 - 6 = 8)
    const startValue = randInt(rng, 12, 19);
    const minSub = startValue - 9; // guarantees crossing below 10
    const maxSub = Math.min(9, startValue - 4);
    const deltaValue = randInt(rng, Math.max(2, minSub), Math.max(3, maxSub));
    const targetValue = startValue - deltaValue;
    return {
      id: makeId('hop-line', month),
      world: 'hop-line',
      month,
      operation: 'sub',
      startValue,
      deltaValue,
      targetValue,
      minLine: 0,
      maxLine: 20,
      jumpPads: [-1, -2, -5, 1, 2],
      weightOptions: [...spec.weightOptions],
      initialRightWeight: 0,
      makeTenHint: `Hop back to 10, then keep hopping to ${targetValue}!`,
    };
  }

  if (month === 3) {
    // Double-digit addition without regrouping (e.g., 12 + 13 = 25, strictly within 20-35)
    const startTens = randInt(rng, 1, 2) * 10;
    const maxStartOnes = startTens === 20 ? 4 : 5;
    const startOnes = randInt(rng, 1, maxStartOnes);
    const startValue = startTens + startOnes;
    const addTens = 10;
    const maxAddOnes = Math.min(9 - startOnes, 35 - startValue - addTens);
    const addOnes = randInt(rng, 1, Math.max(1, maxAddOnes));
    const deltaValue = addTens + addOnes;
    const targetValue = startValue + deltaValue;
    return {
      id: makeId('hop-line', month),
      world: 'hop-line',
      month,
      operation: 'add',
      startValue,
      deltaValue,
      targetValue,
      minLine: 10,
      maxLine: 36,
      jumpPads: [10, 5, 2, 1, -1],
      weightOptions: [...spec.weightOptions],
      initialRightWeight: 0,
      makeTenHint: `Take a mega +10 leap, then +${addOnes}!`,
    };
  }

  if (month === 4) {
    // Double-digit addition WITH regrouping (e.g., 17 + 8 = 25)
    const startValue = randInt(rng, 15, 28);
    const ones = startValue % 10;
    const minAdd = Math.max(2, 11 - ones);
    const deltaValue = randInt(rng, minAdd, Math.min(12, 38 - startValue));
    const targetValue = startValue + deltaValue;
    return {
      id: makeId('hop-line', month),
      world: 'hop-line',
      month,
      operation: 'add',
      startValue,
      deltaValue,
      targetValue,
      minLine: 10,
      maxLine: 40,
      jumpPads: [10, 5, 2, 1, -2],
      weightOptions: [...spec.weightOptions],
      initialRightWeight: 0,
      makeTenHint: `Jump to the next Golden 10, then finish to ${targetValue}!`,
    };
  }

  if (month === 5 || op === 'skip-count') {
    const step = pickOne(rng, [2, 5, 10] as const);
    const hops = step === 10 ? randInt(rng, 2, 3) : step === 5 ? randInt(rng, 3, 5) : randInt(rng, 4, 7);
    const startValue = step === 2 ? randInt(rng, 2, 6) * 2 : 0;
    const deltaValue = step * hops;
    const targetValue = startValue + deltaValue;
    return {
      id: makeId('hop-line', month),
      world: 'hop-line',
      month,
      operation: 'skip-count',
      startValue,
      deltaValue,
      targetValue,
      minLine: 0,
      maxLine: Math.max(25, targetValue + 2),
      jumpPads: [2, 5, 10, 1, -2],
      weightOptions: [...spec.weightOptions],
      initialRightWeight: 0,
      makeTenHint: `Use +${step} spring jumps ${hops} times!`,
    };
  }

  // Month 6: flexible combo up to 40
  const startValue = randInt(rng, 12, 24);
  const deltaValue = randInt(rng, 6, 15);
  const targetValue = startValue + deltaValue;
  return {
    id: makeId('hop-line', month),
    world: 'hop-line',
    month,
    operation: 'add',
    startValue,
    deltaValue,
    targetValue,
    minLine: 10,
    maxLine: 40,
    jumpPads: [10, 5, 2, 1, -5, -1],
    weightOptions: [...spec.weightOptions],
    initialRightWeight: 0,
    makeTenHint: `Combine +10, +5, and +1 leaps to land on ${targetValue}!`,
  };
}

function generateSeesawProblem(
  month: MonthId,
  op: MathProblem['operation'],
  rng: PRNG
): MathProblem {
  const spec = getMonthSpec(month);
  const targetValue = randInt(rng, Math.max(11, spec.minTarget), spec.maxTarget);

  if (op === 'missing-addend' || month === 2) {
    // Missing addend: right side already starts with a rock (e.g., 6), child adds remaining mass to balance!
    const initialRightWeight = randInt(rng, 4, Math.min(10, targetValue - 3));
    const deltaValue = targetValue - initialRightWeight;
    return {
      id: makeId('volcano-seesaw', month),
      world: 'volcano-seesaw',
      month,
      operation: 'missing-addend',
      startValue: initialRightWeight,
      deltaValue,
      targetValue,
      minLine: 0,
      maxLine: spec.maxTarget,
      jumpPads: [...spec.jumpPads],
      weightOptions: [...spec.weightOptions],
      initialRightWeight,
      makeTenHint: `${initialRightWeight} + ? = ${targetValue}. Add ${deltaValue} more!`,
    };
  }

  // Standard equivalence & base-10 bundling: target is 11-40 on the left seesaw tray
  const tensPart = Math.floor(targetValue / 10) * 10;
  const onesPart = targetValue % 10;
  return {
    id: makeId('volcano-seesaw', month),
    world: 'volcano-seesaw',
    month,
    operation: 'add',
    startValue: tensPart,
    deltaValue: onesPart,
    targetValue,
    minLine: 0,
    maxLine: spec.maxTarget,
    jumpPads: [...spec.jumpPads],
    weightOptions: [...spec.weightOptions],
    initialRightWeight: 0,
    makeTenHint: `Try ${tensPart / 10} Golden 10-Boulder and ${onesPart} pebbles!`,
  };
}
