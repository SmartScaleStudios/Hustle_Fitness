import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const catalog = JSON.parse(await readFile(new URL("../data/exercises.json", import.meta.url), "utf8"));
const required = ["id","name","primaryMuscles","equipment","category","instructions","source"];
const ids = new Set();
const names = new Map();
const incomplete = [];
for (const exercise of catalog) {
  const issues = [];
  for (const field of required) {
    const value = exercise[field];
    if (value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0)) issues.push(`missing_${field}`);
  }
  if (!Array.isArray(exercise.instructions) || exercise.instructions.length < 2) issues.push("insufficient_instructions");
  if (ids.has(exercise.id)) issues.push("duplicate_id");
  ids.add(exercise.id);
  const normalized = exercise.name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (names.has(normalized)) issues.push(`duplicate_name_of_${names.get(normalized)}`);
  else names.set(normalized, exercise.id);
  if (issues.length) incomplete.push({ id: exercise.id, name: exercise.name, issues });
}
const inventory = {
  sourceRecordCount: catalog.length,
  sourceCompleteCandidates: catalog.filter(x => x.recordStatus === "source_complete_candidate").length,
  strictExpertVerifiedCount: 0,
  incompleteRecords: incomplete.length,
  duplicateIds: catalog.length - ids.size,
  duplicateNormalizedNames: catalog.length - names.size,
  note: "Structural validation only. Expert verification must be recorded separately before an exercise counts toward the 500 verified-exercise release gate."
};
await writeFile(new URL("../data/validation-latest.json", import.meta.url), JSON.stringify({ inventory, incomplete }, null, 2) + "\n");
console.log(JSON.stringify(inventory, null, 2));
if (inventory.sourceCompleteCandidates < 500) process.exitCode = 1;
