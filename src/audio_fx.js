const MODES = ["echo", "clarifier", "robot"];

export function createAudioFx(ctx, stream) {
  const source = ctx.createMediaStreamSource(stream);
  const dryGain = ctx.createGain();
  const wetGain = ctx.createGain();
  const master = ctx.createGain();
  const mediaDest = ctx.createMediaStreamDestination();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.1;

  const modeGains = Object.fromEntries(
    MODES.map((name) => {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      return [name, gain];
    }),
  );

  source.connect(dryGain);
  dryGain.connect(master);
  master.connect(ctx.destination);
  master.connect(mediaDest);
  master.connect(analyser);

  const echoDelay = ctx.createDelay(1);
  const echoFeedback = ctx.createGain();
  echoDelay.delayTime.value = 0.28;
  echoFeedback.gain.value = 0.45;
  source.connect(echoDelay);
  echoDelay.connect(echoFeedback);
  echoFeedback.connect(echoDelay);
  echoDelay.connect(modeGains.echo);

  const clarifier = ctx.createBiquadFilter();
  clarifier.type = "peaking";
  clarifier.frequency.value = 2500;
  clarifier.Q.value = 1.5;
  clarifier.gain.value = 8;
  source.connect(clarifier);
  clarifier.connect(modeGains.clarifier);

  const robotShaper = ctx.createWaveShaper();
  const curve = new Float32Array(4096);
  const k = 8;
  for (let index = 0; index < curve.length; index++) {
    const x = (index * 2) / (curve.length - 1) - 1;
    curve[index] = ((1 + k) * x) / (1 + k * Math.abs(x));
  }
  robotShaper.curve = curve;

  const robotDirect = ctx.createGain();
  robotDirect.gain.value = 0.5;
  const robotDelay = ctx.createDelay(0.1);
  const robotFeedback = ctx.createGain();
  const robotComb = ctx.createGain();
  robotDelay.delayTime.value = 0.015;
  robotFeedback.gain.value = 0.5;
  robotComb.gain.value = 0.5;
  source.connect(robotShaper);
  robotShaper.connect(robotDirect);
  robotShaper.connect(robotDelay);
  robotDirect.connect(modeGains.robot);
  robotDelay.connect(robotFeedback);
  robotFeedback.connect(robotDelay);
  robotDelay.connect(robotComb);
  robotComb.connect(modeGains.robot);

  for (const gain of Object.values(modeGains)) {
    gain.connect(wetGain);
  }
  wetGain.connect(master);

  const timeDomain = new Uint8Array(analyser.fftSize);
  const frequencyData = new Uint8Array(analyser.frequencyBinCount);
  let mode = "echo";
  let intensity = 0;

  function applyMix() {
    const now = ctx.currentTime;
    const dry = mode === "echo" ? 1 : 1 - intensity;
    const wet = mode === "echo" ? 0.8 * intensity : intensity;
    dryGain.gain.setTargetAtTime(dry, now, 0.03);
    wetGain.gain.setTargetAtTime(wet, now, 0.03);
  }

  function setMode(name) {
    if (!MODES.includes(name)) {
      throw new RangeError(`Mode audio tidak dikenal: ${name}`);
    }

    mode = name;
    const now = ctx.currentTime;
    for (const [modeName, gain] of Object.entries(modeGains)) {
      gain.gain.setTargetAtTime(modeName === mode ? 1 : 0, now, 0.02);
    }
    applyMix();
  }

  function setIntensity(value) {
    if (!Number.isFinite(value)) {
      throw new TypeError("Intensitas harus berupa angka yang valid.");
    }

    intensity = Math.min(1, Math.max(0, value));
    applyMix();
  }

  function getIntensity() {
    return intensity;
  }

  function getLevel() {
    analyser.getByteTimeDomainData(timeDomain);
    let sumSquares = 0;
    for (const value of timeDomain) {
      const sample = (value - 128) / 128;
      sumSquares += sample * sample;
    }
    return Math.sqrt(sumSquares / timeDomain.length);
  }

  function getPitchHz() {
    if (getLevel() < 0.02) {
      return 0;
    }

    analyser.getByteFrequencyData(frequencyData);
    let strongestBin = 0;
    let strongestValue = -1;
    for (let bin = 1; bin < frequencyData.length; bin++) {
      if (frequencyData[bin] > strongestValue) {
        strongestValue = frequencyData[bin];
        strongestBin = bin;
      }
    }
    return (strongestBin * ctx.sampleRate) / analyser.fftSize;
  }

  setMode(mode);

  return Object.freeze({
    setMode,
    setIntensity,
    getIntensity,
    getLevel,
    getPitchHz,
    getOutputStream: () => mediaDest.stream,
  });
}
