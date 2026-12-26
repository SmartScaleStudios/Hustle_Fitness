/**
 * Normalize source exercise instructions into independent, display-ready steps.
 * The catalog normally provides an array, but legacy/string inputs are accepted
 * so the exercise details view never has to serialize and re-parse step data.
 */
export function normalizeExerciseInstructions(source) {
  const entries = Array.isArray(source) ? source : [source];
  return entries
    .flatMap(entry => String(entry ?? "")
      .replace(/\r\n?/g, "\n")
      .replace(/\\n/g, "\n")
      .split(/\n+/))
    .map(line => line.trim())
    .filter(Boolean);
}
