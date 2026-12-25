export interface Speech {
  /** False on a browser that cannot speak. Hide the read-aloud button then. */
  readonly available: boolean;
  readonly speaking: boolean;
  /** Reads this out, instead of anything being read already. */
  speak(text: string): void;
  stop(): void;
  /** Called when speaking starts or stops. Returns the way to stop listening. */
  onChange(listener: (speaking: boolean) => void): () => void;
}

/** What the kit needs from `window.speechSynthesis`. */
export interface SpeechEngine {
  speak(utterance: SpeechSynthesisUtterance): void;
  cancel(): void;
}

export interface SpeechParts {
  engine: SpeechEngine | undefined;
  Utterance: (new (text: string) => SpeechSynthesisUtterance) | undefined;
}

function browserSpeech(): SpeechParts {
  return {
    engine: 'speechSynthesis' in window ? window.speechSynthesis : undefined,
    Utterance: 'SpeechSynthesisUtterance' in window ? window.SpeechSynthesisUtterance : undefined,
  };
}

export function createSpeech({ engine, Utterance }: SpeechParts = browserSpeech()): Speech {
  const listeners = new Set<(speaking: boolean) => void>();
  // Kept here because Chrome can lose an utterance nothing refers to, and then
  // never says that it has finished.
  let current: SpeechSynthesisUtterance | null = null;

  const set = (next: SpeechSynthesisUtterance | null) => {
    const changed = (current === null) !== (next === null);
    current = next;
    if (changed) for (const listener of [...listeners]) listener(next !== null);
  };

  const stop = () => {
    if (!current) return;
    set(null);
    try {
      engine?.cancel();
    } catch {
      // Nothing left to stop.
    }
  };

  return {
    available: Boolean(engine && Utterance),
    get speaking() {
      return current !== null;
    },
    speak(text) {
      if (!engine || !Utterance || !text.trim()) return;
      try {
        if (current) engine.cancel();
        const utterance = new Utterance(text);
        utterance.lang = document.documentElement.lang || 'en';
        // A little slower than normal, for someone still learning to read.
        utterance.rate = 0.9;
        // A cancelled reading reports its end late, when the next has begun.
        const finish = () => {
          if (current === utterance) set(null);
        };
        utterance.onend = finish;
        utterance.onerror = finish;
        set(utterance);
        engine.speak(utterance);
      } catch {
        set(null);
      }
    },
    stop,
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
