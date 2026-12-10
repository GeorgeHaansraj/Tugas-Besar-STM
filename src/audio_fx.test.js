import assert from "node:assert/strict";
import test from "node:test";
import { createAudioFx } from "./audio_fx.js";

class FakeParam {
  constructor(value = 0) {
    this.value = value;
    this.targets = [];
  }

  setTargetAtTime(value, time, timeConstant) {
    this.targets.push({ value, time, timeConstant });
  }
}

class FakeNode {
  constructor(kind) {
    this.kind = kind;
    this.connections = [];
  }

  connect(node) {
    this.connections.push(node);
    return node;
  }
}

class FakeAnalyser extends FakeNode {
  constructor() {
    super("analyser");
    this._fftSize = 2048;
    this.byteSamples = new Uint8Array();
    this.frequencySamples = new Uint8Array();
  }

  set fftSize(value) {
    this._fftSize = value;
  }

  get fftSize() {
    return this._fftSize;
  }

  get frequencyBinCount() {
    return this.fftSize / 2;
  }

  getByteTimeDomainData(buffer) {
    this.byteSamples = buffer;
    buffer.fill(128);
  }

  getByteFrequencyData(buffer) {
    this.frequencySamples = buffer;
    buffer.fill(0);
    buffer[9] = 255;
  }
}

class FakeAudioContext {
  constructor() {
    this.currentTime = 3;
    this.sampleRate = 48000;
    this.destination = new FakeNode("destination");
    this.gains = [];
    this.delays = [];
    this.nodes = [];
  }

  add(node) {
    this.nodes.push(node);
    return node;
  }

  createMediaStreamSource(stream) {
    const node = this.add(new FakeNode("source"));
    node.stream = stream;
    return node;
  }

  createGain() {
    const node = this.add(new FakeNode("gain"));
    node.gain = new FakeParam();
    this.gains.push(node);
    return node;
  }

  createDelay(maxDelay) {
    const node = this.add(new FakeNode("delay"));
    node.maxDelay = maxDelay;
    node.delayTime = new FakeParam();
    this.delays.push(node);
    return node;
  }

  createBiquadFilter() {
    const node = this.add(new FakeNode("filter"));
    node.frequency = new FakeParam();
    node.Q = new FakeParam();
    node.gain = new FakeParam();
    return node;
  }

  createWaveShaper() {
    return this.add(new FakeNode("waveshaper"));
  }

  createAnalyser() {
    const node = this.add(new FakeAnalyser());
    this.analyser = node;
    return node;
  }

  createMediaStreamDestination() {
    const node = this.add(new FakeNode("media-destination"));
    node.stream = { getAudioTracks: () => [{}] };
    this.mediaDestination = node;
    return node;
  }
}

function setup() {
  const ctx = new FakeAudioContext();
  const stream = { id: "microphone" };
  const fx = createAudioFx(ctx, stream);
  return { ctx, stream, fx };
}

test("routes microphone dry and effects to master and recorder destinations", () => {
  const { ctx, stream, fx } = setup();
  const source = ctx.nodes.find((node) => node.kind === "source");
  const master = ctx.gains[2];
  const analyser = ctx.analyser;

  assert.equal(source.stream, stream);
  assert.equal(source.connections[0], ctx.gains[0]);
  assert.ok(master.connections.includes(ctx.destination));
  assert.ok(master.connections.includes(ctx.mediaDestination));
  assert.ok(master.connections.includes(analyser));
  assert.equal(analyser.connections.length, 0);
  assert.equal(analyser.fftSize, 1024);
  assert.equal(analyser.smoothingTimeConstant, 0.1);
  assert.equal(fx.getOutputStream().getAudioTracks().length, 1);
});

test("builds echo, clarifier, and robot chains with specified parameters", () => {
  const { ctx } = setup();
  const [echoDelay, robotDelay] = ctx.delays;
  const clarifier = ctx.nodes.find((node) => node.kind === "filter");
  const robot = ctx.nodes.find((node) => node.kind === "waveshaper");

  assert.equal(echoDelay.delayTime.value, 0.28);
  assert.equal(ctx.gains[6].gain.value, 0.45);
  assert.equal(clarifier.type, "peaking");
  assert.equal(clarifier.frequency.value, 2500);
  assert.equal(clarifier.Q.value, 1.5);
  assert.equal(clarifier.gain.value, 8);
  assert.equal(robotDelay.delayTime.value, 0.015);
  assert.equal(ctx.gains[8].gain.value, 0.5);
  assert.ok(Math.abs(robot.curve[3071] - 0.9) < 0.001);
});

test("mode switching and intensity mapping use smoothed target gains", () => {
  const { ctx, fx } = setup();
  const [dryGain, wetGain, , gEcho, gClarifier, gRobot] = ctx.gains;

  assert.equal(dryGain.gain.targets.at(-1).value, 1);
  assert.equal(wetGain.gain.targets.at(-1).value, 0);
  assert.equal(fx.getIntensity(), 0);
  assert.deepEqual(
    [gEcho.gain.targets.at(-1).value, gClarifier.gain.targets.at(-1).value],
    [1, 0],
  );
  assert.equal(gEcho.gain.targets.at(-1).timeConstant, 0.02);

  fx.setIntensity(1);
  assert.equal(fx.getIntensity(), 1);
  assert.equal(dryGain.gain.targets.at(-1).value, 1);
  assert.equal(wetGain.gain.targets.at(-1).value, 0.8);
  assert.equal(wetGain.gain.targets.at(-1).timeConstant, 0.03);

  fx.setMode("clarifier");
  fx.setIntensity(0.4);
  assert.equal(fx.getIntensity(), 0.4);
  assert.deepEqual(
    [dryGain.gain.targets.at(-1).value, wetGain.gain.targets.at(-1).value],
    [0.6, 0.4],
  );
  assert.deepEqual(
    [gEcho.gain.targets.at(-1).value, gClarifier.gain.targets.at(-1).value],
    [0, 1],
  );

  fx.setMode("robot");
  assert.equal(gRobot.gain.targets.at(-1).value, 1);
  assert.equal(fx.setIntensity(1.5), undefined);
  assert.equal(wetGain.gain.targets.at(-1).value, 1);
  assert.throws(() => fx.setMode("unknown"), RangeError);
  assert.throws(() => fx.setIntensity(Number.NaN), TypeError);
});

test("calculates RMS level and gated strongest-bin pitch without new buffers", () => {
  const { ctx, fx } = setup();
  const analyser = ctx.analyser;

  assert.equal(fx.getLevel(), 0);
  assert.equal(fx.getPitchHz(), 0);

  analyser.getByteTimeDomainData = (buffer) => {
    analyser.byteSamples = buffer;
    buffer.fill(128);
    buffer[0] = 192;
    buffer[1] = 64;
  };
  const level = fx.getLevel();
  assert.ok(Math.abs(level - Math.sqrt(0.5 / 1024)) < 1e-12);
  const timeBuffer = analyser.byteSamples;
  const pitch = fx.getPitchHz();
  assert.ok(Math.abs(pitch - 440) <= 50);
  assert.equal(analyser.frequencySamples.length, 512);

  const frequencyBuffer = analyser.frequencySamples;
  fx.getPitchHz();
  assert.equal(analyser.byteSamples, timeBuffer);
  assert.equal(analyser.frequencySamples, frequencyBuffer);
});
