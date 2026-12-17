import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzeHand,
  analyzeLipGeometry,
  BrowBaselineTracker,
} from "./landmark.js";

const W = 640;
const H = 480;

function fakeFace(rH, rW) {
  const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  const eye = 0.2 * W;
  lm[33] = { x: 0.4, y: 0.4, z: 0 };
  lm[263] = { x: 0.6, y: 0.4, z: 0 };
  lm[61] = { x: 0.5 - (rW * eye) / W / 2, y: 0.7, z: 0 };
  lm[291] = { x: 0.5 + (rW * eye) / W / 2, y: 0.7, z: 0 };
  lm[13] = { x: 0.5, y: 0.7 - (rH * eye) / H / 2, z: 0 };
  lm[14] = { x: 0.5, y: 0.7 + (rH * eye) / H / 2, z: 0 };
  return lm;
}

function fakeHand() {
  return Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
}

test("klasifikasi vokal sesuai tabel PRD", () => {
  const kasus = {
    A: [0.45, 0.65],
    I: [0.1, 0.75],
    U: [0.25, 0.4],
    E: [0.28, 0.7],
    O: [0.45, 0.45],
  };
  for (const [v, [rH, rW]] of Object.entries(kasus)) {
    assert.equal(
      analyzeLipGeometry(fakeFace(rH, rW), W, H).detectedVowel,
      v,
    );
  }
});

test("mulut tertutup tidak dianggap vokal", () => {
  assert.equal(
    analyzeLipGeometry(fakeFace(0.02, 0.5), W, H).detectedVowel,
    null,
  );
});

test("bentuk U dan O yang lebih kecil tetap terdeteksi", () => {
  assert.equal(
    analyzeLipGeometry(fakeFace(0.22, 0.40), W, H).detectedVowel,
    "U",
  );
  assert.equal(
    analyzeLipGeometry(fakeFace(0.31, 0.45), W, H).detectedVowel,
    "O",
  );
});

test("I yang cukup terbuka tidak tertukar menjadi A", () => {
  assert.equal(
    analyzeLipGeometry(fakeFace(0.18, 0.75), W, H).detectedVowel,
    "I",
  );
});

test("I dan E tidak tertukar menjadi A", () => {
  assert.equal(
    analyzeLipGeometry(fakeFace(0.18, 0.72), W, H).detectedVowel,
    "I",
  );
  assert.equal(
    analyzeLipGeometry(fakeFace(0.28, 0.70), W, H).detectedVowel,
    "E",
  );
});

test("jarak pinch memisahkan pinch dekat dan jauh", () => {
  const nearPinch = fakeHand();
  nearPinch[4] = { x: 0.5, y: 0.5, z: 0 };
  nearPinch[8] = { x: 0.5, y: 0.53, z: 0 };
  assert.equal(analyzeHand(nearPinch, W, H).isPinching, true);

  const farPinch = fakeHand();
  farPinch[4] = { x: 0.5, y: 0.5, z: 0 };
  farPinch[8] = { x: 0.5, y: 0.58, z: 0 };
  assert.equal(analyzeHand(farPinch, W, H).isPinching, false);
});

test("intensitas terklamp pada rentang 0 sampai 1", () => {
  const hand = fakeHand();
  hand[4] = { x: 0.1, y: 0.5, z: 0 };
  hand[8] = { x: 0.5, y: 0.2, z: 0 };
  assert.equal(analyzeHand(hand, W, H).intensity, 1);

  hand[8] = { x: 0.5, y: 0.8, z: 0 };
  assert.equal(analyzeHand(hand, W, H).intensity, 0);
});

test("telapak terbuka dikenali, tetapi kepalan dan pinch tidak", () => {
  const openPalm = fakeHand();
  openPalm[4] = { x: 0.1, y: 0.5, z: 0 };
  for (const [tip, pip] of [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ]) {
    openPalm[tip].y = 0.3;
    openPalm[pip].y = 0.5;
  }
  assert.equal(analyzeHand(openPalm, W, H).isOpenPalm, true);

  const fist = fakeHand();
  fist[4] = { x: 0.1, y: 0.5, z: 0 };
  for (const [tip, pip] of [
    [8, 6],
    [12, 10],
    [16, 14],
    [20, 18],
  ]) {
    fist[tip].y = 0.7;
    fist[pip].y = 0.5;
  }
  assert.equal(analyzeHand(fist, W, H).isOpenPalm, false);

  const pinchingOpenFingers = openPalm.map((point) => ({ ...point }));
  pinchingOpenFingers[4] = { x: 0.5, y: 0.3, z: 0 };
  pinchingOpenFingers[8] = { x: 0.5, y: 0.31, z: 0 };
  assert.equal(analyzeHand(pinchingOpenFingers, W, H).isOpenPalm, false);
});

test("baseline alis dikalibrasi dari 45 frame netral", () => {
  const tracker = new BrowBaselineTracker();
  for (let frame = 0; frame < 44; frame++) {
    assert.equal(tracker.update(0.1).isCalibrated, false);
  }

  const result = tracker.update(0.1);
  assert.equal(result.isCalibrated, true);
  assert.ok(Math.abs(result.baseline - 0.1) < 1e-12);
  assert.equal(result.isRaised, false);
  assert.equal(tracker.update(0.121).isRaised, true);
});
