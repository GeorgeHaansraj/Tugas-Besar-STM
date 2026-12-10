export const SPOTLIGHT_PEAK = 0.15;
const EVENT_WINDOW_MS = 250;
const EMPHASIS_DECAY_MS = 600;

export class SpotlightTracker {
  previousBrowRaised = false;
  previousPeak = false;
  lastBrowAt = null;
  lastPeakAt = null;
  consumedBrowAt = null;
  consumedPeakAt = null;
  triggeredAt = null;
  emphasis = 0;

  update(isBrowRaised, level, now) {
    if (!Number.isFinite(now)) {
      throw new TypeError("Waktu spotlight harus berupa angka yang valid.");
    }

    const browRaised = Boolean(isBrowRaised);
    const peak = Number.isFinite(level) && level > SPOTLIGHT_PEAK;
    if (browRaised && !this.previousBrowRaised) this.lastBrowAt = now;
    if (peak && !this.previousPeak) this.lastPeakAt = now;

    const hasRecentPair =
      this.lastBrowAt !== null &&
      this.lastPeakAt !== null &&
      Math.abs(this.lastBrowAt - this.lastPeakAt) <= EVENT_WINDOW_MS;
    const hasUnconsumedEvent =
      this.lastBrowAt !== this.consumedBrowAt ||
      this.lastPeakAt !== this.consumedPeakAt;
    const triggered = hasRecentPair && hasUnconsumedEvent;

    if (triggered) {
      this.triggeredAt = now;
      this.emphasis = 1;
      this.consumedBrowAt = this.lastBrowAt;
      this.consumedPeakAt = this.lastPeakAt;
    } else if (this.triggeredAt !== null) {
      this.emphasis = Math.max(
        0,
        1 - (now - this.triggeredAt) / EMPHASIS_DECAY_MS,
      );
    }

    this.previousBrowRaised = browRaised;
    this.previousPeak = peak;
    return { emphasis: this.emphasis, triggered };
  }

  reset() {
    this.previousBrowRaised = false;
    this.previousPeak = false;
    this.lastBrowAt = null;
    this.lastPeakAt = null;
    this.consumedBrowAt = null;
    this.consumedPeakAt = null;
    this.triggeredAt = null;
    this.emphasis = 0;
  }
}
