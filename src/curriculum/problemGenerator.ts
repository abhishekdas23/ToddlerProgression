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
  rng: PRNG,
  roundIndex = 0
): MathProblem {
  const spec = getMonthSpec(month);
  const op = pickOne(rng, spec.primaryOperations);

  if (world === 'orange-picnic') {
    return generateOrangePicnicProblem(month, roundIndex, rng);
  }
  if (world === 'hop-line') {
    return generateHopLineProblem(month, op, rng);
  }
  return generateSeesawProblem(month, op, rng);
}

/**
 * Mid-screen hands-on fruit sharing & splitting game for 3.5-4.5 year olds.
 * Month 1 Round 0 always opens with the iconic 10 oranges -> give Dino 5 -> 5 left on each side!
 */
function generateOrangePicnicProblem(
  month: MonthId,
  roundIndex: number,
  rng: PRNG
): MathProblem {
  const spec = getMonthSpec(month);

  if (month === 1 && roundIndex === 0) {
    return {
      id: makeId('orange-picnic', month),
      world: 'orange-picnic',
      month,
      operation: 'split-share',
      startValue: 10,
      deltaValue: 5,
      targetValue: 5,
      minLine: 0,
      maxLine: 10,
      jumpPads: [...spec.jumpPads],
      weightOptions: [...spec.weightOptions],
      initialRightWeight: 0,
      picnicLeftInitial: 10,
      picnicBagInitial: 0,
      picnicBagTarget: 5,
      makeTenHint: 'Move 5 oranges into Dino’s bag! ... Then 5 stay in the basket, and 5 are in the bag!',
    };
  }

  if (month === 1) {
    const shareMode = rng() < 0.65;
    if (shareMode) {
      const total = randInt(rng, 10, 14);
      const give = randInt(rng, 4, Math.min(8, total - 3));
      const leftAfter = total - give;
      return {
        id: makeId('orange-picnic', month),
        world: 'orange-picnic',
        month,
        operation: 'split-share',
        startValue: total,
        deltaValue: give,
        targetValue: give,
        minLine: 0,
        maxLine: total,
        jumpPads: [...spec.jumpPads],
        weightOptions: [...spec.weightOptions],
        initialRightWeight: 0,
        picnicLeftInitial: total,
        picnicBagInitial: 0,
        picnicBagTarget: give,
        makeTenHint: `Move ${give} juicy oranges into Dino's bag! ... That leaves ${leftAfter} in the basket!`,
      };
    }
    // Bridging 10: Dino already has 7-9 oranges in his bag; pack more from the basket to reach 11-14!
    const bagInit = randInt(rng, 7, 9);
    const addMore = randInt(rng, 11 - bagInit, Math.min(5, 14 - bagInit));
    const bagTarget = bagInit + addMore;
    const leftInit = randInt(rng, addMore + 2, Math.min(10, addMore + 5));
    return {
      id: makeId('orange-picnic', month),
      world: 'orange-picnic',
      month,
      operation: 'add',
      startValue: bagInit,
      deltaValue: addMore,
      targetValue: bagTarget,
      minLine: 0,
      maxLine: 20,
      jumpPads: [...spec.jumpPads],
      weightOptions: [...spec.weightOptions],
      initialRightWeight: bagInit,
      picnicLeftInitial: leftInit,
      picnicBagInitial: bagInit,
      picnicBagTarget: bagTarget,
      makeTenHint: `Dino already has ${bagInit} oranges. ... Add ${addMore} more to make ${bagTarget}!`,
    };
  }

  if (month === 2) {
    // Subtraction / taking from teens across 10 (e.g., 14 oranges -> give 6 -> 8 left!)
    const total = randInt(rng, 12, 16);
    const give = randInt(rng, Math.max(3, total - 9), Math.min(8, total - 4));
    const leftAfter = total - give;
    return {
      id: makeId('orange-picnic', month),
      world: 'orange-picnic',
      month,
      operation: 'split-share',
      startValue: total,
      deltaValue: give,
      targetValue: give,
      minLine: 0,
      maxLine: total,
      jumpPads: [...spec.jumpPads],
      weightOptions: [...spec.weightOptions],
      initialRightWeight: 0,
      picnicLeftInitial: total,
      picnicBagInitial: 0,
      picnicBagTarget: give,
      makeTenHint: `Give Dino ${give} oranges from ${total}! ... Then ${leftAfter} are left!`,
    };
  }

  // Months 3-6: Larger numbers (fair halves up to 20, or packing teen bags to 15-20)
  if (rng() < 0.55) {
    const half = randInt(rng, 6, 10);
    const total = half * 2;
    return {
      id: makeId('orange-picnic', month),
      world: 'orange-picnic',
      month,
      operation: 'split-share',
      startValue: total,
      deltaValue: half,
      targetValue: half,
      minLine: 0,
      maxLine: total,
      jumpPads: [...spec.jumpPads],
      weightOptions: [...spec.weightOptions],
      initialRightWeight: 0,
      picnicLeftInitial: total,
      picnicBagInitial: 0,
      picnicBagTarget: half,
      makeTenHint: `Share ${total} oranges equally! ... Put ${half} in Dino's bag so both sides have ${half}!`,
    };
  }

  const bagInit = randInt(rng, 8, 12);
  const addMore = randInt(rng, 3, Math.min(7, 20 - bagInit));
  const bagTarget = bagInit + addMore;
  const leftInit = randInt(rng, addMore + 2, Math.min(12, addMore + 5));
  return {
    id: makeId('orange-picnic', month),
    world: 'orange-picnic',
    month,
    operation: 'add',
    startValue: bagInit,
    deltaValue: addMore,
    targetValue: bagTarget,
    minLine: 0,
    maxLine: 20,
    jumpPads: [...spec.jumpPads],
    weightOptions: [...spec.weightOptions],
    initialRightWeight: bagInit,
    picnicLeftInitial: leftInit,
    picnicBagInitial: bagInit,
    picnicBagTarget: bagTarget,
    makeTenHint: `Dino has ${bagInit} oranges. ... Pack ${addMore} more so he has ${bagTarget}!`,
  };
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
        makeTenHint: `Jump ${toTen} to land on golden 10. ... Then jump ${rem} more to reach ${targetValue}!`,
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
      makeTenHint: `Start at ${startValue}. ... Jump ${deltaValue} more to grab the berry!`,
    };
  }

  if (month === 2 || op === 'sub') {
    const startValue = randInt(rng, 12, 19);
    const minSub = startValue - 9;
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
      makeTenHint: `Hop backward to 10. ... Then keep hopping back to ${targetValue}!`,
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
      makeTenHint: `Take a mega plus 10 leap! ... Then hop ${addOnes} more!`,
    };
  }

  if (month === 4) {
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
      makeTenHint: `Jump to the next golden 10. ... Then finish all the way to ${targetValue}!`,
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
      makeTenHint: `Try jumping by ${step}, ${hops} times!`,
    };
  }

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
    makeTenHint: `Combine plus 10, plus 5, and plus 1 jumps to reach ${targetValue}!`,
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
      makeTenHint: `You have ${initialRightWeight}. ... Add ${deltaValue} more to balance ${targetValue}!`,
    };
  }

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
    makeTenHint: `Try ${tensPart / 10} golden ten boulder, and ${onesPart} little rocks!`,
  };
}
