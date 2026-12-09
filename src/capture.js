/**
 * Meminta izin webcam + mikrofon sekaligus.
 * @returns {Promise<MediaStream>} Stream berisi 1 video track dan 1 audio track.
 * @throws {Error} Pesan ramah pengguna bila izin ditolak atau perangkat tidak ada.
 */
export async function startCapture() {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new Error(
      "Butuh HTTPS atau localhost untuk mengakses kamera/mikrofon.",
    );
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });
    if (!stream.getVideoTracks().length || !stream.getAudioTracks().length) {
      stopCapture(stream);
      throw new Error("Kamera atau mikrofon tidak tersedia.");
    }
    return stream;
  } catch (err) {
    const pesan = {
      NotAllowedError: "Izin kamera/mikrofon ditolak.",
      NotFoundError: "Kamera/mikrofon tidak ditemukan.",
      NotReadableError: "Kamera/mikrofon sedang dipakai aplikasi lain.",
    };
    throw new Error(pesan[err.name] ?? err.message);
  }
}

/** @param {MediaStream} [stream] Stream yang akan dihentikan. */
export function stopCapture(stream) {
  stream?.getTracks().forEach((t) => t.stop());
}
