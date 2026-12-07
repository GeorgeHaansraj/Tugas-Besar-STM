    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    const stats = document.getElementById('stats');
    const echoToggle = document.getElementById('echoToggle');

    document.getElementById('startBtn').onclick = async () => {
      // 1. Ambil input kamera & mikrofon bersamaan
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      const video = document.createElement('video');
      video.srcObject = stream;
      video.play();

      // 2. Setup Web Audio API (Analisis volume + Efek Echo)
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      // Node efek Echo sederhana
      const delay = audioCtx.createDelay();
      delay.delayTime.value = 0.25; // gema 250ms
      const feedback = audioCtx.createGain();
      feedback.gain.value = 0.4;
      const wetGain = audioCtx.createGain();
      wetGain.gain.value = 0; // default mati agar tidak feedback speaker

      source.connect(analyser);
      source.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(wetGain);
      wetGain.connect(audioCtx.destination);

      echoToggle.onchange = () => {
        wetGain.gain.value = echoToggle.checked ? 0.8 : 0;
      };

      // 3. Loop Render Visual (60 FPS mengikuti layar)
      let lastTime = performance.now();
      function loop() {
        const t0 = performance.now();
        
        // Gambar video webcam
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        // Baca volume suara dari mic
        analyser.getByteFrequencyData(dataArray);
        const avgVolume = dataArray.reduce((a, b) => a + b) / dataArray.length;

        // Gambar lingkaran audio-reactive di tengah layar
        ctx.beginPath();
        ctx.arc(320, 240, 30 + avgVolume * 1.5, 0, Math.PI * 2);
        ctx.strokeStyle = avgVolume > 40 ? '#00ff88' : '#00aaff';
        ctx.lineWidth = 5;
        ctx.stroke();

        // Hitung FPS dan latensi pemrosesan frame
        const t1 = performance.now();
        const fps = Math.round(1000 / (t1 - lastTime));
        lastTime = t1;
        stats.innerText = `FPS: ${fps} | Latensi Proses: ${(t1 - t0).toFixed(2)} ms`;

        requestAnimationFrame(loop);
      }
      loop();
    };
