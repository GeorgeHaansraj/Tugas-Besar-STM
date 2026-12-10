import assert from "node:assert/strict";
import test from "node:test";
import {
  AudioRingState,
  drawAudioRing,
  drawCalibrationMessage,
  drawIntensityMeter,
  drawLips,
  drawPalmProgress,
  drawParticles,
  drawSpotlight,
  drawTargetVowel,
  particles,
  updateParticles,
} from "./video_fx.js";

const W = 640;
const H = 480;

function fakeFace() {
  return Array.from({ length: 478 }, (_, index) => ({
    x: 0.3 + (index % 20) / 100,
    y: 0.4 + (index % 13) / 100,
    z: 0,
  }));
}

function fakeContext() {
  const calls = [];
  const alphaValues = [];
  return {
    calls,
    alphaValues,
    canvas: { width: W, height: H },
    set globalAlpha(value) {
      alphaValues.push(value);
    },
    save() {},
    restore() {},
    beginPath() {
      calls.push("beginPath");
    },
    moveTo() {},
    lineTo() {},
    ellipse(...args) {
      calls.push(["ellipse", ...args]);
    },
    closePath() {
      calls.push("closePath");
    },
    stroke() {
      calls.push("stroke");
    },
    arc(...args) {
      calls.push(["arc", ...args]);
    },
    fill() {
      calls.push("fill");
    },
    fillRect(...args) {
      calls.push(["fillRect", ...args]);
    },
    createRadialGradient(...args) {
      calls.push(["createRadialGradient", ...args]);
      return { addColorStop() {} };
    },
    fillText(...args) {
      calls.push(["fillText", ...args]);
    },
  };
}

test("drawLips traces and closes both neon lip contours", () => {
  const ctx = fakeContext();
  drawLips(ctx, fakeFace(), W, H, 1);

  assert.equal(ctx.calls.filter((call) => call === "closePath").length, 2);
  assert.equal(ctx.calls.filter((call) => call === "stroke").length, 2);
  assert.equal(ctx.strokeStyle, "hsl(120, 100%, 55%)");
  assert.equal(ctx.shadowBlur, 12);
});

test("particles spawn only above 0.8, drift upward, and stay capped at 150", () => {
  particles.length = 0;
  const ctx = fakeContext();
  const face = fakeFace();

  drawLips(ctx, face, W, H, 0.8);
  updateParticles(0);
  assert.equal(particles.length, 0);

  drawLips(ctx, face, W, H, 0.81);
  updateParticles(0);
  assert.equal(particles.length, 3);
  for (const particle of particles) {
    const speed = Math.hypot(particle.vx, particle.vy);
    assert.ok(speed >= 40 && speed <= 120);
    assert.ok(particle.vy < 0);
    assert.ok(particle.radius >= 2 && particle.radius <= 4);
    assert.equal(particle.age, 0);
  }

  for (let frame = 0; frame < 60; frame++) updateParticles(0);
  assert.equal(particles.length, 150);
  assert.ok(particles.length <= 150);
});

test("particles expire and face loss prevents new particles", () => {
  particles.length = 0;
  const ctx = fakeContext();
  drawLips(ctx, fakeFace(), W, H, 1);
  updateParticles(0);
  assert.equal(particles.length, 3);

  assert.doesNotThrow(() => drawLips(ctx, null, W, H, 0));
  updateParticles(0.8, false);
  assert.equal(particles.length, 0);
});

test("draws target vowel text using the unmirrored canvas center", () => {
  const ctx = fakeContext();
  drawTargetVowel(ctx, "a", true);

  const textCall = ctx.calls.find((call) => Array.isArray(call));
  assert.deepEqual(textCall, ["fillText", "A", W / 2, 12]);
  assert.equal(ctx.fillStyle, "#55ff88");
});

test("drawParticles applies alpha based on remaining lifetime", () => {
  particles.length = 0;
  drawLips(fakeContext(), fakeFace(), W, H, 1);
  updateParticles(0);
  particles[0].age = 0.4;

  const ctx = fakeContext();
  drawParticles(ctx);
  assert.equal(ctx.alphaValues[0], 0.5);
  assert.equal(ctx.fillStyle, "#00bfff");
  particles.length = 0;
});

test("draws palm progress around landmark 9 and an intensity meter", () => {
  const ctx = fakeContext();
  const hand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  hand[9] = { x: 0.25, y: 0.75, z: 0 };

  drawPalmProgress(ctx, hand, W, H, 0.5);
  const arcs = ctx.calls.filter((call) => Array.isArray(call) && call[0] === "arc");
  assert.equal(arcs.length, 2);
  assert.equal(arcs[0][1], 160);
  assert.equal(arcs[0][2], 360);

  drawIntensityMeter(ctx, W, H, 0.5);
  const bars = ctx.calls.filter(
    (call) => Array.isArray(call) && call[0] === "fillRect",
  );
  assert.deepEqual(bars, [
    ["fillRect", 618, 120, 8, 240],
    ["fillRect", 618, 240, 8, 120],
  ]);
});

test("audio ring smooths radius, retains silent pitch hue, and maps pitch to hue", () => {
  const state = new AudioRingState();
  assert.deepEqual(state.update(0, 0), {
    radius: 12,
    previousRadius: 12,
    hue: 200,
  });
  assert.deepEqual(state.update(1, 500), {
    radius: 28.8,
    previousRadius: 12,
    hue: 340,
  });
  assert.deepEqual(state.update(0, 0), {
    radius: 23.76,
    previousRadius: 28.8,
    hue: 340,
  });

  const ctx = fakeContext();
  drawAudioRing(ctx, fakeFace(), W, H, 0.2, 200, state);
  const arcs = ctx.calls.filter((call) => Array.isArray(call) && call[0] === "arc");
  assert.equal(arcs.length, 2);
  assert.equal(arcs[0][1], fakeFace()[1].x * W);
  assert.equal(arcs[0][2], fakeFace()[1].y * H);
});

test("draws spotlight vignette and calibration message", () => {
  const ctx = fakeContext();
  drawSpotlight(ctx, fakeFace(), W, H, 0.5);

  assert.equal(
    ctx.calls.filter((call) => Array.isArray(call) && call[0] === "createRadialGradient").length,
    1,
  );
  assert.equal(
    ctx.calls.filter((call) => Array.isArray(call) && call[0] === "ellipse").length,
    1,
  );

  drawCalibrationMessage(ctx, W);
  assert.ok(ctx.calls.some((call) => call[0] === "fillText" && call[1] === "Kalibrasi…"));
});
