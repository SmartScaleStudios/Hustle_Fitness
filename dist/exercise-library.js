import { normalizeExerciseTitle, formatMuscleName } from "./exercise-formatting.js";
import { normalizeExerciseInstructions } from "./exercise-instructions.js";
import { getExerciseTrackingConfig } from "./exercise-tracking.js";

let cachedExercises = null;
let loadingPromise = null;

/**
 * Fetch and normalize the exercise catalog only when the user opens the library.
 * A failed request clears the in-flight promise so the UI can offer a retry.
 */
export async function loadExerciseLibrary({ forceReload = false } = {}) {
  if (forceReload) {
    cachedExercises = null;
    loadingPromise = null;
  }
  if (cachedExercises) return cachedExercises;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const response = await fetch(new URL("./data/exercises.json", import.meta.url));
    if (!response.ok) throw new Error(`Exercise catalog could not be loaded (${response.status}).`);
    const catalog = await response.json();
    if (!Array.isArray(catalog)) throw new TypeError("Exercise catalog has an invalid format.");

    // The JSON file is canonical; this adapter shapes verified-complete candidates for the UI.
    cachedExercises = catalog
      .filter(exercise => exercise?.recordStatus === "source_complete_candidate")
      .map(exercise => ({
        id: exercise.id,
        name: normalizeExerciseTitle(exercise.name, exercise.equipment),
        muscle: exercise.primaryMuscles.map(formatMuscleName).join(", "),
        primaryMuscles: exercise.primaryMuscles,
        primaryMuscleLabels: exercise.primaryMuscles.map(formatMuscleName),
        equipment: exercise.equipment,
        type: exercise.mechanic || exercise.category,
        secondary: exercise.secondaryMuscles.map(formatMuscleName).join(", ") || "Not specified by source",
        secondaryMuscleLabels: exercise.secondaryMuscles.map(formatMuscleName),
        instructions: normalizeExerciseInstructions(exercise.instructions),
        trackingConfig: getExerciseTrackingConfig(exercise),
        category: exercise.category,
        level: exercise.level,
        source: exercise.source,
        searchText: `${normalizeExerciseTitle(exercise.name, exercise.equipment)} ${exercise.primaryMuscles.map(formatMuscleName).join(", ")} ${exercise.equipment} ${exercise.mechanic || exercise.category} ${exercise.secondaryMuscles.map(formatMuscleName).join(", ")}`.toLowerCase()
      }));
    return cachedExercises;
  })();

  try {
    return await loadingPromise;
  } catch (error) {
    loadingPromise = null;
    throw error;
  }
}
