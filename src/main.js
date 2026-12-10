import "./style.css";
import { startCapture, stopCapture } from "./capture.js";
import {
  analyzeHand,
  analyzeLipGeometry,
  browRatio,
  BrowBaselineTracker,
  detect,
  initLandmarkers,
} from "./landmark.js";

const startButton = document.querySelector("#btn-start");
const statusMessage = document.querySelector("#status");
const startScreen = document.querySelector("#start-screen");
const app = document.querySelector("#app");
const video = document.querySelector("#cam");
const canvas = document.querySelector("#stage");
const hud = document.querySelector("#hud");
const debugOverlay = import.meta.env.DEV
  ? document.createElement("pre")
  : null;

globalThis.stopCapture = stopCapture;

if (debugOverlay) {
  debugOverlay.id = "geometry-debug";
  app.append(debugOverlay);
}

let ctx;

startButton.addEventListener("click", async () => {
  startButton.disabled = true;
  statusMessage.textContent = "";
  let audioCtx;
  let stream;

  try {
    audioCtx = new AudioContext();
    globalThis.audioCtx = audioCtx;
    await audioCtx.resume();

    stream = await startCapture();
    globalThis.stream = stream;

    ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Tidak dapat menyiapkan tampilan kamera.");
    }

    // Keep microphone audio out of the video element to avoid feedback.
    video.srcObject = new MediaStream(stream.getVideoTracks());
    await video.play();
    await waitForVideoMetadata();
    startButton.textContent = "Memuat model…";
    await initLandmarkers();
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    startScreen.hidden = true;
    app.hidden = false;
    startRenderLoop();
  } catch (error) {
    if (stream) {
      stopCapture(stream);
      video.srcObject = null;
      globalThis.stream = undefined;
    }
    if (audioCtx && audioCtx.state !== "closed") {
      await audioCtx.close();
    }
    statusMessage.textContent = error.message;
    startButton.textContent = "Mulai";
    startButton.disabled = false;
  }
});

function waitForVideoMetadata() {
  if (video.videoWidth && video.videoHeight) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      video.removeEventListener("loadedmetadata", onLoaded);
      video.removeEventListener("error", onError);
    };
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("Tidak dapat menampilkan video kamera."));
    };

    video.addEventListener("loadedmetadata", onLoaded, { once: true });
    video.addEventListener("error", onError, { once: true });
    if (video.videoWidth && video.videoHeight) {
      onLoaded();
    }
  });
}

let last = 0;
let frames = 0;
let acc = 0;
let latSum = 0;
let lastLandmarkLog = 0;
let lastDebugUpdate = 0;
const browTracker = new BrowBaselineTracker();
let geometryLastVideoTime = -1;
let latestGeometry = { lips: null, brow: null, hand: null };
let stabilityLastVideoTime = -1;
let stabilityStartedAt = null;
let stabilityTotalFrames = 0;
let stabilityDetectedFrames = 0;

function startRenderLoop() {
  last = performance.now();
  frames = 0;
  acc = 0;
  latSum = 0;
  lastLandmarkLog = 0;
  lastDebugUpdate = 0;
  browTracker.reset();
  geometryLastVideoTime = -1;
  latestGeometry = { lips: null, brow: null, hand: null };
  console.info(
    "Kalibrasi alis: pertahankan ekspresi netral selama 45 frame pertama.",
  );
  stabilityLastVideoTime = -1;
  stabilityStartedAt = null;
  stabilityTotalFrames = 0;
  stabilityDetectedFrames = 0;
  requestAnimationFrame(loop);
}

function loop(now) {
  const t0 = performance.now();
  const frameTime = now - last;
  last = now;

  if (video.readyState >= 2 && canvas.width && canvas.height) {
    const { face, hand } = detect(video, now);
    if (video.currentTime !== geometryLastVideoTime) {
      geometryLastVideoTime = video.currentTime;
      const lips = face
        ? analyzeLipGeometry(face, canvas.width, canvas.height)
        : null;
      const brow = face
        ? browTracker.update(browRatio(face, canvas.width, canvas.height))
        : null;
      latestGeometry = {
        lips,
        brow,
        hand: hand ? analyzeHand(hand, canvas.width, canvas.height) : null,
      };
    }

    if (debugOverlay && now - lastDebugUpdate >= 100) {
      const { lips } = latestGeometry;
      debugOverlay.textContent = [
        `rH: ${lips ? lips.rH.toFixed(3) : "—"}`,
        `rW: ${lips ? lips.rW.toFixed(3) : "—"}`,
        `vokal: ${lips?.detectedVowel ?? "—"}`,
      ].join("\n");
      lastDebugUpdate = now;
    }

    if (video.currentTime !== stabilityLastVideoTime) {
      stabilityLastVideoTime = video.currentTime;
      if (stabilityStartedAt === null) stabilityStartedAt = now;
      stabilityTotalFrames++;
      if (face !== null) stabilityDetectedFrames++;

      if (now - stabilityStartedAt >= 10_000) {
        const stability =
          (stabilityDetectedFrames / stabilityTotalFrames) * 100;
        console.info(
          `Face stability (10s): ${stability.toFixed(1)}% ` +
            `(${stabilityDetectedFrames}/${stabilityTotalFrames} frame)`,
        );
        stabilityStartedAt = now;
        stabilityTotalFrames = 0;
        stabilityDetectedFrames = 0;
      }
    }

    if (now - lastLandmarkLog >= 1000) {
      console.log(
        "face.length:",
        face?.length ?? 0,
        "hand.length:",
        hand?.length ?? 0,
        "vowel:",
        latestGeometry.lips?.detectedVowel ?? null,
        "brow raised:",
        latestGeometry.brow?.isRaised ?? false,
        "brow calibrated:",
        latestGeometry.brow?.isCalibrated ?? false,
        "hand analysis:",
        latestGeometry.hand,
      );
      lastLandmarkLog = now;
    }
    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    drawLandmarkDots(face, "#00e5ff");
    drawLandmarkDots(hand, "#ffcc66");
    ctx.restore();
  }

  latSum += performance.now() - t0;
  frames++;
  acc += frameTime;
  if (acc >= 500) {
    const fps = (frames * 1000) / acc,
      lat = latSum / frames;
    hud.textContent = `FPS ${fps.toFixed(0)} · ${lat.toFixed(1)} ms`;
    hud.classList.toggle("bad", fps < 15 || lat > 50); // ambang dari PRD
    frames = 0;
    acc = 0;
    latSum = 0;
  }
  requestAnimationFrame(loop);
}

function drawLandmarkDots(landmarks, color) {
  if (!landmarks?.length) {
    return;
  }

  const radius = 3;
  ctx.beginPath();
  for (const { x, y } of landmarks) {
    const px = x * canvas.width;
    const py = y * canvas.height;
    ctx.moveTo(px + radius, py);
    ctx.arc(px, py, radius, 0, Math.PI * 2);
  }
  ctx.fillStyle = color;
  ctx.fill();
}
