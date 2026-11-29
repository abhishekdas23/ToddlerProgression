export type WorldId = 'island-map' | 'hop-line' | 'volcano-seesaw' | 'sandbox';
export type PlayableWorldId = 'hop-line' | 'volcano-seesaw';
export type MonthId = 1 | 2 | 3 | 4 | 5 | 6;

export type RoundPhase =
  | 'IDLE_INTRO'
  | 'AWAITING_INPUT'
  | 'SIMULATING_ACTION'
  | 'EVALUATING'
  | 'MISMATCH_FEEDBACK'
  | 'CELEBRATE'
  | 'NEXT_ROUND';

export type OperationType = 'add' | 'sub' | 'missing-addend' | 'skip-count';

export interface MathProblem {
  id: string;
  world: PlayableWorldId;
  month: MonthId;
  operation: OperationType;
  startValue: number;
  deltaValue: number;
  targetValue: number;
  minLine: number;
  maxLine: number;
  jumpPads: number[];
  weightOptions: number[];
  /** Optional starting weight already placed on right side for missing-addend rounds */
  initialRightWeight: number;
  makeTenHint: string;
}

export interface SeesawWeight {
  id: string;
  value: number; // 1, 5, or 10
  isGoldenTen: boolean;
  spawnTime: number;
}

export interface SkillProgress {
  skillKey: string;
  recentOutcomes: boolean[]; // rolling last 5
  consecutiveMisses: number;
  scaffoldLevel: 0 | 1 | 2;
  totalSolved: number;
}

export interface ParentSettings {
  voiceEnabled: boolean;
  sfxEnabled: boolean;
  alwaysScaffold: boolean;
  activeMonth: MonthId;
}

export interface PlayerProfile {
  trophies: string[];
  stars: number;
  skills: Record<string, SkillProgress>;
  settings: ParentSettings;
}

export interface MonthSpec {
  month: MonthId;
  title: string;
  mathFocus: string;
  physicsFocus: string;
  minTarget: number;
  maxTarget: number;
  primaryOperations: OperationType[];
  jumpPads: number[];
  weightOptions: number[];
}

export interface InteractiveHitbox {
  id: string;
  role: 'nav' | 'action' | 'world-card' | 'drop-zone';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SelfTestStepResult {
  name: string;
  passed: boolean;
  detail: string;
}

export interface TestTelemetry {
  world: WorldId;
  phase: RoundPhase;
  month: MonthId;
  scaffoldLevel: 0 | 1 | 2;
  stars: number;
  trophiesCount: number;
  problem: MathProblem | null;
  hopCurrentValue: number;
  seesawLeftMass: number;
  seesawRightMass: number;
  seesawAngleRad: number;
  seesawBalanced: boolean;
  snapToTenCount: number;
  sandboxObjectCount: number;
  sandboxGravityMode: 'earth' | 'moon';
  parentGateOpen: boolean;
  speechQueueCount: number;
  hitboxes: InteractiveHitbox[];
}

export interface DinoTestAPI {
  getTelemetry: () => TestTelemetry;
  setSeed: (seed: number) => void;
  setMonth: (month: MonthId) => void;
  openWorld: (world: WorldId) => void;
  triggerParentGateOpen: () => void;
  runVisualSelfTest: () => Promise<SelfTestStepResult[]>;
  resetProfile: () => void;
}

declare global {
  interface Window {
    __DINO_TEST_API__?: DinoTestAPI;
  }
}
