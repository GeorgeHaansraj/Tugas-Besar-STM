import "./style.css";
import { startCapture, stopCapture } from "./capture.js";

const startButton = document.querySelector("#btn-start");
const statusMessage = document.querySelector("#status");
const startScreen = document.querySelector("#start-screen");
const app = document.querySelector("#app");
const video = document.querySelector("#cam");
const canvas = document.querySelector("#stage");

globalThis.stopCapture = stopCapture;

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

    // Keep microphone audio out of the video element to avoid feedback.
    video.srcObject = new MediaStream(stream.getVideoTracks());
    await video.play();
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    startScreen.hidden = true;
    app.hidden = false;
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
    startButton.disabled = false;
  }
});
