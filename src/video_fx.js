const OUTER_LIPS = [
  61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0,
  37, 39, 40, 185,
];
const INNER_LIPS = [
  78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13,
  82, 81, 80, 191,
];
const MAX_PARTICLES = 150;
const PARTICLE_LIFETIME = 0.8;
const AUDIO_RING_BASE_RADIUS = 12;
const AUDIO_RING_MAX_RADIUS = 56;
const AUDIO_RING_SMOOTHING = 0.3;

export const particles = [];

let matchAmount = 0;
let particleOrigin = { x: 0, y: 0 };

export class AudioRingState {
  radius = null;
  previousRadius = null;
  hue = 200;

  update(level, pitch) {
    const safeLevel = Number.isFinite(level)
      ? Math.min(1, Math.max(0, level))
      : 0;
    const targetRadius =
      AUDIO_RING_BASE_RADIUS + safeLevel * AUDIO_RING_MAX_RADIUS;
    const priorRadius = this.radius;
    this.radius =
      priorRadius === null
        ? targetRadius
        : priorRadius + (targetRadius - priorRadius) * AUDIO_RING_SMOOTHING;
    this.previousRadius = priorRadius ?? this.radius;

    if (Number.isFinite(pitch) && pitch > 0) {
      const pitchAmount = Math.min(1, Math.max(0, (pitch - 80) / (500 - 80)));
      this.hue = 200 + pitchAmount * 140;
    }

    return {
      radius: this.radius,
      previousRadius: this.previousRadius,
      hue: this.hue,
    };
  }

  reset() {
    this.radius = null;
    this.previousRadius = null;
    this.hue = 200;
  }
}

export function drawAudioRing(ctx, lm, W, H, level, pitch, state) {
  const nose = lm?.[1];
  if (!nose || !state) {
    return;
  }

  const { radius, previousRadius, hue } = state.update(level, pitch);
  const x = nose.x * W;
  const y = nose.y * H;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, previousRadius, 0, Math.PI * 2);
  ctx.strokeStyle = `hsla(${hue}, 100%, 70%, 0.32)`;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = `hsl(${hue}, 100%, 65%)`;
  ctx.shadowColor = ctx.strokeStyle;
  ctx.shadowBlur = 10;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

export function drawSpotlight(ctx, lm, W, H, emphasis) {
  const amount = Number.isFinite(emphasis)
    ? Math.min(1, Math.max(0, emphasis))
    : 0;
  const required = [10, 152, 234, 454];
  if (
    amount <= 0 ||
    !lm ||
    !required.every((index) => lm[index]) ||
    typeof ctx.createRadialGradient !== "function"
  ) {
    return;
  }

  const top = lm[10];
  const bottom = lm[152];
  const left = lm[234];
  const right = lm[454];
  const centerX = ((left.x + right.x) * W) / 2;
  const centerY = ((top.y + bottom.y) * H) / 2;
  const faceWidth = Math.abs((right.x - left.x) * W);
  const faceHeight = Math.abs((bottom.y - top.y) * H);
  const faceRadius = Math.max(faceWidth, faceHeight) / 2;
  const glow = `rgba(100, 210, 255, ${0.75 * amount})`;
  const vignette = ctx.createRadialGradient(
    centerX,
    centerY,
    faceRadius * 0.65,
    centerX,
    centerY,
    Math.hypot(W, H),
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(0.35, `rgba(0, 0, 0, ${0.2 * amount})`);
  vignette.addColorStop(1, `rgba(0, 0, 0, ${0.78 * amount})`);

  ctx.save();
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
  ctx.beginPath();
  ctx.ellipse(
    centerX,
    centerY,
    faceWidth * 0.58,
    faceHeight * 0.56,
    0,
    0,
    Math.PI * 2,
  );
  ctx.strokeStyle = glow;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 16 * amount;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

export function drawCalibrationMessage(ctx, W) {
  ctx.save();
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "#000000";
  ctx.shadowBlur = 6;
  ctx.fillText("Kalibrasi…", W / 2, 58);
  ctx.restore();
}

export function drawLips(ctx, lm, W, H, amount) {
  if (!lm || !OUTER_LIPS.every((index) => lm[index])) {
    return;
  }

  matchAmount = Math.min(1, Math.max(0, amount));
  const left = lm[61];
  const right = lm[291];
  particleOrigin = {
    x: (left.x + right.x) * W * 0.5,
    y: (left.y + right.y) * H * 0.5,
  };

  const color = `hsl(${120 * matchAmount}, 100%, 55%)`;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  drawLoop(ctx, lm, OUTER_LIPS, W, H);
  drawLoop(ctx, lm, INNER_LIPS, W, H);
  ctx.restore();
}

function drawLoop(ctx, lm, indices, W, H) {
  if (!indices.every((index) => lm[index])) {
    return;
  }

  ctx.beginPath();
  indices.forEach((index, pointIndex) => {
    const point = lm[index];
    const x = point.x * W;
    const y = point.y * H;
    if (pointIndex === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });
  ctx.closePath();
  ctx.stroke();
}

export function updateParticles(dt, allowSpawn = true) {
  const elapsed = Math.max(0, dt);
  for (let index = particles.length - 1; index >= 0; index--) {
    const particle = particles[index];
    particle.age += elapsed;
    if (particle.age >= PARTICLE_LIFETIME) {
      particles.splice(index, 1);
      continue;
    }
    particle.x += particle.vx * elapsed;
    particle.y += particle.vy * elapsed;
  }

  if (allowSpawn && matchAmount > 0.8) {
    for (let count = 0; count < 3 && particles.length < MAX_PARTICLES; count++) {
      particles.push(createParticle());
    }
  }
}

function createParticle() {
  const side = Math.random() < 0.5 ? -1 : 1;
  const angle =
    side < 0
      ? Math.PI + Math.random() * (Math.PI / 2)
      : Math.PI * 1.5 + Math.random() * (Math.PI / 2);
  const speed = 40 + Math.random() * 80;
  return {
    x: particleOrigin.x,
    y: particleOrigin.y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: 2 + Math.random() * 2,
    age: 0,
  };
}

export function drawParticles(ctx) {
  ctx.save();
  ctx.fillStyle = `hsl(${120 * matchAmount}, 100%, 65%)`;
  for (const particle of particles) {
    ctx.globalAlpha = Math.max(0, 1 - particle.age / PARTICLE_LIFETIME);
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawTargetVowel(ctx, huruf, cocok) {
  if (!huruf) {
    return;
  }

  ctx.save();
  ctx.font = "bold 36px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = cocok ? "#55ff88" : "#ff5555";
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = 10;
  ctx.fillText(huruf.toUpperCase(), ctx.canvas.width / 2, 12);
  ctx.restore();
}

export function drawPalmProgress(ctx, hand, W, H, progress) {
  const center = hand?.[9];
  if (!center) {
    return;
  }

  const x = center.x * W;
  const y = center.y * H;
  const radius = 24;
  const amount = Math.min(1, Math.max(0, progress));
  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#ffffff66";
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  if (amount > 0) {
    ctx.strokeStyle = "#55ff88";
    ctx.beginPath();
    ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + amount * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawIntensityMeter(ctx, W, H, intensity) {
  const x = W - 22;
  const y = H * 0.25;
  const width = 8;
  const height = H * 0.5;
  const amount = Math.min(1, Math.max(0, intensity));

  ctx.save();
  ctx.fillStyle = "#ffffff55";
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = "#4a7cff";
  ctx.fillRect(x, y + height * (1 - amount), width, height * amount);
  ctx.restore();
}
