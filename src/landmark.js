export const GEOMETRY_THRESHOLDS = Object.freeze({
  vowel: Object.freeze({
    openHeight: 0.22,
    openWidth: 0.55,
    narrowHeight: 0.2,
    wideWidth: 0.65,
    midHeight: 0.2,
    midWidth: 0.6,
    uMinHeight: 0.06,
    uMaxHeight: 0.2,
    narrowWidth: 0.48,
    oMaxHeight: 0.42,
    aMinHeight: 0.35,
  }),
  pinchDistance: 0.05,
  browBaselineFrames: 45,
  browRaiseMultiplier: 1.2,
});

const distPx = (a, b, W, H) => Math.hypot((a.x - b.x) * W, (a.y - b.y) * H);

export function classifyVowel(rH, rW) {
  const threshold = GEOMETRY_THRESHOLDS.vowel;
  if (rH <= threshold.narrowHeight && rW > threshold.wideWidth) return "I";
  if (
    rH >= threshold.uMinHeight &&
    rH <= threshold.uMaxHeight &&
    rW < threshold.narrowWidth
  ) {
    return "U";
  }
  if (rH > threshold.aMinHeight && rW > threshold.openWidth) return "A";
  if (
    rH >= threshold.openHeight &&
    rH <= threshold.oMaxHeight &&
    rW <= threshold.openWidth
  )
    return "O";
  if (rH > threshold.midHeight && rW > threshold.midWidth) return "E";
  return null;
}

export function analyzeLipGeometry(lm, W, H) {
  const dEye = distPx(lm[33], lm[263], W, H);
  const rH = distPx(lm[13], lm[14], W, H) / dEye;
  const rW = distPx(lm[61], lm[291], W, H) / dEye;
  return { rH, rW, detectedVowel: classifyVowel(rH, rW) };
}

export function browRatio(lm, W, H) {
  return distPx(lm[105], lm[159], W, H) / distPx(lm[33], lm[263], W, H);
}

export function analyzeHand(lm, W, H) {
  const pinchDist = distPx(lm[4], lm[8], W, H) / H;
  const isPinching = pinchDist < GEOMETRY_THRESHOLDS.pinchDistance;
  const intensity = Math.min(1, Math.max(0, (0.8 - lm[8].y) / 0.6));
  const isOpenPalm =
    !isPinching &&
    [
      [8, 6],
      [12, 10],
      [16, 14],
      [20, 18],
    ].every(([tip, pip]) => lm[tip].y < lm[pip].y);
  return { isPinching, intensity, isOpenPalm };
}

/** Call update with neutral-face ratios for the first 45 detected face frames. */
export class BrowBaselineTracker {
  ratios = [];
  baseline = null;

  update(ratio) {
    if (!Number.isFinite(ratio) || ratio < 0) {
      return {
        baseline: this.baseline,
        isCalibrated: this.baseline !== null,
        isRaised: false,
      };
    }

    if (this.baseline === null) {
      this.ratios.push(ratio);
      if (this.ratios.length === GEOMETRY_THRESHOLDS.browBaselineFrames) {
        this.baseline =
          this.ratios.reduce((sum, value) => sum + value, 0) /
          this.ratios.length;
      }
      return {
        baseline: this.baseline,
        isCalibrated: this.baseline !== null,
        isRaised: false,
      };
    }

    return {
      baseline: this.baseline,
      isCalibrated: true,
      isRaised: ratio > this.baseline * GEOMETRY_THRESHOLDS.browRaiseMultiplier,
    };
  }

  reset() {
    this.ratios = [];
    this.baseline = null;
  }
}

let face,
  hand,
  lastVideoTime = -1,
  lastResult = { face: null, hand: null };

/** Memuat model Face & Hand Landmarker (GPU, fallback CPU). @returns {Promise<void>} */
export async function initLandmarkers() {
  const { FilesetResolver, FaceLandmarker, HandLandmarker } =
    await import("@mediapipe/tasks-vision");
  const base = import.meta.env.BASE_URL; // aman untuk sub-path GitHub Pages
  const fileset = await FilesetResolver.forVisionTasks(`${base}mediapipe/wasm`);

  const create = async (Cls, model, opts) => {
    for (const delegate of ["GPU", "CPU"]) {
      try {
        return await Cls.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: `${base}mediapipe/models/${model}`,
            delegate,
          },
          runningMode: "VIDEO",
          ...opts,
        });
      } catch (e) {
        console.warn(`${model}: delegate ${delegate} gagal`, e);
      }
    }
    throw new Error("Model MediaPipe gagal dimuat.");
  };
  face = await create(FaceLandmarker, "face_landmarker.task", {
    numFaces: 1,
    minFaceDetectionConfidence: 0.5,
    minFacePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  hand = await create(HandLandmarker, "hand_landmarker.task", {
    numHands: 1,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

/**
 * Menjalankan deteksi hanya bila frame kamera berganti.
 * @param {HTMLVideoElement} video
 * @param {number} nowMs - performance.now() (harus naik monoton).
 * @returns {{face: Array|null, hand: Array|null}} Landmark ternormalisasi 0..1 (hasil terakhir bila frame sama).
 */
export function detect(video, nowMs) {
  if (video.currentTime === lastVideoTime) return lastResult;
  lastVideoTime = video.currentTime;
  const f = face.detectForVideo(video, nowMs);
  const h = hand.detectForVideo(video, nowMs);
  return (lastResult = {
    face: f.faceLandmarks[0] ?? null,
    hand: h.landmarks[0] ?? null,
  });
}
