import assert from "node:assert/strict";
import test from "node:test";
import { advanceTargetAndMode, PalmHoldTracker } from "./gestures.js";

test("palm must remain open for one second and release rearms it", () => {
  const tracker = new PalmHoldTracker();
  for (let frame = 0; frame < 5; frame++) {
    const result = tracker.update(true, 0.1);
    assert.equal(result.triggered, false);
  }
  assert.equal(tracker.update(false, 0.1).progress, 0);

  for (let frame = 0; frame < 3; frame++) {
    assert.equal(tracker.update(true, 0.25).triggered, false);
  }
  const triggered = tracker.update(true, 0.25);
  assert.equal(triggered.triggered, true);
  assert.equal(triggered.progress, 1);
});

test("long hold triggers once; lowering or losing the hand resets and rearms", () => {
  const tracker = new PalmHoldTracker();
  assert.equal(tracker.update(true, 3).triggered, true);
  assert.equal(tracker.update(true, 2).triggered, false);
  assert.equal(tracker.update(true, 0.5).progress, 1);

  tracker.update(false, 0);
  assert.equal(tracker.update(true, 1).triggered, true);

  tracker.update(false, 0);
  tracker.update(true, 0.5);
  assert.equal(tracker.update(false, 0).triggered, false);
  assert.equal(tracker.update(true, 1).triggered, true);
});

test("target and mode advance on independent literal cycles", () => {
  let state = { target: "A", mode: "echo" };
  const first = advanceTargetAndMode(state.target, state.mode);
  assert.deepEqual(first, { target: "I", mode: "clarifier" });

  state = first;
  for (let step = 1; step < 5; step++) {
    state = advanceTargetAndMode(state.target, state.mode);
  }
  assert.deepEqual(state, { target: "A", mode: "robot" });

  for (let step = 5; step < 15; step++) {
    state = advanceTargetAndMode(state.target, state.mode);
  }
  assert.deepEqual(state, { target: "A", mode: "echo" });
});
