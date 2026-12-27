import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const catalog = JSON.parse(await readFile(new URL("../data/exercises.json", import.meta.url), "utf8"));
const audit = JSON.parse(await readFile(new URL("../data/exercise-cleanup-audit.json", import.meta.url), "utf8"));
const inventory = JSON.parse(await readFile(new URL("../data/catalog-inventory.json", import.meta.url), "utf8"));
const active = catalog.filter(x => x.recordStatus === "source_complete_candidate");
const retired = catalog.filter(x => x.recordStatus === "retired_redundant");
const incomplete = catalog.filter(x => x.recordStatus !== "source_complete_candidate" && x.recordStatus !== "retired_redundant");
const byId = new Map(catalog.map(x => [x.id, x]));
const activeIds = new Set(active.map(x => x.id));

assert.equal(catalog.length, 887, "all original source records must remain archived");
assert.equal(active.length, 859, "the active library should contain the 859 retained candidates");
assert.equal(retired.length, 13, "only the 13 approved high-confidence duplicates should be retired");
assert.equal(incomplete.length, 15, "the pre-existing incomplete records must remain unchanged");
assert.equal(audit.originalLibraryExerciseCount, 872);
assert.equal(audit.recommendedRemovalCount, 13);
assert.equal(audit.retainedLibraryExerciseCount, 859);
assert.equal(audit.removedFromActiveLibrary.length, 13);
assert.equal(inventory.sourceRecordCount, 887);
assert.equal(inventory.sourceCompleteCandidates, 859);
assert.equal(inventory.originalSourceCompleteCandidates, 872);
assert.equal(inventory.retiredRedundantRecords, 13);
assert.equal(inventory.completeInstructionRecords, 872);
assert.ok(audit.manualReview.length >= 25, "ambiguous groups should be retained and explicitly documented for review");

const normalizedActiveNames = active.map(x => x.name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim());
assert.equal(new Set(normalizedActiveNames).size, active.length, "active catalog names should remain unique");
assert.equal(new Set(catalog.map(x => x.id)).size, catalog.length, "all source IDs must remain unique");

for (const row of retired) {
  assert.ok(row.id && row.name && row.source?.sourceId, `${row.name} must retain original source identity`);
  assert.ok(Array.isArray(row.instructions) && row.instructions.length >= 2, `${row.name} must retain its original instructions`);
  assert.equal(row.recordStatus, "retired_redundant");
  const targets = row.retirement?.consolidatedIntoIds || [row.retirement?.consolidatedIntoId];
  assert.ok(targets.length > 0 && targets.every(id => activeIds.has(id)), `${row.name} must link to active canonical exercises`);
  assert.ok(row.retirement?.reason, `${row.name} must have an audit reason`);
}
for (const renamed of audit.renamedStandardEntries) {
  const record = byId.get(renamed.id);
  assert.equal(record.name, renamed.newName);
  assert.equal(record.source.originalName, renamed.oldName, "original source label must be preserved as provenance");
}

// The user's explicit equipment-diversity rule must remain true after cleanup.
for (const name of ["Barbell Bench Press", "Dumbbell Bench Press", "Smith Machine Bench Press"]) {
  assert.ok(active.some(x => x.name === name), `${name} must remain independently available`);
}
// Retain machine, isolation, rehabilitation, and beginner-friendly exercise choices.
for (const name of ["Machine Bicep Curl", "External Rotation with Band", "External Rotation with Cable", "Thigh Adductor", "Seated Leg Curl", "3/4 Sit-Up"]) {
  assert.ok(active.some(x => x.name === name), `${name} must remain in the active catalog`);
}

// Exercise-library adapter must filter retired rows while continuing to expose all active records.
const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = async () => ({ ok: true, json: async () => catalog });
  const { loadExerciseLibrary } = await import("../exercise-library.js?cleanup-test");
  const library = await loadExerciseLibrary({ forceReload: true });
  assert.equal(library.length, 859);
  assert.ok(library.some(x => x.name === "Barbell Bench Press"));
  assert.ok(!library.some(x => x.id === "yuhonas-Wide-Grip_Barbell_Bench_Press"));
  assert.ok(library.some(x => x.id === "yuhonas-Stairmaster"));
  assert.ok(!library.some(x => x.id === "yuhonas-Step_Mill"));
} finally {
  globalThis.fetch = originalFetch;
}

console.log("Exercise cleanup audit tests passed (887 source rows, 859 active, 13 retired, 15 incomplete; source IDs and metadata retained).");
