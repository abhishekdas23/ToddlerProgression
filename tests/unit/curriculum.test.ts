import { describe, expect, it } from 'vitest';
import { splitSpeechIntoPhrases } from '../../src/audio/voiceGuide';
import { createPRNG } from '../../src/core/prng';
import { RoundStateMachine } from '../../src/core/stateMachine';
import { createDefaultProfile } from '../../src/core/storage';
import type { MonthId, PlayableWorldId } from '../../src/core/types';
import { getSkillProgress, recordMiss, recordWin } from '../../src/curriculum/adaptiveEngine';
import { generateProblem } from '../../src/curriculum/problemGenerator';
import { MONTH_CURRICULA } from '../../src/curriculum/syllabus';

describe('6-Month Curriculum & Seeded Problem Generator Fuzz Loop', () => {
  it('opens Orange Picnic Month 1 Round 0 with iconic 10 oranges -> give Dino 5 (5 on each side)', () => {
    const rng = createPRNG(123);
    const p = generateProblem('orange-picnic', 1, rng, 0);
    expect(p.picnicLeftInitial).toBe(10);
    expect(p.picnicBagInitial).toBe(0);
    expect(p.picnicBagTarget).toBe(5);
  });

  it('generates 900 valid, solvable problems across all 6 months and all 3 playable worlds', () => {
    const months: MonthId[] = [1, 2, 3, 4, 5, 6];
    const worlds: PlayableWorldId[] = ['orange-picnic', 'hop-line', 'volcano-seesaw'];
    const rng = createPRNG(424242);

    for (const month of months) {
      const spec = MONTH_CURRICULA[month];
      expect(spec.month).toBe(month);

      for (const world of worlds) {
        for (let i = 0; i < 50; i++) {
          const problem = generateProblem(world, month, rng, i);
          expect(problem.targetValue).toBeGreaterThanOrEqual(problem.minLine);
          expect(problem.targetValue).toBeLessThanOrEqual(problem.maxLine);
          expect(problem.startValue).toBeGreaterThanOrEqual(problem.minLine);
          expect(problem.startValue).toBeLessThanOrEqual(problem.maxLine);

          if (world === 'orange-picnic') {
            const left = problem.picnicLeftInitial ?? 0;
            const bagInit = problem.picnicBagInitial ?? 0;
            const bagTarget = problem.picnicBagTarget ?? 0;
            expect(left).toBeGreaterThanOrEqual(1);
            expect(left).toBeLessThanOrEqual(20);
            expect(bagTarget).toBeGreaterThan(bagInit);
            expect(bagTarget - bagInit).toBeLessThanOrEqual(left);
            expect(bagTarget).toBeLessThanOrEqual(20);
          }

          if (world === 'hop-line' && month === 1) {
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

describe('Human-Like Speech Phrasing & Natural Pauses', () => {
  it('splits sentences and ellipses into distinct phrases with natural breathing pauses', () => {
    const phrases = splitSpeechIntoPhrases(
      "Woohoo! ... You did it! ... Dino has 5 oranges, and 5 are left!"
    );
    expect(phrases.length).toBe(4);
    expect(phrases[0]).toEqual({ text: 'Woohoo!', pauseAfterMs: 320 });
    expect(phrases[1]).toEqual({ text: 'You did it!', pauseAfterMs: 320 });
    expect(phrases[2]).toEqual({ text: 'Dino has 5 oranges,', pauseAfterMs: 180 });
    expect(phrases[3]).toEqual({ text: 'and 5 are left!', pauseAfterMs: 320 });
  });
});

describe('Adaptive Scaffolding & Mastery Promotion Loop', () => {
  it('activates visual scaffold after 2 misses, guided scaffold after 3, and promotes after 5 clean wins', () => {
    const profile = createDefaultProfile();
    expect(profile.settings.activeMonth).toBe(1);

    expect(recordMiss(profile, 'orange-picnic', 1).scaffoldLevel).toBe(0);
    expect(recordMiss(profile, 'orange-picnic', 1).scaffoldLevel).toBe(1);
    expect(recordMiss(profile, 'orange-picnic', 1).scaffoldLevel).toBe(2);

    const win1 = recordWin(profile, 'orange-picnic', 1);
    expect(win1.scaffoldLevel).toBe(0);
    expect(getSkillProgress(profile, 'orange-picnic', 1).consecutiveMisses).toBe(0);

    let promoted: MonthId | null = null;
    for (let i = 0; i < 5; i++) {
      const res = recordWin(profile, 'orange-picnic', 1);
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
