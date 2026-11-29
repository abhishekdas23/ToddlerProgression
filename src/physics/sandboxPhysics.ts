import { FIXED_DT } from './engine2d';

export type SandboxBodyKind = 'egg' | 'boulder10' | 'raptor';

export interface SandboxBody {
  id: number;
  kind: SandboxBodyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  restitution: number;
  color: string;
}

export class SandboxPhysicsWorld {
  bodies: SandboxBody[] = [];
  gravityMode: 'earth' | 'moon' = 'earth';
  private nextId = 1;

  getGravity(): number {
    return this.gravityMode === 'earth' ? 980 : 210;
  }

  toggleGravity(): 'earth' | 'moon' {
    this.gravityMode = this.gravityMode === 'earth' ? 'moon' : 'earth';
    // Give existing bodies a playful little float nudge when switching to moon
    if (this.gravityMode === 'moon') {
      for (const b of this.bodies) {
        b.vy -= 140;
      }
    }
    return this.gravityMode;
  }

  spawn(kind: SandboxBodyKind, x: number, y: number): SandboxBody {
    if (this.bodies.length >= 24) {
      this.bodies.shift();
    }
    const preset =
      kind === 'egg'
        ? { radius: 22, mass: 1, restitution: 0.84, color: '#fff3d1' }
        : kind === 'boulder10'
          ? { radius: 30, mass: 10, restitution: 0.24, color: '#ffb703' }
          : { radius: 26, mass: 3, restitution: 0.72, color: '#2ec46b' };

    const body: SandboxBody = {
      id: this.nextId++,
      kind,
      x,
      y,
      vx: (Math.random() - 0.5) * 140,
      vy: -120,
      ...preset,
    };
    this.bodies.push(body);
    return body;
  }

  kickNearest(x: number, y: number): boolean {
    for (const b of this.bodies) {
      const dx = b.x - x;
      const dy = b.y - y;
      if (dx * dx + dy * dy <= (b.radius + 26) * (b.radius + 26)) {
        b.vy = this.gravityMode === 'moon' ? -290 : -520;
        b.vx += (Math.random() - 0.5) * 200;
        return true;
      }
    }
    return false;
  }

  clear(): void {
    this.bodies = [];
  }

  step(width: number, height: number, dt: number = FIXED_DT): void {
    const g = this.getGravity();
    const floorY = height - 28;

    for (const b of this.bodies) {
      b.vy += g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.y + b.radius > floorY) {
        b.y = floorY - b.radius;
        b.vy = -Math.abs(b.vy) * b.restitution;
        b.vx *= 0.96;
        if (Math.abs(b.vy) < 18) b.vy = 0;
      }
      if (b.x - b.radius < 12) {
        b.x = 12 + b.radius;
        b.vx = Math.abs(b.vx) * b.restitution;
      } else if (b.x + b.radius > width - 12) {
        b.x = width - 12 - b.radius;
        b.vx = -Math.abs(b.vx) * b.restitution;
      }
    }

    // Simple pairwise elastic-ish circle collision resolution
    for (let i = 0; i < this.bodies.length; i++) {
      for (let j = i + 1; j < this.bodies.length; j++) {
        const a = this.bodies[i];
        const b = this.bodies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;
        if (dist > 0.001 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;
          const totalMass = a.mass + b.mass;
          a.x -= nx * overlap * (b.mass / totalMass);
          a.y -= ny * overlap * (b.mass / totalMass);
          b.x += nx * overlap * (a.mass / totalMass);
          b.y += ny * overlap * (a.mass / totalMass);

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const e = Math.min(a.restitution, b.restitution);
            const impulse = (-(1 + e) * velAlongNormal) / (1 / a.mass + 1 / b.mass);
            a.vx -= (impulse / a.mass) * nx;
            a.vy -= (impulse / a.mass) * ny;
            b.vx += (impulse / b.mass) * nx;
            b.vy += (impulse / b.mass) * ny;
          }
        }
      }
    }
  }
}
