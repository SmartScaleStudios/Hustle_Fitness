import { defineConfig } from "vite";
export default defineConfig({
  // GitHub Pages publishes this repository under /Hustle_Fitness/.
  // Vercel can serve the same build from the domain root.
  base: process.env.GITHUB_ACTIONS ? "/Hustle_Fitness/" : "./",
  build: { outDir: "dist", sourcemap: true }
});
