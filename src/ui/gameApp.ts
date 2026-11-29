import { SynthSfx } from '../audio/synthSfx';
import { VoiceGuide } from '../audio/voiceGuide';
import { createPRNG, type PRNG } from '../core/prng';
import { RoundStateMachine } from '../core/stateMachine';
import { clearProfile, loadProfile, saveProfile } from '../core/storage';
import type {
  DinoTestAPI,
  InteractiveHitbox,
  MathProblem,
  MonthId,
  PlayerProfile,
  PlayableWorldId,
  SeesawWeight,
  SelfTestStepResult,
  TestTelemetry,
  WorldId,
} from '../core/types';
import { getSkillProgress, recordMiss, recordWin } from '../curriculum/adaptiveEngine';
import { generateProblem } from '../curriculum/problemGenerator';
import { getMonthSpec } from '../curriculum/syllabus';
import {
  applySnapToTen,
  createParabolicJump,
  createWeight,
  FIXED_DT,
  ParticleSystem,
  sampleParabolicArc,
  SeesawPhysics,
  stepParabolicJump,
  sumWeights,
  type JumpArcState,
} from '../physics/engine2d';
import { SandboxPhysicsWorld, type SandboxBodyKind } from '../physics/sandboxPhysics';
import {
  drawParticles,
  drawRaptor,
  drawSkyAndVolcano,
  drawTriceratops,
  drawWeightBoulder,
} from './dinoArt';

const CELEBRATION_PALETTE = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ffffff'];

export class DinoGameApp {
  private root: HTMLElement;
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private uiLayer!: HTMLElement;

  private profile: PlayerProfile = loadProfile();
  private sfx = new SynthSfx();
  private voice = new VoiceGuide();
  private fsm = new RoundStateMachine();
  private rng: PRNG = createPRNG(20261126);

  private world: WorldId = 'island-map';
  private problem: MathProblem | null = null;
  private parentGateOpen = false;
  private selfTestBannerEl: HTMLElement | null = null;

  // Hop-Line Canyon state
  private hopCurrentValue = 0;
  private hopPrevValue = 0;
  private hopLastDelta = 0;
  private hopJump: JumpArcState | null = null;
  private raptorMood: 'happy' | 'curious' | 'celebrate' = 'happy';
  private raptorSquashX = 1;
  private raptorSquashY = 1;
  private hopCelebrateTimer = 0;

  // Volcano Seesaw state
  private seesaw = new SeesawPhysics();
  private rightWeights: SeesawWeight[] = [];
  private snapToTenCount = 0;
  private snapBannerTimer = 0;
  private seesawStableFrames = 0;
  private seesawEvaluateCooldown = 0;
  private draggingWeightValue: number | null = null;
  private dragGhostEl: HTMLElement | null = null;
  private pendingRenderUI = false;

  // Sandbox state
  private sandbox = new SandboxPhysicsWorld();
  private sandboxSelectedKind: SandboxBodyKind = 'egg';

  // Shared animation & pointer state
  private particles = new ParticleSystem();
  private pointerX = 0;
  private pointerY = 0;
  private rafId = 0;
  private lastFrameMs = 0;
  private accumulator = 0;
  private elapsedSec = 0;

  // Parent gate press-and-hold timer
  private holdRaf = 0;
  private holdStartMs = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    this.sfx.enabled = this.profile.settings.sfxEnabled;
    this.voice.enabled = this.profile.settings.voiceEnabled;
    this.mountDOM();
    this.attachCanvasEvents();
    this.openWorld('island-map');
    this.startLoop();
    this.exposeTestAPI();
  }

  private mountDOM(): void {
    this.root.innerHTML = '';
    const shell = document.createElement('div');
    shell.className = 'game-shell';

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'game-canvas';
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable');
    this.ctx = ctx;

    this.uiLayer = document.createElement('div');
    shell.appendChild(this.canvas);
    shell.appendChild(this.uiLayer);
    this.root.appendChild(shell);

    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
  }

  private resizeCanvas(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private attachCanvasEvents(): void {
    this.canvas.addEventListener('pointermove', (e) => {
      this.pointerX = e.clientX;
      this.pointerY = e.clientY;
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerX = e.clientX;
      this.pointerY = e.clientY;

      if (this.world === 'sandbox') {
        const kicked = this.sandbox.kickNearest(e.clientX, e.clientY);
        if (kicked) {
          this.sfx.playHop(3);
        } else {
          this.sandbox.spawn(this.sandboxSelectedKind, e.clientX, e.clientY);
          this.sfx.playThud(this.sandboxSelectedKind === 'boulder10');
        }
        return;
      }

      if (this.world === 'hop-line' && this.problem && this.fsm.getPhase() === 'AWAITING_INPUT') {
        const clickedNum = this.hitTestNumberBoulder(e.clientX, e.clientY);
        if (clickedNum !== null && clickedNum !== this.hopCurrentValue) {
          this.performHopDelta(clickedNum - this.hopCurrentValue);
        }
        return;
      }

      if (this.world === 'volcano-seesaw' && this.fsm.getPhase() === 'AWAITING_INPUT') {
        // Allow tapping the right seesaw tray directly to pop the last added weight off
        const tray = this.getSeesawRightTrayRect();
        if (
          e.clientX >= tray.x &&
          e.clientX <= tray.x + tray.width &&
          e.clientY >= tray.y &&
          e.clientY <= tray.y + tray.height &&
          this.rightWeights.length > (this.problem?.initialRightWeight ? 1 : 0)
        ) {
          this.removeLastWeight();
        }
      }
    });
  }

  openWorld(nextWorld: WorldId): void {
    this.voice.stop();
    this.world = nextWorld;
    this.parentGateOpen = false;
    this.hopJump = null;
    this.raptorMood = 'happy';
    this.particles.particles = [];
    this.draggingWeightValue = null;
    this.pendingRenderUI = false;
    if (this.dragGhostEl) {
      this.dragGhostEl.remove();
      this.dragGhostEl = null;
    }

    if (nextWorld === 'hop-line' || nextWorld === 'volcano-seesaw') {
      this.startNewRound(nextWorld);
    } else {
      this.problem = null;
      this.fsm.forceReset('IDLE_INTRO');
      if (nextWorld === 'sandbox') {
        this.sandbox.clear();
        const w = window.innerWidth;
        this.sandbox.spawn('raptor', w * 0.35, 140);
        this.sandbox.spawn('egg', w * 0.52, 120);
        this.sandbox.spawn('boulder10', w * 0.66, 120);
        this.voice.speak('Dino sandbox! Tap to bounce!');
      }
      this.renderUI();
    }
  }

  private startNewRound(world: PlayableWorldId): void {
    const month = this.profile.settings.activeMonth;
    this.problem = generateProblem(world, month, this.rng);
    this.fsm.forceReset('IDLE_INTRO');
    this.fsm.transition('AWAITING_INPUT');
    this.raptorMood = 'happy';
    this.hopJump = null;
    this.hopCelebrateTimer = 0;

    if (world === 'hop-line') {
      this.hopCurrentValue = this.problem.startValue;
      this.hopPrevValue = this.problem.startValue;
      this.hopLastDelta = 0;
      const phrase =
        this.problem.operation === 'sub'
          ? `Hop back from ${this.problem.startValue} to ${this.problem.targetValue}!`
          : `Help Dino jump from ${this.problem.startValue} to ${this.problem.targetValue}!`;
      this.voice.speak(phrase);
    } else {
      this.rightWeights = [];
      if (this.problem.initialRightWeight > 0) {
        this.rightWeights.push(createWeight(this.problem.initialRightWeight, performance.now()));
      }
      this.seesaw.reset(this.problem.targetValue, sumWeights(this.rightWeights));
      this.seesawStableFrames = 0;
      this.seesawEvaluateCooldown = 0;
      this.voice.speak(`Balance the seesaw! Make ${this.problem.targetValue}!`);
    }

    this.renderUI();
  }

  private getCurrentScaffoldLevel(): 0 | 1 | 2 {
    if (this.profile.settings.alwaysScaffold) {
      return 1;
    }
    if (this.world !== 'hop-line' && this.world !== 'volcano-seesaw') return 0;
    return getSkillProgress(this.profile, this.world, this.profile.settings.activeMonth).scaffoldLevel;
  }

  // ==================== HOP-LINE CANYON LOGIC ====================

  private getStoneLayout(): { numbers: number[]; positions: Map<number, { x: number; y: number; r: number }> } {
    const p = this.problem;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const groundY = Math.min(h - 118, h * 0.72);
    const positions = new Map<number, { x: number; y: number; r: number }>();
    if (!p) return { numbers: [], positions };

    const minVal = p.minLine;
    const maxVal = p.maxLine;
    const numbers: number[] = [];
    for (let n = minVal; n <= maxVal; n++) numbers.push(n);

    const padX = Math.max(36, w * 0.045);
    const spanW = Math.max(200, w - padX * 2);
    const stepX = numbers.length > 1 ? spanW / (numbers.length - 1) : spanW;
    const stoneR = Math.max(14, Math.min(24, stepX * 0.42));

    numbers.forEach((n, idx) => {
      positions.set(n, { x: padX + idx * stepX, y: groundY, r: stoneR });
    });
    return { numbers, positions };
  }

  private hitTestNumberBoulder(px: number, py: number): number | null {
    const { positions } = this.getStoneLayout();
    for (const [num, pos] of positions.entries()) {
      if (Math.hypot(px - pos.x, py - pos.y) <= Math.max(28, pos.r + 10)) {
        return num;
      }
    }
    return null;
  }

  private performHopDelta(delta: number): void {
    if (!this.problem) return;
    if (this.fsm.getPhase() !== 'AWAITING_INPUT' && this.fsm.getPhase() !== 'MISMATCH_FEEDBACK') return;

    const nextVal = Math.max(
      this.problem.minLine,
      Math.min(this.problem.maxLine, this.hopCurrentValue + delta)
    );
    if (nextVal === this.hopCurrentValue) {
      this.sfx.playGentleNudge();
      return;
    }

    const { positions } = this.getStoneLayout();
    const fromPos = positions.get(this.hopCurrentValue);
    const toPos = positions.get(nextVal);
    if (!fromPos || !toPos) return;

    this.fsm.transition('SIMULATING_ACTION');
    this.raptorMood = 'happy';
    const distScale = Math.min(0.68, 0.36 + Math.abs(delta) * 0.035);
    this.hopPrevValue = this.hopCurrentValue;
    this.hopLastDelta = nextVal - this.hopCurrentValue;
    this.hopJump = createParabolicJump(fromPos.x, fromPos.y - 16, toPos.x, toPos.y - 16, distScale, 1550);
    this.hopCurrentValue = nextVal;
    this.sfx.playHop(nextVal);

    // Golden 10 celebration sparkle when crossing or landing on a multiple of 10
    if (nextVal > 0 && nextVal % 10 === 0) {
      this.sfx.playSnapTen();
      this.particles.burst(toPos.x, toPos.y - 24, 14, ['#ffe066', '#ffb703', '#ffffff'], 220);
    }
  }

  private evaluateHopLanding(): void {
    if (!this.problem) return;
    this.fsm.transition('EVALUATING');
    const { positions } = this.getStoneLayout();
    const pos = positions.get(this.hopCurrentValue);

    if (this.hopCurrentValue === this.problem.targetValue) {
      this.raptorMood = 'celebrate';
      this.fsm.transition('CELEBRATE');
      this.sfx.playCelebrate();
      if (pos) {
        this.particles.burst(pos.x, pos.y - 60, 34, CELEBRATION_PALETTE, 340);
      }
      const outcome = recordWin(this.profile, 'hop-line', this.problem.month);
      saveProfile(this.profile);
      this.voice.speak(
        outcome.unlockedTrophy ? `Roar-some! ${this.hopCurrentValue}! You won a new dino trophy!` : `Roar-some! ${this.hopCurrentValue}!`
      );
      this.hopCelebrateTimer = 1.45;
      this.renderUI();
      return;
    }

    // Physicalized mistake: never a harsh red X! Dino looks toward target and hints gently.
    this.raptorMood = 'curious';
    const diff = this.problem.targetValue - this.hopCurrentValue;
    const movedWrongWay =
      (this.problem.operation === 'add' && this.hopLastDelta < 0 && this.hopPrevValue < this.problem.targetValue) ||
      (this.problem.operation === 'sub' && this.hopLastDelta > 0 && this.hopPrevValue > this.problem.targetValue);
    const overshot =
      (this.problem.operation === 'add' && this.hopCurrentValue > this.problem.targetValue) ||
      (this.problem.operation === 'sub' && this.hopCurrentValue < this.problem.targetValue);

    // Count as a gentle miss on overshoot or hopping away from the goal; incremental forward hops stay encouraging
    if (movedWrongWay || overshot) {
      recordMiss(this.profile, 'hop-line', this.problem.month);
      saveProfile(this.profile);
      this.sfx.playGentleNudge();
      this.voice.speak(
        diff > 0
          ? `Oops! Now on ${this.hopCurrentValue}. Jump ${diff} more!`
          : `Whoa, past it! Hop back ${Math.abs(diff)}!`
      );
      this.fsm.transition('MISMATCH_FEEDBACK');
    } else {
      // Partial progress hop (e.g., 8 -> 10 on way to 13): encouraging feedback, stays ready for next jump
      this.voice.speak(`${this.hopCurrentValue}! ${diff} more to ${this.problem.targetValue}!`);
      this.fsm.transition('AWAITING_INPUT');
    }

    if (pos) {
      this.particles.burst(pos.x, pos.y - 8, 8, ['#e2e8f0', '#cbd5e1'], 120);
    }
    this.renderUI();
  }

  // ==================== VOLCANO SEESAW LOGIC ====================

  private getSeesawPivot(): { x: number; y: number; halfLen: number } {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const groundY = Math.min(h - 116, h * 0.72);
    return {
      x: w * 0.5,
      y: groundY - 42,
      halfLen: Math.min(230, w * 0.28),
    };
  }

  private getSeesawRightTrayRect(): { x: number; y: number; width: number; height: number } {
    const pivot = this.getSeesawPivot();
    const rx = pivot.x + Math.cos(this.seesaw.angle) * (pivot.halfLen * 0.72);
    const ry = pivot.y + Math.sin(this.seesaw.angle) * (pivot.halfLen * 0.72);
    return { x: rx - 95, y: ry - 110, width: 190, height: 130 };
  }

  private addSeesawWeight(value: number): void {
    if (!this.problem) return;
    const phase = this.fsm.getPhase();
    if (phase === 'CELEBRATE' || phase === 'NEXT_ROUND' || phase === 'EVALUATING') return;

    this.rightWeights.push(createWeight(value, performance.now()));
    const snap = applySnapToTen(this.rightWeights, performance.now());
    this.rightWeights = snap.weights;

    const pivot = this.getSeesawPivot();
    const rightX = pivot.x + pivot.halfLen * 0.72;
    const rightY = pivot.y - 20;

    if (snap.snappedCount > 0) {
      this.snapToTenCount += snap.snappedCount;
      this.snapBannerTimer = 1.6;
      this.sfx.playSnapTen();
      this.particles.burst(rightX, rightY, 26, ['#ffe066', '#ffb703', '#ffffff'], 280);
      this.voice.speak('Ten pebbles snapped into a Golden Ten Boulder!');
    } else {
      this.sfx.playThud(value >= 10);
    }

    const total = sumWeights(this.rightWeights);
    this.seesaw.setMasses(this.problem.targetValue, total);
    this.seesaw.applyDropImpulse('right', value);
    this.seesawStableFrames = 0;
    this.seesawEvaluateCooldown = 0.55;
    this.fsm.transition('SIMULATING_ACTION');
    this.renderUI();
  }

  private removeLastWeight(): void {
    if (!this.problem) return;
    const minKeep = this.problem.initialRightWeight > 0 ? 1 : 0;
    if (this.rightWeights.length <= minKeep) return;

    this.rightWeights.pop();
    const total = sumWeights(this.rightWeights);
    this.seesaw.setMasses(this.problem.targetValue, total);
    this.seesaw.applyDropImpulse('left', 3);
    this.sfx.playGentleNudge();
    this.seesawStableFrames = 0;
    this.seesawEvaluateCooldown = 0.35;
    if (this.fsm.getPhase() !== 'CELEBRATE' && this.fsm.getPhase() !== 'NEXT_ROUND') {
      this.fsm.transition('SIMULATING_ACTION');
    }
    this.renderUI();
  }

  private evaluateSeesawState(): void {
    if (!this.problem) return;
    const total = sumWeights(this.rightWeights);
    const target = this.problem.targetValue;

    if (total === target && this.seesaw.isBalanced()) {
      this.fsm.transition('EVALUATING');
      this.fsm.transition('CELEBRATE');
      this.sfx.playCelebrate();
      const pivot = this.getSeesawPivot();
      this.particles.burst(pivot.x, pivot.y - 60, 40, CELEBRATION_PALETTE, 350);
      recordWin(this.profile, 'volcano-seesaw', this.problem.month);
      saveProfile(this.profile);
      this.voice.speak(`Balanced! ${target} equals ${total}! Roar-some!`);
      this.hopCelebrateTimer = 1.5;
      this.renderUI();
      return;
    }

    if (total > target) {
      // Physicalized overshoot: plank tips heavy right; count as miss and nudge
      this.fsm.transition('EVALUATING');
      recordMiss(this.profile, 'volcano-seesaw', this.problem.month);
      saveProfile(this.profile);
      this.sfx.playGentleNudge();
      this.voice.speak(`Too heavy! ${total} is bigger than ${target}. Take one off!`);
      this.fsm.transition('MISMATCH_FEEDBACK');
      this.renderUI();
    } else if (total < target) {
      this.fsm.transition('AWAITING_INPUT');
      this.renderUI();
    }
  }

  // ==================== MAIN FIXED-TIMESTEP LOOP ====================

  private startLoop(): void {
    this.lastFrameMs = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;
      this.accumulator += rawDt;

      while (this.accumulator >= FIXED_DT) {
        this.fixedUpdate(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }

      this.drawFrame();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private fixedUpdate(dt: number): void {
    this.elapsedSec += dt;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const groundY = Math.min(h - 116, h * 0.72);

    this.particles.step(dt, groundY);
    if (this.snapBannerTimer > 0) this.snapBannerTimer = Math.max(0, this.snapBannerTimer - dt);

    // Smoothly relax squash-and-stretch
    this.raptorSquashX += (1 - this.raptorSquashX) * 0.16;
    this.raptorSquashY += (1 - this.raptorSquashY) * 0.16;

    if (this.world === 'hop-line') {
      if (this.hopJump && this.hopJump.active) {
        const landed = stepParabolicJump(this.hopJump, dt);
        this.raptorSquashX = this.hopJump.squashX;
        this.raptorSquashY = this.hopJump.squashY;
        if (landed) {
          this.evaluateHopLanding();
        }
      }
      if (this.fsm.getPhase() === 'CELEBRATE' && this.hopCelebrateTimer > 0) {
        this.hopCelebrateTimer -= dt;
        if (this.hopCelebrateTimer <= 0) {
          this.fsm.transition('NEXT_ROUND');
          this.startNewRound('hop-line');
        }
      }
    } else if (this.world === 'volcano-seesaw') {
      this.seesaw.step(dt);
      if (this.fsm.getPhase() === 'SIMULATING_ACTION') {
        if (this.seesawEvaluateCooldown > 0) {
          this.seesawEvaluateCooldown -= dt;
        } else {
          const total = sumWeights(this.rightWeights);
          if (this.problem && total === this.problem.targetValue) {
            if (this.seesaw.isBalanced()) {
              this.seesawStableFrames += 1;
              if (this.seesawStableFrames >= 10) {
                this.evaluateSeesawState();
              }
            }
          } else {
            this.evaluateSeesawState();
          }
        }
      } else if (this.fsm.getPhase() === 'CELEBRATE' && this.hopCelebrateTimer > 0) {
        this.hopCelebrateTimer -= dt;
        if (this.hopCelebrateTimer <= 0) {
          this.fsm.transition('NEXT_ROUND');
          this.startNewRound('volcano-seesaw');
        }
      }
    } else if (this.world === 'sandbox') {
      this.sandbox.step(w, groundY + 28, dt);
    }
  }

  // ==================== CANVAS RENDERER ====================

  private drawFrame(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const groundY = Math.min(h - 116, h * 0.72);
    const ctx = this.ctx;

    drawSkyAndVolcano(ctx, w, h, this.elapsedSec, groundY, this.world === 'sandbox' && this.sandbox.gravityMode === 'moon');

    if (this.world === 'island-map') {
      drawRaptor(ctx, w * 0.16, groundY + 4, { scale: 1.05, lookAtX: this.pointerX, lookAtY: this.pointerY });
      drawTriceratops(ctx, w * 0.84, groundY + 4, true);
    } else if (this.world === 'hop-line') {
      this.drawHopLineScene(ctx);
    } else if (this.world === 'volcano-seesaw') {
      this.drawSeesawScene(ctx);
    } else if (this.world === 'sandbox') {
      this.drawSandboxScene(ctx);
    }

    drawParticles(ctx, this.particles.particles);
  }

  private drawHopLineScene(ctx: CanvasRenderingContext2D): void {
    if (!this.problem) return;
    const { numbers, positions } = this.getStoneLayout();
    const scaffold = this.getCurrentScaffoldLevel();

    // Draw dotted guide jump arc when scaffold is active
    const curPos = positions.get(this.hopCurrentValue);
    const targetPos = positions.get(this.problem.targetValue);
    if (scaffold >= 1 && curPos && targetPos && this.hopCurrentValue !== this.problem.targetValue) {
      const pts = sampleParabolicArc(curPos.x, curPos.y - 24, targetPos.x, targetPos.y - 24, 14, 0.55, 1550);
      ctx.save();
      ctx.fillStyle = 'rgba(255, 107, 53, 0.72)';
      for (const pt of pts) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw numbered canyon stones (Golden glow on 10, 20, 30)
    for (const num of numbers) {
      const pos = positions.get(num);
      if (!pos) continue;
      const isTen = num > 0 && num % 10 === 0;
      const isTarget = num === this.problem.targetValue;

      ctx.save();
      ctx.fillStyle = isTarget ? '#ff6b35' : isTen ? '#ffb703' : '#e2e8f0';
      ctx.strokeStyle = isTarget ? '#ffffff' : isTen ? '#b56500' : '#64748b';
      ctx.lineWidth = isTarget || isTen ? 4 : 2.5;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, pos.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isTarget ? '#ffffff' : '#162436';
      ctx.font = `800 ${Math.max(13, Math.min(20, pos.r * 0.95))}px "Baloo 2", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), pos.x, pos.y + 1);
      ctx.restore();

      // Floating glowing fruit above target stone
      if (isTarget) {
        const bob = Math.sin(this.elapsedSec * 5) * 7;
        ctx.save();
        ctx.font = '34px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🍓', pos.x, pos.y - pos.r - 36 + bob);
        ctx.restore();
      }
    }

    // Draw Raptor at jump coordinate or current boulder
    if (curPos) {
      const rx = this.hopJump && this.hopJump.active ? this.hopJump.x : curPos.x;
      const ry = this.hopJump && this.hopJump.active ? this.hopJump.y : curPos.y - curPos.r + 4;
      const facingLeft = targetPos ? targetPos.x < rx - 4 : false;
      drawRaptor(ctx, rx, ry, {
        scale: 0.95,
        squashX: this.raptorSquashX,
        squashY: this.raptorSquashY,
        lookAtX: targetPos?.x,
        lookAtY: targetPos ? targetPos.y - 40 : undefined,
        mood: this.raptorMood,
        facingLeft,
      });
    }
  }

  private drawSeesawScene(ctx: CanvasRenderingContext2D): void {
    if (!this.problem) return;
    const pivot = this.getSeesawPivot();
    const scaffold = this.getCurrentScaffoldLevel();

    // Fulcrum triangle rock
    ctx.save();
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pivot.x - 36, pivot.y + 42);
    ctx.lineTo(pivot.x, pivot.y - 4);
    ctx.lineTo(pivot.x + 36, pivot.y + 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rotating plank
    ctx.translate(pivot.x, pivot.y);
    ctx.rotate(this.seesaw.angle);

    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-pivot.halfLen, -10, pivot.halfLen * 2, 20, 10);
    ctx.fill();
    ctx.stroke();

    // Left tray: Triceratops + Target Mass Boulder
    drawTriceratops(ctx, -pivot.halfLen * 0.76, -10, this.seesaw.isBalanced());
    drawWeightBoulder(ctx, -pivot.halfLen * 0.36, -38, this.problem.targetValue, scaffold >= 1);

    // Right tray drop target glow
    const trayCenterX = pivot.halfLen * 0.66;
    ctx.fillStyle = this.draggingWeightValue !== null ? 'rgba(255, 224, 102, 0.55)' : 'rgba(255, 255, 255, 0.28)';
    ctx.strokeStyle = '#ffffff';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(trayCenterX - 78, -96, 156, 84, 16);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw stacked weights on right side
    this.rightWeights.forEach((wItem, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const wx = trayCenterX - 52 + col * 36;
      const wy = -28 - row * 34;
      drawWeightBoulder(ctx, wx, wy, wItem.value, scaffold >= 1);
    });

    // Live sum badge floating cleanly above right tray
    const rightSum = sumWeights(this.rightWeights);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = rightSum === this.problem.targetValue ? '#2ec46b' : '#162436';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(trayCenterX - 30, -134, 60, 32, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#162436';
    ctx.font = '800 22px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(rightSum), trayCenterX, -117);

    ctx.restore();

    // Golden Snap-to-Ten celebration badge
    if (this.snapBannerTimer > 0) {
      ctx.save();
      ctx.fillStyle = '#ffb703';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(pivot.x - 110, pivot.y - 170, 220, 44, 20);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#162436';
      ctx.font = '800 24px "Baloo 2", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✨ 10 → GOLDEN 10! ✨', pivot.x, pivot.y - 148);
      ctx.restore();
    }
  }

  private drawSandboxScene(ctx: CanvasRenderingContext2D): void {
    for (const b of this.sandbox.bodies) {
      if (b.kind === 'raptor') {
        drawRaptor(ctx, b.x, b.y + b.radius, { scale: 0.72, mood: 'happy' });
      } else if (b.kind === 'boulder10') {
        drawWeightBoulder(ctx, b.x, b.y, 10, false);
      } else {
        ctx.save();
        ctx.fillStyle = b.color;
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, b.radius * 0.85, b.radius, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2ec46b';
        ctx.beginPath();
        ctx.arc(b.x - 5, b.y - 4, 4, 0, Math.PI * 2);
        ctx.arc(b.x + 6, b.y + 5, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // ==================== ZERO-WORD TODDLER UI LAYER ====================

  private renderUI(): void {
    // Avoid tearing down interactive buttons mid-drag; flush immediately when gesture ends
    if (this.draggingWeightValue !== null) {
      this.pendingRenderUI = true;
      return;
    }
    this.pendingRenderUI = false;
    this.uiLayer.innerHTML = '';

    // 1. Top Navigation Bar (strictly top-anchored, away from bottom 64px palm dead zone)
    const topBar = document.createElement('div');
    topBar.className = 'top-bar';

    const leftGroup = document.createElement('div');
    leftGroup.className = 'top-group';

    if (this.world !== 'island-map') {
      const homeBtn = document.createElement('button');
      homeBtn.className = 'candy-btn nav-home';
      homeBtn.dataset.testid = 'nav-home';
      homeBtn.dataset.role = 'nav';
      homeBtn.setAttribute('aria-label', 'Island Map');
      homeBtn.textContent = '🏝️';
      homeBtn.addEventListener('click', () => this.openWorld('island-map'));
      leftGroup.appendChild(homeBtn);
    }

    const parentBtn = document.createElement('button');
    parentBtn.className = 'candy-btn nav-parent';
    parentBtn.dataset.testid = 'nav-parent-gate';
    parentBtn.dataset.role = 'nav';
    parentBtn.setAttribute('aria-label', 'Parent Controls (Hold 2 seconds)');
    const fill = document.createElement('span');
    fill.className = 'parent-hold-fill';
    parentBtn.appendChild(fill);
    parentBtn.appendChild(document.createTextNode('⚙️'));
    this.wireParentHold(parentBtn, fill);
    leftGroup.appendChild(parentBtn);

    const rightGroup = document.createElement('div');
    rightGroup.className = 'top-group';

    if (this.world === 'hop-line' || this.world === 'volcano-seesaw') {
      const voiceBtn = document.createElement('button');
      voiceBtn.className = 'candy-btn nav-voice';
      voiceBtn.dataset.testid = 'nav-voice';
      voiceBtn.dataset.role = 'nav';
      voiceBtn.setAttribute('aria-label', 'Repeat Dino Hint');
      voiceBtn.textContent = '🔊';
      voiceBtn.addEventListener('click', () => {
        if (this.problem) this.voice.speak(this.problem.makeTenHint, true);
      });
      rightGroup.appendChild(voiceBtn);
    }

    const starPill = document.createElement('div');
    starPill.className = 'star-pill';
    starPill.dataset.testid = 'star-counter';
    starPill.textContent = `⭐ ${this.profile.stars}`;
    rightGroup.appendChild(starPill);

    topBar.appendChild(leftGroup);
    topBar.appendChild(rightGroup);
    this.uiLayer.appendChild(topBar);

    // 2. Active World UI
    if (this.world === 'island-map') {
      this.renderIslandMapUI();
    } else if (this.world === 'hop-line' && this.problem) {
      this.renderHopLineUI(this.problem);
    } else if (this.world === 'volcano-seesaw' && this.problem) {
      this.renderSeesawUI(this.problem);
    } else if (this.world === 'sandbox') {
      this.renderSandboxUI();
    }

    // 3. Parent Gate Modal
    if (this.parentGateOpen) {
      this.renderParentModal();
    }

    if (this.selfTestBannerEl) {
      this.uiLayer.appendChild(this.selfTestBannerEl);
    }
  }

  private renderIslandMapUI(): void {
    const overlay = document.createElement('div');
    overlay.className = 'island-overlay';

    const grid = document.createElement('div');
    grid.className = 'world-grid';

    const cards: Array<{ id: WorldId; cls: string; emoji: string; badge: string }> = [
      { id: 'hop-line', cls: 'hop', emoji: '🦖', badge: '8 + 5' },
      { id: 'volcano-seesaw', cls: 'seesaw', emoji: '🌋', badge: '10 = 10' },
      { id: 'sandbox', cls: 'sandbox', emoji: '🥚', badge: '🌍 🌙' },
    ];

    for (const c of cards) {
      const btn = document.createElement('button');
      btn.className = `world-card ${c.cls}`;
      btn.dataset.testid = `world-${c.id}`;
      btn.dataset.role = 'world-card';
      btn.innerHTML = `<span class="world-emoji">${c.emoji}</span><span class="world-badge">${c.badge}</span>`;
      btn.addEventListener('click', () => {
        this.sfx.playHop(2);
        this.openWorld(c.id);
      });
      grid.appendChild(btn);
    }

    const shelf = document.createElement('div');
    shelf.className = 'trophy-shelf';
    shelf.dataset.testid = 'trophy-shelf';
    shelf.textContent = this.profile.trophies.join(' ');

    overlay.appendChild(grid);
    overlay.appendChild(shelf);
    this.uiLayer.appendChild(overlay);
  }

  private renderHopLineUI(p: MathProblem): void {
    const pill = document.createElement('div');
    pill.className = 'equation-pill';
    pill.dataset.testid = 'equation-pill';
    const sign = p.operation === 'sub' ? '−' : '+';
    pill.innerHTML = `<span>${p.startValue} ${sign} ${p.deltaValue} =</span><span class="highlight-target">${p.targetValue}</span>`;
    this.uiLayer.appendChild(pill);

    const dock = document.createElement('div');
    dock.className = 'action-dock';

    const scaffold = this.getCurrentScaffoldLevel();
    const diff = p.targetValue - this.hopCurrentValue;

    for (const jumpVal of p.jumpPads) {
      const btn = document.createElement('button');
      const cls =
        jumpVal >= 10
          ? 'pad-plus-ten'
          : jumpVal >= 5
            ? 'pad-plus-five'
            : jumpVal > 0
              ? 'pad-plus-small'
              : 'pad-minus';
      btn.className = `pad-btn ${cls}`;
      btn.dataset.testid = `hop-pad-${jumpVal}`;
      btn.dataset.role = 'action';
      btn.textContent = jumpVal > 0 ? `+${jumpVal}` : `${jumpVal}`;

      // Highlight the best single jump when scaffoldLevel === 2
      if (scaffold >= 2 && diff !== 0) {
        const bestPad = [...p.jumpPads].sort(
          (a, b) => Math.abs(diff - a) - Math.abs(diff - b)
        )[0];
        if (bestPad === jumpVal) {
          btn.classList.add('guided-pulse');
        }
      }

      btn.addEventListener('click', () => this.performHopDelta(jumpVal));
      dock.appendChild(btn);
    }

    this.uiLayer.appendChild(dock);
  }

  private renderSeesawUI(p: MathProblem): void {
    const pill = document.createElement('div');
    pill.className = 'equation-pill';
    pill.dataset.testid = 'equation-pill';
    const currentRight = sumWeights(this.rightWeights);
    pill.innerHTML = `<span class="highlight-target">${p.targetValue}</span><span>=</span><span>${currentRight}</span>`;
    this.uiLayer.appendChild(pill);

    const dock = document.createElement('div');
    dock.className = 'action-dock';

    const scaffold = this.getCurrentScaffoldLevel();
    const remaining = p.targetValue - currentRight;

    for (const val of p.weightOptions) {
      const btn = document.createElement('button');
      const cls = val === 10 ? 'pad-plus-ten' : val === 5 ? 'pad-plus-five' : 'pad-plus-small';
      btn.className = `pad-btn ${cls}`;
      btn.dataset.testid = `weight-btn-${val}`;
      btn.dataset.role = 'action';
      btn.textContent = `+${val}`;

      if (scaffold >= 2 && remaining > 0) {
        const bestWeight =
          remaining >= 10 ? 10 : remaining >= 5 ? 5 : 1;
        if (bestWeight === val) {
          btn.classList.add('guided-pulse');
        }
      }

      this.wireDualInputWeight(btn, val);
      dock.appendChild(btn);
    }

    // Undo / remove last weight button
    const undoBtn = document.createElement('button');
    undoBtn.className = 'pad-btn pad-minus';
    undoBtn.dataset.testid = 'weight-undo';
    undoBtn.dataset.role = 'action';
    undoBtn.setAttribute('aria-label', 'Remove one weight');
    undoBtn.textContent = '↩️';
    undoBtn.addEventListener('click', () => this.removeLastWeight());
    dock.appendChild(undoBtn);

    this.uiLayer.appendChild(dock);
  }

  /**
   * Dual-input toddler interaction:
   * Supports BOTH quick single-tap to place AND magnetic drag-and-drop onto the seesaw tray.
   * Uses window-level move/up tracking so dragging outside the button or across re-renders never drops.
   */
  private wireDualInputWeight(btn: HTMLButtonElement, value: number): void {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      let dragged = false;
      this.draggingWeightValue = value;

      const onMove = (ev: PointerEvent) => {
        if (this.draggingWeightValue !== value) return;
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 14) {
          dragged = true;
          if (!this.dragGhostEl) {
            this.dragGhostEl = document.createElement('div');
            this.dragGhostEl.className = 'drag-ghost';
            this.dragGhostEl.textContent = `+${value}`;
            document.body.appendChild(this.dragGhostEl);
          }
          this.dragGhostEl.style.left = `${ev.clientX}px`;
          this.dragGhostEl.style.top = `${ev.clientY}px`;
        }
      };

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
      };

      const onEnd = (ev: PointerEvent) => {
        cleanup();
        if (this.draggingWeightValue !== value) return;
        this.draggingWeightValue = null;
        if (this.dragGhostEl) {
          this.dragGhostEl.remove();
          this.dragGhostEl = null;
        }

        const shouldFlushUI = this.pendingRenderUI;
        this.pendingRenderUI = false;

        if (!dragged) {
          // Quick tap-to-place
          this.addSeesawWeight(value);
          return;
        }

        // Magnetic drop onto right half of screen / seesaw tray
        const tray = this.getSeesawRightTrayRect();
        const nearTray =
          ev.clientX >= tray.x - 90 &&
          ev.clientX <= tray.x + tray.width + 90 &&
          ev.clientY >= tray.y - 90 &&
          ev.clientY <= tray.y + tray.height + 90;
        if (nearTray || ev.clientY < window.innerHeight - 110) {
          this.addSeesawWeight(value);
        } else if (shouldFlushUI) {
          this.renderUI();
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onEnd);
      window.addEventListener('pointercancel', onEnd);
    });
  }

  private renderSandboxUI(): void {
    const dock = document.createElement('div');
    dock.className = 'action-dock';

    const tools: Array<{ kind: SandboxBodyKind; label: string; cls: string }> = [
      { kind: 'egg', label: '🥚', cls: 'pad-plus-small' },
      { kind: 'boulder10', label: '10', cls: 'pad-plus-ten' },
      { kind: 'raptor', label: '🦖', cls: 'pad-plus-five' },
    ];

    for (const t of tools) {
      const btn = document.createElement('button');
      btn.className = `pad-btn ${t.cls}`;
      btn.dataset.testid = `sandbox-tool-${t.kind}`;
      btn.dataset.role = 'action';
      if (this.sandboxSelectedKind === t.kind) {
        btn.style.outline = '5px solid #162436';
      }
      btn.textContent = t.label;
      btn.addEventListener('click', () => {
        this.sandboxSelectedKind = t.kind;
        this.sandbox.spawn(t.kind, window.innerWidth * (0.3 + Math.random() * 0.4), 120);
        this.sfx.playHop(1);
        this.renderUI();
      });
      dock.appendChild(btn);
    }

    const gravBtn = document.createElement('button');
    gravBtn.className = 'pad-btn pad-utility';
    gravBtn.dataset.testid = 'sandbox-gravity';
    gravBtn.dataset.role = 'action';
    gravBtn.textContent = this.sandbox.gravityMode === 'earth' ? '🌍' : '🌙';
    gravBtn.addEventListener('click', () => {
      const mode = this.sandbox.toggleGravity();
      this.sfx.playSnapTen();
      this.voice.speak(mode === 'moon' ? 'Moon gravity! Floaty dinos!' : 'Earth gravity!');
      this.renderUI();
    });
    dock.appendChild(gravBtn);

    const clearBtn = document.createElement('button');
    clearBtn.className = 'pad-btn pad-minus';
    clearBtn.dataset.testid = 'sandbox-clear';
    clearBtn.dataset.role = 'action';
    clearBtn.textContent = '🧹';
    clearBtn.addEventListener('click', () => {
      this.sandbox.clear();
      this.sfx.playGentleNudge();
    });
    dock.appendChild(clearBtn);

    this.uiLayer.appendChild(dock);
  }

  // ==================== PARENT GATE & SELF-TEST ====================

  private wireParentHold(btn: HTMLButtonElement, fillEl: HTMLSpanElement): void {
    const HOLD_MS = 1800;

    const cancelHold = () => {
      if (this.holdRaf) cancelAnimationFrame(this.holdRaf);
      this.holdRaf = 0;
      fillEl.style.transform = 'scaleY(0)';
    };

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.holdStartMs = performance.now();
      const step = () => {
        const pct = Math.min(1, (performance.now() - this.holdStartMs) / HOLD_MS);
        fillEl.style.transform = `scaleY(${pct})`;
        if (pct >= 1) {
          cancelHold();
          this.parentGateOpen = true;
          this.renderUI();
          return;
        }
        this.holdRaf = requestAnimationFrame(step);
      };
      this.holdRaf = requestAnimationFrame(step);
    });

    btn.addEventListener('pointerup', cancelHold);
    btn.addEventListener('pointerleave', cancelHold);
    btn.addEventListener('pointercancel', cancelHold);
  }

  private renderParentModal(): void {
    const backdrop = document.createElement('div');
    backdrop.className = 'parent-modal-backdrop';
    backdrop.dataset.testid = 'parent-modal';

    const modal = document.createElement('div');
    modal.className = 'parent-modal';

    const activeSpec = getMonthSpec(this.profile.settings.activeMonth);

    modal.innerHTML = `
      <h2>🦕 Parent Controls & 6-Month Progression</h2>
      <p style="margin:0 0 8px;color:#475569;font-size:14px;">
        <strong>Active:</strong> ${activeSpec.title}<br/>
        <strong>Math:</strong> ${activeSpec.mathFocus}<br/>
        <strong>Physics:</strong> ${activeSpec.physicsFocus}
      </p>
    `;

    const monthGrid = document.createElement('div');
    monthGrid.className = 'month-pills';
    ([1, 2, 3, 4, 5, 6] as MonthId[]).forEach((m) => {
      const b = document.createElement('button');
      b.className = `month-pill-btn ${this.profile.settings.activeMonth === m ? 'active' : ''}`;
      b.dataset.testid = `select-month-${m}`;
      b.textContent = `Month ${m}`;
      b.addEventListener('click', () => {
        this.profile.settings.activeMonth = m;
        saveProfile(this.profile);
        if (this.world === 'hop-line' || this.world === 'volcano-seesaw') {
          this.startNewRound(this.world);
        } else {
          this.renderUI();
        }
      });
      monthGrid.appendChild(b);
    });
    modal.appendChild(monthGrid);

    const addToggle = (label: string, testId: string, checked: boolean, onToggle: (v: boolean) => void) => {
      const row = document.createElement('div');
      row.className = 'parent-row';
      row.innerHTML = `<span>${label}</span>`;
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = checked;
      input.dataset.testid = testId;
      input.style.width = '24px';
      input.style.height = '24px';
      input.addEventListener('change', () => onToggle(input.checked));
      row.appendChild(input);
      modal.appendChild(row);
    };

    addToggle('Baby Dino Voice Guide', 'toggle-voice', this.profile.settings.voiceEnabled, (v) => {
      this.profile.settings.voiceEnabled = v;
      this.voice.enabled = v;
      saveProfile(this.profile);
    });

    addToggle('Pentatonic Sound FX', 'toggle-sfx', this.profile.settings.sfxEnabled, (v) => {
      this.profile.settings.sfxEnabled = v;
      this.sfx.enabled = v;
      saveProfile(this.profile);
    });

    addToggle('Always Show Visual Scaffolds (Arcs & Ten-Dots)', 'toggle-scaffold', this.profile.settings.alwaysScaffold, (v) => {
      this.profile.settings.alwaysScaffold = v;
      saveProfile(this.profile);
      this.renderUI();
    });

    const actions = document.createElement('div');
    actions.className = 'parent-actions';

    const selfTestBtn = document.createElement('button');
    selfTestBtn.className = 'parent-action-btn';
    selfTestBtn.dataset.testid = 'btn-run-selftest';
    selfTestBtn.textContent = '▶ Run Live Visual Self-Test';
    selfTestBtn.addEventListener('click', () => {
      this.parentGateOpen = false;
      this.renderUI();
      void this.runVisualSelfTest();
    });

    const resetBtn = document.createElement('button');
    resetBtn.className = 'parent-action-btn danger';
    resetBtn.dataset.testid = 'btn-reset-profile';
    resetBtn.textContent = 'Reset Progress';
    resetBtn.addEventListener('click', () => {
      this.profile = clearProfile();
      this.renderUI();
    });

    const closeBtn = document.createElement('button');
    closeBtn.className = 'parent-action-btn secondary';
    closeBtn.dataset.testid = 'btn-close-parent';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', () => {
      this.parentGateOpen = false;
      this.renderUI();
    });

    actions.appendChild(selfTestBtn);
    actions.appendChild(resetBtn);
    actions.appendChild(closeBtn);
    modal.appendChild(actions);

    backdrop.appendChild(modal);
    this.uiLayer.appendChild(backdrop);
  }

  /**
   * Built-in visual self-test runner (?autotest=1 or Parent Gate) that visibly exercises
   * Hop-Line Canyon, Volcano Seesaw (including Snap-to-Ten), and Sandbox gravity live on screen.
   */
  async runVisualSelfTest(): Promise<SelfTestStepResult[]> {
    const results: SelfTestStepResult[] = [];
    const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

    const updateBanner = () => {
      if (!this.selfTestBannerEl) {
        this.selfTestBannerEl = document.createElement('div');
        this.selfTestBannerEl.className = 'selftest-banner';
        this.selfTestBannerEl.dataset.testid = 'selftest-banner';
      }
      this.selfTestBannerEl.innerHTML =
        `<strong>🧪 Live Self-Test Loop</strong><br/>` +
        results.map((r) => `${r.passed ? '✅' : '❌'} ${r.name}: ${r.detail}`).join('<br/>');
      if (!this.selfTestBannerEl.isConnected) {
        this.uiLayer.appendChild(this.selfTestBannerEl);
      }
    };

    // 1. Test Hop-Line Canyon
    this.rng = createPRNG(101);
    this.profile.settings.activeMonth = 1;
    this.openWorld('hop-line');
    await wait(250);
    const hopProb = this.problem!;
    const diff = hopProb.targetValue - this.hopCurrentValue;
    this.performHopDelta(diff);
    await wait(700);
    results.push({
      name: 'Hop-Line Parabolic Solve',
      passed: this.hopCurrentValue === hopProb.targetValue,
      detail: `Landed on ${this.hopCurrentValue}/${hopProb.targetValue}`,
    });
    updateBanner();

    // 2. Test Volcano Seesaw + Snap-to-Ten fusion
    this.rng = createPRNG(202);
    this.openWorld('volcano-seesaw');
    await wait(250);
    const seesawProb = this.problem!;
    const beforeSnaps = this.snapToTenCount;
    for (let i = 0; i < 10; i++) {
      this.addSeesawWeight(1);
    }
    const rem = seesawProb.targetValue - sumWeights(this.rightWeights);
    for (let i = 0; i < rem; i++) {
      this.addSeesawWeight(1);
    }
    await wait(900);
    results.push({
      name: 'Snap-to-Ten Fusion',
      passed: this.snapToTenCount > beforeSnaps,
      detail: `Fused 10 pebbles → Golden 10`,
    });
    results.push({
      name: 'Volcano Seesaw Balance',
      passed: sumWeights(this.rightWeights) === seesawProb.targetValue,
      detail: `${sumWeights(this.rightWeights)} = ${seesawProb.targetValue}`,
    });
    updateBanner();

    // 3. Test Sandbox Gravity Toggle
    this.openWorld('sandbox');
    await wait(200);
    const mode = this.sandbox.toggleGravity();
    results.push({
      name: 'Sandbox Moon Gravity',
      passed: mode === 'moon' && this.sandbox.bodies.length > 0,
      detail: `Mode=${mode}, bodies=${this.sandbox.bodies.length}`,
    });
    updateBanner();

    return results;
  }

  // ==================== TEST TELEMETRY BRIDGE ====================

  private collectHitboxes(): InteractiveHitbox[] {
    const elements = this.uiLayer.querySelectorAll<HTMLElement>('[data-testid][data-role]');
    const list: InteractiveHitbox[] = [];
    elements.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      list.push({
        id: el.dataset.testid ?? 'unknown',
        role: (el.dataset.role as InteractiveHitbox['role']) ?? 'action',
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      });
    });
    return list;
  }

  private getTelemetry(): TestTelemetry {
    return {
      world: this.world,
      phase: this.fsm.getPhase(),
      month: this.profile.settings.activeMonth,
      scaffoldLevel: this.getCurrentScaffoldLevel(),
      stars: this.profile.stars,
      trophiesCount: this.profile.trophies.length,
      problem: this.problem,
      hopCurrentValue: this.hopCurrentValue,
      seesawLeftMass: this.seesaw.leftMass,
      seesawRightMass: this.seesaw.rightMass,
      seesawAngleRad: this.seesaw.angle,
      seesawBalanced: this.seesaw.isBalanced(),
      snapToTenCount: this.snapToTenCount,
      sandboxObjectCount: this.sandbox.bodies.length,
      sandboxGravityMode: this.sandbox.gravityMode,
      parentGateOpen: this.parentGateOpen,
      speechQueueCount: this.voice.getSpokenCount(),
      hitboxes: this.collectHitboxes(),
    };
  }

  private exposeTestAPI(): void {
    const api: DinoTestAPI = {
      getTelemetry: () => this.getTelemetry(),
      setSeed: (seed: number) => {
        this.rng = createPRNG(seed);
      },
      setMonth: (month: MonthId) => {
        this.profile.settings.activeMonth = month;
        saveProfile(this.profile);
        if (this.world === 'hop-line' || this.world === 'volcano-seesaw') {
          this.startNewRound(this.world);
        } else {
          this.renderUI();
        }
      },
      openWorld: (w: WorldId) => this.openWorld(w),
      triggerParentGateOpen: () => {
        this.parentGateOpen = true;
        this.renderUI();
      },
      runVisualSelfTest: () => this.runVisualSelfTest(),
      resetProfile: () => {
        this.profile = clearProfile();
        this.renderUI();
      },
    };
    window.__DINO_TEST_API__ = api;
  }

  destroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}
