import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = name => readFile(new URL(`../${name}`, import.meta.url), "utf8");
const [app, html, css, library, store, workouts, sw, server, workflow, featureDocs, databaseDocs, deploymentDocs, reportDocs, historyChart, instructions, tabs] = await Promise.all([
  read("app.js"), read("index.html"), read("styles.css"), read("exercise-library.js"), read("store.js"), read("workouts.js"),
  read("service-worker.js"), read("scripts/serve.mjs"), read(".github/workflows/deploy.yml"),
  read("docs/FEATURES.md"), read("docs/EXERCISE_DATABASE.md"), read("docs/DEPLOYMENT.md"), read("ALL-BATCHES-RELEASE-REPORT.md"), read("history-line-chart.js"),
  read("exercise-instructions.js"), read("exercise-detail-tabs.js")
]);

// Batch 1 — data integrity and unit safety.
assert.match(store, /RECOVERY_KEY/);
assert.match(store, /checkForExternalChanges/);
assert.match(store, /STORAGE_LOCK_NAME/);
assert.match(store, /weightStorageVersion/);

// Batch 2 — routine formatting, explicit dialog cancellation, stable dates, and nested record safety.
assert.match(workouts, /appendRoutineExerciseLine/);
assert.match(app, /routineBuilderDraft/);
assert.match(html, /type="button" id="dialog-close"/);
assert.match(app, /step="any"/);
assert.match(app, /localDateKey\(\)/);
assert.match(store, /Array\.isArray\(workout\.exercises\)/);
assert.match(store, /Array\.isArray\(exercise\.sets\)/);
assert.match(store, /quarantined\.push/);

// Batch 3 — optional catalog loading and PWA shell resilience.
assert.match(library, /export async function loadExerciseLibrary/);
assert.match(app, /ensureExerciseLibraryLoaded/);
assert.match(sw, /event\.waitUntil\(cacheWrite\.catch/);
assert.match(app, /updateCanSafelyReload/);
assert.match(app, /confirm\("A new version of Hustle Fitness is ready/);

// Batch 4 — library responsiveness, modal accessibility, graph focus, and hardening.
assert.match(app, /const LIBRARY_PAGE_SIZE = 60/);
assert.match(app, /setTimeout\(renderExerciseLibrary, 140\)/);
assert.match(library, /searchText:/);
assert.match(css, /\.library-card-main\{position:absolute;inset:0/);
assert.match(app, /appShell\.inert = true/);
assert.match(app, /event\.key === "Escape"/);
assert.match(app, /restorePointFocus/);
assert.doesNotMatch(app, /crypto\.randomUUID\(/);
assert.match(server, /process\.env\.HOST \|\| "127\.0\.0\.1"/);
assert.match(server, /segment\.startsWith\("\."\)/);

// Batch 5 — the Progress screen is a data-backed, selectable SVG line chart.
assert.match(html, /id="progress-strength-chart"/);
for (const period of ["1m", "3m", "6m", "1y", "all"]) assert.match(html, new RegExp(`data-progress-period="${period}"`));
assert.match(app, /function renderProgressChart/);
assert.match(app, /renderHistoryLineChart\(target/);
assert.match(historyChart, /data-line-session-id/);
assert.match(historyChart, /<path d="\$\{linePath\}" class="exercise-history-line-path"\/>/);
assert.match(historyChart, /role="button" tabindex="0" aria-pressed=/);

// Exercise Details preserves each catalog instruction as a structured step and owns its tab interaction.
assert.match(library, /instructions:\s*normalizeExerciseInstructions\(exercise\.instructions\)/);
assert.match(app, /normalizeExerciseInstructions\(exercise\.instructions\)/);
assert.match(app, /bindExerciseDetailTabs\(overlay\)/);
assert.match(instructions, /export function normalizeExerciseInstructions/);
assert.match(tabs, /export function bindExerciseDetailTabs/);
assert.match(sw, /\.\/exercise-instructions\.js/);
assert.match(sw, /\.\/exercise-detail-tabs\.js/);

// Batch 6 — final build and release configuration.
const manifest = JSON.parse(await read("manifest.webmanifest"));
assert.ok(manifest.icons.some(icon => icon.src.endsWith("icon-192.png") && icon.sizes === "192x192"));
assert.ok(manifest.icons.some(icon => icon.src.endsWith("icon-512.png") && icon.sizes === "512x512"));
assert.match(sw, /response\.status >= 500 && cachedShell/);
assert.match(css, /env\(safe-area-inset-top\)/);
assert.match(workflow, /actions\/checkout@[0-9a-f]{40}/);
assert.match(workflow, /actions\/setup-node@[0-9a-f]{40}/);
assert.match(workflow, /actions\/upload-pages-artifact@[0-9a-f]{40}/);
assert.match(workflow, /actions\/deploy-pages@[0-9a-f]{40}/);
assert.match(html, /Content-Security-Policy/);
assert.match(featureDocs, /interactive per-workout.*line chart/i);
assert.match(databaseDocs, /Retained active library candidates: \*\*859\*\*/);
assert.match(databaseDocs, /Retired from active library: \*\*13 records\*\*/);
assert.match(deploymentDocs, /Apply update/);
assert.match(reportDocs, /M13.*Not applicable/i);

console.log("All-batches regression checks passed (H01-H04, M01-M15, L01-L06, U01-U02). M13 is explicitly recorded as not applicable to the planned native-app release.");
