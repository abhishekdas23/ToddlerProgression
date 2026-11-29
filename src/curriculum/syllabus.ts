import type { MonthId, MonthSpec } from '../core/types';

export const TROPHY_CATALOG = [
  '🥚', '🦖', '🦕', '🌋', '🌴', '☄️', '🦴', '👑', '🏆', '🚀', '🌈', '⭐',
] as const;

/**
 * 6-Month Progression calibrated for a 3.5-year-old who reliably adds within 10
 * and is advancing through bridging 10, teen sums, subtraction, double digits, and skip-counting.
 */
export const MONTH_CURRICULA: Record<MonthId, MonthSpec> = {
  1: {
    month: 1,
    title: 'Month 1: Bridging 10 & Teen Sums (11–20)',
    mathFocus: 'Make-a-ten bundling (8 + 5 → 10 + 3) and adding onto teens (12 + 4)',
    physicsFocus: 'Gravity, parabolic jump arcs & mass balance',
    minTarget: 11,
    maxTarget: 20,
    primaryOperations: ['add'],
    jumpPads: [1, 2, 5, 10, -1],
    weightOptions: [10, 5, 1],
  },
  2: {
    month: 2,
    title: 'Month 2: Subtraction Across 10 & Missing Addends',
    mathFocus: 'Backward hops crossing 10 (14 − 6) & mystery balance (8 + ? = 15)',
    physicsFocus: 'Levers, reverse launch arcs & momentum',
    minTarget: 6,
    maxTarget: 20,
    primaryOperations: ['sub', 'missing-addend'],
    jumpPads: [-1, -2, -5, 1, 2],
    weightOptions: [10, 5, 1],
  },
  3: {
    month: 3,
    title: 'Month 3: Double-Digit Place Value (20–35)',
    mathFocus: 'Adding 10-boulders and 1-pebbles without regrouping (12 + 13, 21 + 12)',
    physicsFocus: 'Torque, fulcrum leverage & heavy 10-mass clusters',
    minTarget: 20,
    maxTarget: 35,
    primaryOperations: ['add'],
    jumpPads: [10, 5, 2, 1, -1],
    weightOptions: [10, 5, 1],
  },
  4: {
    month: 4,
    title: 'Month 4: Double-Digit Addition With Regrouping',
    mathFocus: 'Crossing tens boundaries (17 + 8 = 25, 18 + 15 = 33) via Snap-to-Ten',
    physicsFocus: 'Center of gravity shifts when 10 pebbles fuse into a 10-Boulder',
    minTarget: 21,
    maxTarget: 38,
    primaryOperations: ['add', 'missing-addend'],
    jumpPads: [10, 5, 2, 1, -2],
    weightOptions: [10, 5, 1],
  },
  5: {
    month: 5,
    title: 'Month 5: Skip-Counting & Early Multiplication',
    mathFocus: 'Repeated equal hops in 2s, 5s, and 10s (5 → 10 → 15 → 20)',
    physicsFocus: 'Spring bounce cadence & rhythmic projectile arcs',
    minTarget: 12,
    maxTarget: 30,
    primaryOperations: ['skip-count', 'add'],
    jumpPads: [2, 5, 10, 1, -2],
    weightOptions: [10, 5, 1],
  },
  6: {
    month: 6,
    title: 'Month 6: Multi-Step Combos & Fair Grouping',
    mathFocus: 'Flexible 2-digit sums, differences, and equal-group targets up to 40',
    physicsFocus: 'Combined gravity, torque & free-play simple machine sandbox',
    minTarget: 16,
    maxTarget: 40,
    primaryOperations: ['add', 'sub', 'missing-addend', 'skip-count'],
    jumpPads: [10, 5, 2, 1, -5, -1],
    weightOptions: [10, 5, 1],
  },
};

export function getMonthSpec(month: MonthId): MonthSpec {
  return MONTH_CURRICULA[month];
}
