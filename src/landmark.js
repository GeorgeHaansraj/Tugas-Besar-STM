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
