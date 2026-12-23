import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { formatMuscleName, normalizeExerciseTitle } from "../exercise-formatting.js";

const [catalogText, appSource] = await Promise.all([
  readFile(new URL("../data/exercises.json", import.meta.url), "utf8"),
  readFile(new URL("../app.js", import.meta.url), "utf8")
]);
const catalog = JSON.parse(catalogText);
assert.doesNotMatch(appSource, /getExerciseDisplayName/, "the UI must not append equipment labels to an already complete exercise name");
assert.doesNotMatch(appSource, /<h2[^>]*>\s*Muscles worked\s*<\/h2>/i, "the redundant Muscles worked heading must be removed");
assert.match(appSource, /data-detail-panel=\"summary\"/, "exercise summary panel must remain available");

assert.equal(
  normalizeExerciseTitle("Dumbbell Bench Press (Dumbbell)", "dumbbell"),
  "Dumbbell Bench Press",
  "a parenthetical that repeats equipment already in the title must be removed"
);
assert.equal(
  normalizeExerciseTitle("Dumbbell Bench Press with Neutral Grip", "dumbbell"),
  "Dumbbell Bench Press with Neutral Grip",
  "grip variations must be preserved"
);
assert.equal(
  normalizeExerciseTitle("Front Squat (Clean Grip)", "barbell"),
  "Front Squat (Clean Grip)",
  "movement variations must be preserved"
);
assert.equal(
  normalizeExerciseTitle("Chest Push (multiple response)", "medicine ball"),
  "Chest Push (Multiple Response)",
  "parenthetical response variations must be preserved and title-cased"
);
assert.equal(
  normalizeExerciseTitle("Hip Circles (prone)", "body only"),
  "Hip Circles (Prone)",
  "stance descriptors must be preserved and title-cased"
);
assert.equal(
  normalizeExerciseTitle("Landmine 180's", "other"),
  "Landmine 180's",
  "numeric movement names must not be corrupted during title casing"
);
assert.equal(formatMuscleName("chest"), "Chest");
assert.equal(formatMuscleName("lower back"), "Lower Back");
assert.equal(formatMuscleName("middle back"), "Middle Back");
assert.equal(formatMuscleName("quadriceps"), "Quadriceps");
assert.equal(formatMuscleName("upper/lower traps"), "Upper/Lower Traps");

const candidateCatalog = catalog.filter(record => record.recordStatus === "source_complete_candidate");
assert.ok(candidateCatalog.length >= 500, "the catalog must retain at least 500 source-complete candidate records");

let titleChanges = 0;
let redundantEquipmentSuffixesRemoved = 0;
let primaryMuscleLabels = 0;
let secondaryMuscleLabels = 0;
for (const exercise of catalog) {
  const normalizedTitle = normalizeExerciseTitle(exercise.name, exercise.equipment);
  assert.ok(normalizedTitle, `exercise ${exercise.id} must have a display title`);
  assert.equal(
    normalizeExerciseTitle(normalizedTitle, exercise.equipment),
    normalizedTitle,
    `exercise title normalization must be idempotent for ${exercise.id}`
  );
  if (normalizedTitle !== exercise.name) titleChanges += 1;
  const trailingDescriptor = exercise.name.match(/\s+\(([^()]*)\)\s*$/u)?.[1]?.trim().toLowerCase();
  const normalizedEquipment = String(exercise.equipment || "").trim().toLowerCase();
  if (trailingDescriptor && trailingDescriptor === normalizedEquipment && normalizedTitle !== exercise.name) {
    redundantEquipmentSuffixesRemoved += 1;
  }

  for (const muscle of exercise.primaryMuscles || []) {
    const label = formatMuscleName(muscle);
    assert.match(label, /^\p{Lu}/u, `primary muscle label must be title-cased: ${exercise.id} / ${muscle}`);
    primaryMuscleLabels += 1;
  }
  for (const muscle of exercise.secondaryMuscles || []) {
    const label = formatMuscleName(muscle);
    assert.match(label, /^\p{Lu}/u, `secondary muscle label must be title-cased: ${exercise.id} / ${muscle}`);
    secondaryMuscleLabels += 1;
  }
}

console.log(JSON.stringify({
  result: "passed",
  totalCatalogRecords: catalog.length,
  sourceCompleteCandidates: candidateCatalog.length,
  normalizedExerciseTitles: titleChanges,
  redundantEquipmentSuffixesRemoved,
  primaryMuscleLabelsChecked: primaryMuscleLabels,
  secondaryMuscleLabelsChecked: secondaryMuscleLabels
}, null, 2));
