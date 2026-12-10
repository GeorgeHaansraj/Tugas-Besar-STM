import assert from "node:assert/strict";
import test from "node:test";
import { SpotlightTracker } from "./spotlight.js";

test("spotlight triggers only when brow raise and loud peak occur together", () => {
  const tracker = new SpotlightTracker();

  assert.equal(tracker.update(true, 0.05, 0).triggered, false);
  tracker.reset();
  assert.equal(tracker.update(false, 0.2, 0).triggered, false);
  assert.equal(tracker.update(false, 0.05, 20).triggered, false);

  tracker.reset();
  assert.equal(tracker.update(true, 0.2, 0).triggered, true);
  assert.equal(tracker.emphasis, 1);
});

test("spotlight pairs events within 250ms in either order, once per pair", () => {
  const browFirst = new SpotlightTracker();
  browFirst.update(true, 0, 0);
  assert.equal(browFirst.update(true, 0.2, 250).triggered, true);
  assert.equal(browFirst.update(true, 0.2, 300).triggered, false);

  const peakFirst = new SpotlightTracker();
  peakFirst.update(false, 0.2, 0);
  assert.equal(peakFirst.update(true, 0.2, 250).triggered, true);

  const outsideWindow = new SpotlightTracker();
  outsideWindow.update(true, 0, 0);
  assert.equal(outsideWindow.update(true, 0.2, 251).triggered, false);
});

test("spotlight emphasis fades linearly over 600ms", () => {
  const tracker = new SpotlightTracker();
  tracker.update(true, 0.2, 100);

  assert.equal(tracker.update(true, 0, 400).emphasis, 0.5);
  assert.equal(tracker.update(true, 0, 700).emphasis, 0);
});
