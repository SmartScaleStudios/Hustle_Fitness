const response = await fetch(new URL("./data/exercises.json", import.meta.url));
if (!response.ok) throw new Error(`Exercise catalog could not be loaded (${response.status}).`);
const catalog = await response.json();

// The JSON file is the canonical catalog; this adapter only shapes records for the UI.
export const exerciseLibrary = catalog
  .filter(exercise => exercise.recordStatus === "source_complete_candidate")
  .map(exercise => ({
    id: exercise.id,
    name: exercise.name,
    muscle: exercise.primaryMuscles.join(", "),
    primaryMuscles: exercise.primaryMuscles,
    equipment: exercise.equipment,
    type: exercise.mechanic || exercise.category,
    secondary: exercise.secondaryMuscles.join(", ") || "Not specified by source",
    instructions: exercise.instructions.join("\\n"),
    category: exercise.category,
    level: exercise.level,
    source: exercise.source
  }));
