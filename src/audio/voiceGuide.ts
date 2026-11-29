/**
 * Interrupt-safe Baby Dino voice guide with rapid-tap debounce.
 */
export class VoiceGuide {
  enabled = true;
  private timer: number | null = null;
  private spokenCount = 0;

  getSpokenCount(): number {
    return this.spokenCount;
  }

  speak(text: string, immediate = false): void {
    if (!this.enabled || typeof window === 'undefined') return;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }

    const execute = () => {
      this.spokenCount += 1;
      if (!('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 1.04;
        utter.pitch = 1.38; // Warm, playful baby dino timbre
        utter.volume = 0.95;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore browser speech restrictions before gesture
      }
    };

    if (immediate) {
      execute();
    } else {
      this.timer = window.setTimeout(execute, 180);
    }
  }

  stop(): void {
    if (typeof window === 'undefined') return;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }
}
