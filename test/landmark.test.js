import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzeHand,
  analyzeLipGeometry,
  browRatio,
  BrowBaselineTracker,
  classifyVowel,
} from "../src/landmark.js";

function makeFace(width, height, rH, rW, brow = 0.1) {
  const landmarks = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }));
  const eyeDistancePx = width * 0.2;
  const eyeY = 0.4;
  landmarks[33] = { x: 0.4, y: eyeY };
  landmarks[263] = { x: 0.6, y: eyeY };

  const mouthWidth = (rW * eyeDistancePx) / width;
  landmarks[61] = { x: 0.5 - mouthWidth / 2, y: 0.6 };
  landmarks[291] = { x: 0.5 + mouthWidth / 2, y: 0.6 };
  const mouthHeight = (rH * eyeDistancePx) / height;
  landmarks[13] = { x: 0.5, y: 0.5 - mouthHeight / 2 };
  landmarks[14] = { x: 0.5, y: 0.5 + mouthHeight / 2 };

  const browHeight = (brow * eyeDistancePx) / height;
  landmarks[105] = { x: 0.45, y: 0.3 };
  landmarks[159] = { x: 0.45, y: 0.3 + browHeight };
  return landmarks;
}

test("classifies vowels using the PRD ratio thresholds", () => {
  assert.equal(classifyVowel(0.36, 0.6), "A");
  assert.equal(classifyVowel(0.36, 0.5), "O");
  assert.equal(classifyVowel(0.2, 0.7), "I");
  assert.equal(classifyVowel(0.25, 0.7), "E");
  assert.equal(classifyVowel(0.25, 0.4), "U");
  assert.equal(classifyVowel(0.1, 0.4), null);
});

test("analyzes lip geometry in pixels without aspect-ratio distortion", () => {
  const landscape = analyzeLipGeometry(
    makeFace(640, 480, 0.25, 0.45),
    640,
    480,
  );
  const wide = analyzeLipGeometry(
    makeFace(1280, 720, 0.25, 0.45),
    1280,
    720,
  );

  assert.ok(Math.abs(landscape.rH - 0.25) < 1e-12);
  assert.ok(Math.abs(landscape.rW - 0.45) < 1e-12);
  assert.ok(Math.abs(wide.rH - 0.25) < 1e-12);
  assert.ok(Math.abs(wide.rW - 0.45) < 1e-12);
  assert.equal(landscape.detectedVowel, "U");
});

test("calculates brow ratio in pixels", () => {
  assert.ok(
    Math.abs(
      browRatio(makeFace(1280, 720, 0.25, 0.45, 0.12), 1280, 720) - 0.12,
    ) < 1e-12,
  );
});

test("analyzes hand pinch, intensity, and open palm", () => {
  const pinching = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  pinching[4] = { x: 0.3, y: 0.5 };
  pinching[8] = { x: 0.32, y: 0.5 };
  const pinchResult = analyzeHand(pinching, 640, 480);
  assert.equal(pinchResult.isPinching, true);
  assert.ok(Math.abs(pinchResult.intensity - 0.5) < 1e-12);
  assert.equal(pinchResult.isOpenPalm, false);

  const openPalm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  openPalm[4] = { x: 0.1, y: 0.5 };
  for (const [tip, pip] of [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ]) {
    openPalm[tip] = { x: 0.5, y: 0.3 };
    openPalm[pip] = { x: 0.5, y: 0.5 };
  }
  const palmResult = analyzeHand(openPalm, 640, 480);
  assert.equal(palmResult.isPinching, false);
  assert.ok(Math.abs(palmResult.intensity - 5 / 6) < 1e-12);
  assert.equal(palmResult.isOpenPalm, true);
});

test("calibrates brow baseline from 45 neutral frames and detects raising", () => {
  const tracker = new BrowBaselineTracker();
  for (let frame = 0; frame < 44; frame++) {
    assert.equal(tracker.update(0.1).isCalibrated, false);
  }

  const calibrated = tracker.update(0.1);
  assert.equal(calibrated.isCalibrated, true);
  assert.ok(Math.abs(calibrated.baseline - 0.1) < 1e-12);
  assert.equal(calibrated.isRaised, false);
  assert.equal(tracker.update(0.12).isRaised, false);
  assert.equal(tracker.update(0.121).isRaised, true);
});

test("ignores invalid brow samples and resets calibration", () => {
  const tracker = new BrowBaselineTracker();
  tracker.update(Number.NaN);
  assert.equal(tracker.ratios.length, 0);

  for (let frame = 0; frame < 45; frame++) tracker.update(0.1);
  tracker.reset();
  assert.equal(tracker.baseline, null);
  assert.equal(tracker.ratios.length, 0);
});
