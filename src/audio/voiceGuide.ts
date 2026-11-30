export interface SpeechPhrase {
  text: string;
  pauseAfterMs: number;
}

/**
 * Splits a sentence into natural human-like spoken phrases with realistic breathing pauses
 * on commas (180ms), sentence stops (320ms), and dramatic ellipses (380ms).
 */
export function splitSpeechIntoPhrases(text: string): SpeechPhrase[] {
  const tokens = text.split(/(\.\.\.|[.!?]+|,)/);
  const phrases: SpeechPhrase[] = [];
  let buffer = '';

  for (const token of tokens) {
    if (!token) continue;
    if (/^(\.\.\.|[.!?]+|,)$/.test(token)) {
      let pauseAfterMs = 320;
      if (token === ',') {
        pauseAfterMs = 180;
        buffer += ',';
      } else if (token === '...') {
        pauseAfterMs = 380;
      } else {
        pauseAfterMs = 320;
        buffer += token;
      }
      const cleaned = buffer.trim();
      if (cleaned) {
        phrases.push({ text: cleaned, pauseAfterMs });
      }
      buffer = '';
    } else {
      buffer += token;
    }
  }

  const tail = buffer.trim();
  if (tail) {
    phrases.push({ text: tail, pauseAfterMs: 0 });
  }
  return phrases;
}

function scoreVoiceNaturalness(voice: SpeechSynthesisVoice): number {
  const name = voice.name.toLowerCase();
  const lang = voice.lang.toLowerCase();
  let score = 0;

  if (lang.startsWith('en-us')) score += 40;
  else if (lang.startsWith('en')) score += 25;
  else return -100;

  // Prefer warm, modern neural/enhanced human voices on Chrome, Android, macOS, Safari, Edge
  if (name.includes('natural')) score += 55;
  if (name.includes('neural')) score += 50;
  if (name.includes('google us english')) score += 48;
  if (name.includes('enhanced') || name.includes('premium')) score += 42;
  if (/(samantha|ava|allison|aria|jenny|karen|moira|tessa|serena|siri)/.test(name)) score += 38;
  if (name.includes('google')) score += 22;

  // Penalize robotic / legacy synthesizers
  if (/(espeak|compact|albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|organ|ralph|trinoids|whisper|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)/.test(name)) {
    score -= 90;
  }

  if (voice.default) score += 5;
  return score;
}

/**
 * Natural, warm, interrupt-safe VoiceGuide with human-like phrasing pauses and instant global mute.
 */
export class VoiceGuide {
  enabled = true;
  muted = false;
  private startTimer: number | null = null;
  private pauseTimer: number | null = null;
  private generation = 0;
  private spokenCount = 0;
  private preferredVoice: SpeechSynthesisVoice | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.refreshPreferredVoice();
      try {
        window.speechSynthesis.addEventListener?.('voiceschanged', () => {
          this.refreshPreferredVoice();
        });
      } catch {
        // Ignore browsers without voiceschanged listener support
      }
    }
  }

  private refreshPreferredVoice(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) return;
      let best: SpeechSynthesisVoice | null = null;
      let bestScore = -999;
      for (const v of voices) {
        const s = scoreVoiceNaturalness(v);
        if (s > bestScore) {
          bestScore = s;
          best = v;
        }
      }
      this.preferredVoice = best;
    } catch {
      // ignore
    }
  }

  getSpokenCount(): number {
    return this.spokenCount;
  }

  setMuted(isMuted: boolean): void {
    this.muted = isMuted;
    if (isMuted) {
      this.stop();
    }
  }

  speak(text: string, immediate = false): void {
    if (!this.enabled || this.muted || typeof window === 'undefined') return;
    this.stop();

    const myGen = this.generation;
    const phrases = splitSpeechIntoPhrases(text);
    if (phrases.length === 0) return;

    const run = () => {
      if (myGen !== this.generation || this.muted || !this.enabled) return;
      this.spokenCount += 1;
      if (!('speechSynthesis' in window)) return;
      if (!this.preferredVoice) this.refreshPreferredVoice();
      this.speakPhraseAt(phrases, 0, myGen);
    };

    if (immediate) {
      run();
    } else {
      this.startTimer = window.setTimeout(run, 140);
    }
  }

  private speakPhraseAt(phrases: SpeechPhrase[], index: number, myGen: number): void {
    if (myGen !== this.generation || this.muted || !this.enabled) return;
    if (index >= phrases.length) return;

    const phrase = phrases[index];
    try {
      const utter = new SpeechSynthesisUtterance(phrase.text);
      if (this.preferredVoice) {
        utter.voice = this.preferredVoice;
      }
      // Natural warm storytelling cadence instead of robotic high pitch
      utter.rate = 0.94;
      utter.pitch = 1.07;
      utter.volume = 0.96;

      const scheduleNext = () => {
        if (myGen !== this.generation || this.muted || !this.enabled) return;
        if (index + 1 >= phrases.length) return;
        const delay = phrase.pauseAfterMs;
        if (delay <= 0) {
          this.speakPhraseAt(phrases, index + 1, myGen);
        } else {
          this.pauseTimer = window.setTimeout(() => {
            this.speakPhraseAt(phrases, index + 1, myGen);
          }, delay);
        }
      };

      utter.onend = scheduleNext;
      utter.onerror = () => {
        // Stop cleanly if interrupted
      };
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore browser speech restrictions before user gesture
    }
  }

  stop(): void {
    this.generation += 1;
    if (typeof window === 'undefined') return;
    if (this.startTimer !== null) {
      window.clearTimeout(this.startTimer);
      this.startTimer = null;
    }
    if (this.pauseTimer !== null) {
      window.clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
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
