import type { SeesawWeight } from '../core/types';

export const FIXED_DT = 1 / 60;

export interface Vec2 {
  x: number;
  y: number;
}

export interface JumpArcState {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  elapsed: number;
  duration: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  squashX: number;
  squashY: number;
}

/**
 * Computes exact parabolic initial velocities (vx, vy) under gravity g
 * so a dinosaur leaps cleanly from (startX, startY) and lands at (endX, endY).
 */
export function createParabolicJump(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  durationSec = 0.52,
  gravity = 1650
): JumpArcState {
  const vx = (endX - startX) / durationSec;
  const vy = (endY - startY - 0.5 * gravity * durationSec * durationSec) / durationSec;
  return {
    active: true,
    x: startX,
    y: startY,
    vx,
    vy,
    gravity,
    elapsed: 0,
    duration: durationSec,
    startX,
    startY,
    endX,
    endY,
    squashX: 0.84,
    squashY: 1.22,
  };
}

export function stepParabolicJump(jump: JumpArcState, dt: number = FIXED_DT): boolean {
  if (!jump.active) return true;
  jump.elapsed += dt;
  if (jump.elapsed >= jump.duration) {
    jump.x = jump.endX;
    jump.y = jump.endY;
    jump.vx = 0;
    jump.vy = 0;
    jump.active = false;
    jump.squashX = 1.24;
    jump.squashY = 0.78;
    return true;
  }
  const t = jump.elapsed;
  jump.x = jump.startX + jump.vx * t;
  jump.y = jump.startY + jump.vy * t + 0.5 * jump.gravity * t * t;
  // Subtle aerodynamic stretch near takeoff/landing
  const progress = t / jump.duration;
  const stretch = Math.sin(progress * Math.PI) * 0.12;
  jump.squashX = 1 - stretch * 0.6;
  jump.squashY = 1 + stretch;
  return false;
}

export function sampleParabolicArc(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  steps = 12,
  durationSec = 0.52,
  gravity = 1650
): Vec2[] {
  const jump = createParabolicJump(startX, startY, endX, endY, durationSec, gravity);
  const points: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (durationSec * i) / steps;
    points.push({
      x: startX + jump.vx * t,
      y: startY + jump.vy * t + 0.5 * gravity * t * t,
    });
  }
  return points;
}

/**
 * Rigid-body lever torque physics for Volcano Seesaw.
 * Negative angle = left side down (left heavier); positive angle = right side down (right heavier).
 */
export class SeesawPhysics {
  angle = 0;
  angularVelocity = 0;
  leftMass = 10;
  rightMass = 0;
  readonly maxAngle = 0.32; // ~18.3 degrees
  private readonly gravityTorqueScale = 0.52;
  private readonly springRestore = 2.8;
  private readonly damping = 5.4;

  setMasses(leftMass: number, rightMass: number): void {
    this.leftMass = Math.max(0, leftMass);
    this.rightMass = Math.max(0, rightMass);
  }

  applyDropImpulse(side: 'left' | 'right', mass: number): void {
    const dir = side === 'right' ? 1 : -1;
    const impulse = Math.min(1.6, 0.25 + mass * 0.11);
    this.angularVelocity += dir * impulse;
  }

  reset(leftMass: number, rightMass = 0): void {
    this.leftMass = leftMass;
    this.rightMass = rightMass;
    this.angle = leftMass > rightMass ? -0.26 : rightMass > leftMass ? 0.26 : 0;
    this.angularVelocity = 0;
  }

  step(dt: number = FIXED_DT): void {
    const massDiff = this.rightMass - this.leftMass;
    const netTorque = massDiff * this.gravityTorqueScale;
    const restoring = -this.angle * this.springRestore;
    const drag = -this.angularVelocity * this.damping;
    const inertia = Math.max(1.2, 1.0 + (this.leftMass + this.rightMass) * 0.06);

    const alpha = (netTorque + restoring + drag) / inertia;
    this.angularVelocity += alpha * dt;
    this.angle += this.angularVelocity * dt;

    if (this.angle > this.maxAngle) {
      this.angle = this.maxAngle;
      if (this.angularVelocity > 0) this.angularVelocity *= -0.25;
    } else if (this.angle < -this.maxAngle) {
      this.angle = -this.maxAngle;
      if (this.angularVelocity < 0) this.angularVelocity *= -0.25;
    }
  }

  isBalanced(): boolean {
    return (
      this.leftMass === this.rightMass &&
      Math.abs(this.angle) <= 0.045 &&
      Math.abs(this.angularVelocity) <= 0.12
    );
  }
}

let weightSeq = 0;

export function createWeight(value: number, nowMs = 0): SeesawWeight {
  weightSeq += 1;
  return {
    id: `w-${weightSeq}-${value}`,
    value,
    isGoldenTen: value === 10,
    spawnTime: nowMs,
  };
}

/**
 * Snap-to-Ten bundling rule:
 * Whenever 10 or more 1-pebbles sit on the seesaw tray, fuse 10 of them into one Golden 10-Boulder.
 * Preserves total mass identically.
 */
export function applySnapToTen(
  weights: SeesawWeight[],
  nowMs = 0
): { weights: SeesawWeight[]; snappedCount: number } {
  const ones = weights.filter((w) => w.value === 1);
  const others = weights.filter((w) => w.value !== 1);
  let snappedCount = 0;
  const remainingOnes = [...ones];
  const fusedTens: SeesawWeight[] = [];

  while (remainingOnes.length >= 10) {
    remainingOnes.splice(0, 10);
    fusedTens.push(createWeight(10, nowMs));
    snappedCount += 1;
  }

  if (snappedCount === 0) {
    return { weights, snappedCount: 0 };
  }
  return {
    weights: [...others, ...fusedTens, ...remainingOnes],
    snappedCount,
  };
}

export function sumWeights(weights: readonly SeesawWeight[]): number {
  return weights.reduce((acc, item) => acc + item.value, 0);
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  shape: 'circle' | 'star' | 'rect';
}

export class ParticleSystem {
  particles: Particle[] = [];

  burst(x: number, y: number, count: number, palette: string[], speed = 280): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const mag = speed * (0.45 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - 120,
        size: 6 + Math.random() * 7,
        color: palette[i % palette.length],
        life: 0,
        maxLife: 0.65 + Math.random() * 0.55,
        shape: i % 3 === 0 ? 'star' : i % 2 === 0 ? 'circle' : 'rect',
      });
    }
  }

  step(dt: number = FIXED_DT, floorY = 9999): void {
    const next: Particle[] = [];
    for (const p of this.particles) {
      p.life += dt;
      if (p.life >= p.maxLife) continue;
      p.vy += 680 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > floorY) {
        p.y = floorY;
        p.vy *= -0.45;
        p.vx *= 0.8;
      }
      next.push(p);
    }
    this.particles = next;
  }
}
