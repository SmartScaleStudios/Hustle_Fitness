import { isValidTrackingConfig } from "../exercise-tracking.js";
import { readFile, writeFile } from "node:fs/promises";

const catalog = JSON.parse(await readFile(new URL("../data/exercises.json", import.meta.url), "utf8"));
const audit = JSON.parse(await readFile(new URL("../data/exercise-cleanup-audit.json", import.meta.url), "utf8"));
const required = ["id","name","primaryMuscles","equipment","category","instructions","source"];
const ids = new Set();
const names = new Map();
const incomplete = [];
const trackingConfigurationIssues = [];
for (const exercise of catalog) {
  if (!isValidTrackingConfig(exercise.trackingConfig)) {
    trackingConfigurationIssues.push({ id: exercise.id, name: exercise.name, issue: "invalid_tracking_config" });
  }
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
const active = catalog.filter(x => x.recordStatus === "source_complete_candidate");
const retired = catalog.filter(x => x.recordStatus === "retired_redundant");
const sourceCompleteIncludingRetired = active.length + retired.length;
const activeIds = new Set(active.map(x => x.id));
const retirementLinkIssues = [];
for (const exercise of retired) {
  const retirement = exercise.retirement;
  if (!retirement || retirement.decision !== "consolidated") {
    retirementLinkIssues.push({ id: exercise.id, issue: "missing_retirement_decision" });
    continue;
  }
  const targetIds = retirement.consolidatedIntoIds || [retirement.consolidatedIntoId];
  if (!targetIds.length || targetIds.some(id => !activeIds.has(id))) {
    retirementLinkIssues.push({ id: exercise.id, issue: "invalid_or_inactive_canonical_target", targetIds });
  }
}
const inventory = {
  sourceRecordCount: catalog.length,
  originalSourceCompleteCandidates: sourceCompleteIncludingRetired,
  sourceCompleteCandidates: active.length,
  retiredRedundantRecords: retired.length,
  strictExpertVerifiedCount: 0,
  incompleteRecords: incomplete.length,
  duplicateIds: catalog.length - ids.size,
  duplicateNormalizedNames: catalog.length - names.size,
  retirementLinkIssues: retirementLinkIssues.length,
  trackingConfiguredRecords: catalog.length - trackingConfigurationIssues.length,
  trackingConfigurationIssues: trackingConfigurationIssues.length
};
await writeFile(new URL("../data/validation-latest.json", import.meta.url), JSON.stringify({ inventory, incomplete, retirementLinkIssues, trackingConfigurationIssues }, null, 2) + "\n");
console.log(JSON.stringify(inventory, null, 2));
if (inventory.sourceCompleteCandidates < 500 || incomplete.length !== 15 || inventory.sourceRecordCount !== 887 || sourceCompleteIncludingRetired !== 872 || retired.length !== audit.recommendedRemovalCount || retirementLinkIssues.length || trackingConfigurationIssues.length) process.exitCode = 1;
