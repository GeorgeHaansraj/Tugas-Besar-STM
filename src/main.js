btnStart.addEventListener("click", async () => {
  const audioCtx = new AudioContext(); // WAJIB dibuat di dalam handler klik
  await audioCtx.resume();
  let stream;
  try {
    stream = await startCapture();
  } catch (e) {
    status.textContent = e.message;
    return;
  }
  // <video> hanya diberi track video, jadi tidak ada suara ganda/feedback dari elemen video
  video.srcObject = new MediaStream(stream.getVideoTracks());
  await video.play();
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  startScreen.hidden = true;
  app.hidden = false;
});
