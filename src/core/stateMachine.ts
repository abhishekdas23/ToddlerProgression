import type { RoundPhase } from './types';

const ALLOWED_TRANSITIONS: Record<RoundPhase, RoundPhase[]> = {
  IDLE_INTRO: ['AWAITING_INPUT'],
  AWAITING_INPUT: ['SIMULATING_ACTION', 'EVALUATING', 'IDLE_INTRO'],
  SIMULATING_ACTION: ['EVALUATING', 'AWAITING_INPUT'],
  EVALUATING: ['MISMATCH_FEEDBACK', 'CELEBRATE', 'AWAITING_INPUT'],
  MISMATCH_FEEDBACK: ['AWAITING_INPUT', 'SIMULATING_ACTION'],
  CELEBRATE: ['NEXT_ROUND', 'IDLE_INTRO'],
  NEXT_ROUND: ['IDLE_INTRO', 'AWAITING_INPUT'],
};

export type PhaseListener = (next: RoundPhase, prev: RoundPhase) => void;

export class RoundStateMachine {
  private phase: RoundPhase = 'IDLE_INTRO';
  private listeners: Set<PhaseListener> = new Set();

  getPhase(): RoundPhase {
    return this.phase;
  }

  canTransition(target: RoundPhase): boolean {
    return ALLOWED_TRANSITIONS[this.phase].includes(target);
  }

  transition(target: RoundPhase): boolean {
    if (target === this.phase) return true;
    if (!this.canTransition(target)) {
      return false;
    }
    const prev = this.phase;
    this.phase = target;
    for (const listener of this.listeners) {
      listener(target, prev);
    }
    return true;
  }

  forceReset(phase: RoundPhase = 'IDLE_INTRO'): void {
    const prev = this.phase;
    this.phase = phase;
    for (const listener of this.listeners) {
      listener(phase, prev);
    }
  }

  onChange(listener: PhaseListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
