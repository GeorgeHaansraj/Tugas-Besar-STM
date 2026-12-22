const VOWELS = ["A", "I", "U", "E", "O"];
const PALM_HOLD_SECONDS = 1;

export class PalmHoldTracker {
  elapsedSeconds = 0;
  armed = true;

  update(isOpenPalm, dt) {
    if (!isOpenPalm) {
      this.reset();
      return { progress: 0, triggered: false };
    }

    if (!this.armed) {
      return { progress: 1, triggered: false };
    }

    this.elapsedSeconds += Math.max(0, dt);
    if (this.elapsedSeconds >= PALM_HOLD_SECONDS) {
      this.elapsedSeconds = PALM_HOLD_SECONDS;
      this.armed = false;
      return { progress: 1, triggered: true };
    }

    return {
      progress: this.elapsedSeconds / PALM_HOLD_SECONDS,
      triggered: false,
    };
  }

  reset() {
    this.elapsedSeconds = 0;
    this.armed = true;
  }
}

export function advanceTarget(target) {
  const targetIndex = VOWELS.indexOf(target);
  if (targetIndex < 0) {
    throw new RangeError("Target vokal tidak valid.");
  }

  return VOWELS[(targetIndex + 1) % VOWELS.length];
}
