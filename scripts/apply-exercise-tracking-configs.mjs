import { readFile, writeFile } from "node:fs/promises";
import { createDefaultTrackingConfig, createTrackingConfig } from "../exercise-tracking.js";

const catalogPath = new URL("../data/exercises.json", import.meta.url);
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));

// Explicit per-record exceptions are stored by immutable source ID. Runtime
// behavior reads only the resulting config and never branches on exercise names.
const categoryOverrides = new Map([
  ["yuhonas-Plank", "timed"],
  ["yuhonas-Burpees", "timed_repetition"],
  ["yuhonas-Rope_Jumping", "timed_repetition"],
  ["yuhonas-Mountain_Climbers", "timed_repetition"],
  ["yuhonas-Jumping_Jacks", "timed_repetition"],
  ["yuhonas-Shadow_Boxing", "timed_repetition"],
  ["yuhonas-Air_Bike", "distance_time"]
]);

for (const exercise of catalog) {
  const category = categoryOverrides.get(exercise.id);
  exercise.trackingConfig = category
    ? createTrackingConfig(category)
    : createDefaultTrackingConfig(exercise);
}

await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`Applied explicit tracking configurations to ${catalog.length} exercise records.`);
