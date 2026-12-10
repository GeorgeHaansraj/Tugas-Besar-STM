# VoxArtic: Filter Artikulasi Vokal & Modulasi Suara Interaktif

**Aplikasi live:** [Coba VoxArtic](https://georgehaansraj.github.io/Tugas-Besar-STM/)

Deskripsi Singkat: VoxArtic adalah aplikasi filter interaktif berbasis webcam dan mikrofon untuk melatih artikulasi vokal (A-I-U-E-O) sekaligus memodulasi suara secara real-time. Pengguna akan melihat kontur mesh neon pada bibir yang berubah warna mengikuti presisi bentuk mulut, disertai visualizer gelombang suara yang bereaksi terhadap volume dan nada vokal. Selain visual, pengguna akan mendengar suaranya berubah secara langsung dengan efek echo, clarifier, atau robot yang dapat diatur intensitasnya melalui gerakan jari tanpa menyentuh keyboard. Aplikasi ini juga dilengkapi indikator FPS, latensi, serta perekam video bersuara yang sinkron untuk meninjau hasil latihan.

Rencana Efek dan Pemicu:
1. Efek Visual Kontur Bibir & Partikel Vokal (Landmark Wajah): Mengucapkan bentuk vokal A-I-U-E-O / membuka mulut sesuai rasio geometri -> garis mesh bibir berubah warna (merah ke hijau) dan memancarkan partikel visual.
2. Efek Modulasi Suara Real-Time (Audio-to-Audio): Gestur mencubit jari telunjuk dan ibu jari (pinch) lalu digeser vertikal -> mengatur intensitas efek gema (echo/reverb) pada suara mikrofon secara langsung.
3. Efek Visualizer Gelombang & Pergantian Mode (Audio-Reactive + Gestur Tangan): Volume dan nada suara dari mikrofon -> mengubah radius dan warna cincin gelombang suara di layar; gestur telapak tangan terbuka (open palm) selama 1 detik -> mengganti target huruf vokal dan preset efek suara.
4. Efek Highlight Penekanan Vokal (Ekspresi + Suara): Mengangkat alis bersamaan dengan suara lantang -> memicu efek spotlight/sorotan visual di layar sebagai penanda penekanan kalimat.

Tech Stack:
JavaScript di browser (GitHub Pages / Netlify / Vercel)
