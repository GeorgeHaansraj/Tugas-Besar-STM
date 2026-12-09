import { defineConfig } from "vite";

export default defineConfig({
  // Di GitHub Actions build berjalan di sub-path /<nama-repo>/; lokal tetap '/'
  base: process.env.GITHUB_ACTIONS ? "/Tugas-Besar-STM/" : "/",
});
