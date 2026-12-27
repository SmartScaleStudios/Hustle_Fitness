import { readFile, writeFile } from "node:fs/promises";
import { createDefaultTrackingConfig } from "../exercise-tracking.js";

const catalogPath = new URL("../data/exercises.json", import.meta.url);
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));

for (const exercise of catalog) {
  exercise.trackingConfig = createDefaultTrackingConfig(exercise);
}

await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`Generated automatic tracking configurations for ${catalog.length} exercise records.`);
