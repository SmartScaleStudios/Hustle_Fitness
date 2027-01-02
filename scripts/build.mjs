import { cp, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = path.join(projectRoot, "dist");
const publicFiles = [
  "index.html", "styles.css", "app.js", "store.js", "workouts.js", "exercise-tracking.js", "exercise-library.js", "exercise-instructions.js", "exercise-detail-tabs.js", "exercise-formatting.js", "history-line-chart.js", "history-chart-range.js", "progression-history.js",
  "manifest.webmanifest", "service-worker.js", "icon.svg", "icon-192.png", "icon-512.png"
];

// Build a clean, root-relative site artifact. No bundler or third-party packages are needed.
await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });
await cp(path.join(projectRoot, "data"), path.join(outputDirectory, "data"), { recursive: true });
for (const file of publicFiles) {
  await cp(path.join(projectRoot, file), path.join(outputDirectory, file));
}
console.log(`Hustle Fitness built successfully: ${publicFiles.length} files and exercise data copied to dist/.`);
