import { describe, expect, it } from 'vitest';
import { createPRNG } from '../../src/core/prng';
import { RoundStateMachine } from '../../src/core/stateMachine';
import { createDefaultProfile } from '../../src/core/storage';
import type { MonthId, PlayableWorldId } from '../../src/core/types';
import { getSkillProgress, recordMiss, recordWin } from '../../src/curriculum/adaptiveEngine';
import { generateProblem } from '../../src/curriculum/problemGenerator';
import { MONTH_CURRICULA } from '../../src/curriculum/syllabus';

describe('6-Month Curriculum & Seeded Problem Generator Fuzz Loop', () => {
  it('generates 600 valid, solvable problems across all 6 months and both worlds', () => {
    const months: MonthId[] = [1, 2, 3, 4, 5, 6];
    const worlds: PlayableWorldId[] = ['hop-line', 'volcano-seesaw'];
    const rng = createPRNG(424242);

    for (const month of months) {
      const spec = MONTH_CURRICULA[month];
      expect(spec.month).toBe(month);

      for (const world of worlds) {
        for (let i = 0; i < 50; i++) {
          const problem = generateProblem(world, month, rng);
          expect(problem.targetValue).toBeGreaterThanOrEqual(problem.minLine);
          expect(problem.targetValue).toBeLessThanOrEqual(problem.maxLine);
          expect(problem.startValue).toBeGreaterThanOrEqual(problem.minLine);
          expect(problem.startValue).toBeLessThanOrEqual(problem.maxLine);
          expect(problem.jumpPads.length).toBeGreaterThanOrEqual(4);
          expect(problem.weightOptions).toContain(1);
          expect(problem.weightOptions).toContain(10);

          if (world === 'hop-line' && month === 1) {
            // Month 1 must always push beyond 10 (teen sums 11-20)
            expect(problem.targetValue).toBeGreaterThanOrEqual(11);
            expect(problem.targetValue).toBeLessThanOrEqual(20);
            expect(problem.startValue + problem.deltaValue).toBe(problem.targetValue);
          }

          if (world === 'volcano-seesaw') {
            expect(problem.targetValue).toBeGreaterThanOrEqual(11);
            expect(problem.initialRightWeight).toBeLessThan(problem.targetValue);
          }
        }
      }
    }
  });

  it('produces identical problem sequences for the same PRNG seed', () => {
    const r1 = createPRNG(999);
    const r2 = createPRNG(999);
    for (let i = 0; i < 20; i++) {
      const p1 = generateProblem('hop-line', 1, r1);
      const p2 = generateProblem('hop-line', 1, r2);
      expect(p1.startValue).toBe(p2.startValue);
      expect(p1.deltaValue).toBe(p2.deltaValue);
      expect(p1.targetValue).toBe(p2.targetValue);
    }
  });
});

describe('Adaptive Scaffolding & Mastery Promotion Loop', () => {
  it('activates visual scaffold after 2 misses, guided scaffold after 3, and promotes after 5 clean wins', () => {
    const profile = createDefaultProfile();
    expect(profile.settings.activeMonth).toBe(1);

    // 1st miss: still scaffold 0
    expect(recordMiss(profile, 'hop-line', 1).scaffoldLevel).toBe(0);
    // 2nd miss: activates visual scaffold 1
    expect(recordMiss(profile, 'hop-line', 1).scaffoldLevel).toBe(1);
    // 3rd miss: activates guided scaffold 2
    expect(recordMiss(profile, 'hop-line', 1).scaffoldLevel).toBe(2);

    // Win resets consecutive misses and clears heavy scaffold
    const win1 = recordWin(profile, 'hop-line', 1);
    expect(win1.scaffoldLevel).toBe(0);
    expect(getSkillProgress(profile, 'hop-line', 1).consecutiveMisses).toBe(0);

    // 5 consecutive independent wins promote Month 1 -> Month 2 and unlock trophies
    let promoted: MonthId | null = null;
    for (let i = 0; i < 5; i++) {
      const res = recordWin(profile, 'hop-line', 1);
      if (res.promotedMonth) promoted = res.promotedMonth;
    }

    expect(promoted).toBe(2);
    expect(profile.settings.activeMonth).toBe(2);
    expect(profile.stars).toBe(6);
    expect(profile.trophies.length).toBeGreaterThan(1);
  });
});

describe('Round Finite State Machine', () => {
  it('enforces valid lifecycle transitions and rejects invalid jumps', () => {
    const fsm = new RoundStateMachine();
    expect(fsm.getPhase()).toBe('IDLE_INTRO');
    expect(fsm.transition('CELEBRATE')).toBe(false);
    expect(fsm.transition('AWAITING_INPUT')).toBe(true);
    expect(fsm.transition('SIMULATING_ACTION')).toBe(true);
    expect(fsm.transition('EVALUATING')).toBe(true);
    expect(fsm.transition('MISMATCH_FEEDBACK')).toBe(true);
    expect(fsm.transition('AWAITING_INPUT')).toBe(true);
    expect(fsm.transition('SIMULATING_ACTION')).toBe(true);
    expect(fsm.transition('EVALUATING')).toBe(true);
    expect(fsm.transition('CELEBRATE')).toBe(true);
    expect(fsm.transition('NEXT_ROUND')).toBe(true);
  });
});
