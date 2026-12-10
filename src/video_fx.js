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

export const particles = [];

let matchAmount = 0;
let particleOrigin = { x: 0, y: 0 };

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
