import { describe, expect, it } from 'vitest';
import {
  applySnapToTen,
  createParabolicJump,
  createWeight,
  FIXED_DT,
  SeesawPhysics,
  stepParabolicJump,
  sumWeights,
} from '../../src/physics/engine2d';
import { SandboxPhysicsWorld } from '../../src/physics/sandboxPhysics';

describe('Parabolic Gravity Jump Physics', () => {
  it('launches along a real parabolic arc and lands exactly on target coordinates', () => {
    const jump = createParabolicJump(100, 420, 460, 420, 0.5, 1600);
    let apexY = 420;
    let landed = false;

    for (let frame = 0; frame < 60; frame++) {
      landed = stepParabolicJump(jump, FIXED_DT);
      if (jump.y < apexY) apexY = jump.y;
      if (landed) break;
    }

    expect(landed).toBe(true);
    expect(apexY).toBeLessThan(375); // Must arc visibly into the air
    expect(jump.x).toBeCloseTo(460, 2);
    expect(jump.y).toBeCloseTo(420, 2);
  });
});

describe('Volcano Seesaw Torque & Snap-to-Ten Physics', () => {
  it('tips left when underweighted, tips right when overweighted, and settles level when equal', () => {
    const seesaw = new SeesawPhysics();

    // Underweighted: 14 vs 8 -> tips left (negative angle)
    seesaw.reset(14, 8);
    for (let i = 0; i < 120; i++) seesaw.step(FIXED_DT);
    expect(seesaw.angle).toBeLessThan(-0.1);
    expect(seesaw.isBalanced()).toBe(false);

    // Overweighted: 14 vs 18 -> tips right (positive angle)
    seesaw.setMasses(14, 18);
    for (let i = 0; i < 150; i++) seesaw.step(FIXED_DT);
    expect(seesaw.angle).toBeGreaterThan(0.1);
    expect(seesaw.isBalanced()).toBe(false);

    // Balanced: 14 vs 14 -> converges flat within tolerance inside 180 frames
    seesaw.setMasses(14, 14);
    seesaw.applyDropImpulse('right', 4);
    for (let i = 0; i < 200; i++) seesaw.step(FIXED_DT);
    expect(Math.abs(seesaw.angle)).toBeLessThan(0.045);
    expect(seesaw.isBalanced()).toBe(true);
  });

  it('fuses 10 single pebbles into a Golden 10-Boulder while conserving exact total mass', () => {
    const tray = [];
    for (let i = 0; i < 13; i++) {
      tray.push(createWeight(1, i));
    }
    const beforeMass = sumWeights(tray);
    const { weights, snappedCount } = applySnapToTen(tray, 100);

    expect(snappedCount).toBe(1);
    expect(sumWeights(weights)).toBe(beforeMass);
    expect(weights.filter((w) => w.isGoldenTen).length).toBe(1);
    expect(weights.filter((w) => w.value === 1).length).toBe(3);
  });
});

describe('Sandbox Gravity & Collision Physics', () => {
  it('keeps bodies inside viewport bounds and reduces gravity cleanly in Moon mode', () => {
    const sandbox = new SandboxPhysicsWorld();
    const earthG = sandbox.getGravity();
    sandbox.spawn('egg', 200, 100);
    sandbox.spawn('boulder10', 220, 100);

    for (let i = 0; i < 120; i++) {
      sandbox.step(800, 500, FIXED_DT);
    }

    for (const b of sandbox.bodies) {
      expect(b.x).toBeGreaterThanOrEqual(b.radius);
      expect(b.x).toBeLessThanOrEqual(800 - b.radius);
      expect(b.y).toBeLessThanOrEqual(500);
    }

    expect(sandbox.toggleGravity()).toBe('moon');
    expect(sandbox.getGravity()).toBeLessThan(earthG * 0.35);
  });
});
