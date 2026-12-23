import { normalizeExerciseTitle, formatMuscleName } from "./exercise-formatting.js";

const response = await fetch(new URL("./data/exercises.json", import.meta.url));
if (!response.ok) throw new Error(`Exercise catalog could not be loaded (${response.status}).`);
const catalog = await response.json();

// The JSON file is the canonical catalog; this adapter only shapes records for the UI.
export const exerciseLibrary = catalog
  .filter(exercise => exercise.recordStatus === "source_complete_candidate")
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
    instructions: exercise.instructions.join("\\n"),
    category: exercise.category,
    level: exercise.level,
    source: exercise.source
  }));
