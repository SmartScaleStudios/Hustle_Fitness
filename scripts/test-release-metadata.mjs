import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [version, packageJson, lockJson, indexHtml, serviceWorker, readme, formattingModule, distFormattingModule, historyChartModule, distHistoryChartModule, rangeModule, distRangeModule, progressionModule, distProgressionModule, instructionsModule, distInstructionsModule, tabsModule, distTabsModule] = await Promise.all([
  readFile(new URL("../VERSION", import.meta.url), "utf8"),
  readFile(new URL("../package.json", import.meta.url), "utf8").then(JSON.parse),
  readFile(new URL("../package-lock.json", import.meta.url), "utf8").then(JSON.parse),
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../service-worker.js", import.meta.url), "utf8"),
  readFile(new URL("../README.md", import.meta.url), "utf8"),
  readFile(new URL("../exercise-formatting.js", import.meta.url), "utf8"),
  readFile(new URL("../dist/exercise-formatting.js", import.meta.url), "utf8"),
  readFile(new URL("../history-line-chart.js", import.meta.url), "utf8"),
  readFile(new URL("../dist/history-line-chart.js", import.meta.url), "utf8"),
  readFile(new URL("../history-chart-range.js", import.meta.url), "utf8"),
  readFile(new URL("../dist/history-chart-range.js", import.meta.url), "utf8"),
  readFile(new URL("../progression-history.js", import.meta.url), "utf8"),
  readFile(new URL("../dist/progression-history.js", import.meta.url), "utf8"),
  readFile(new URL("../exercise-instructions.js", import.meta.url), "utf8"),
  readFile(new URL("../dist/exercise-instructions.js", import.meta.url), "utf8"),
  readFile(new URL("../exercise-detail-tabs.js", import.meta.url), "utf8"),
  readFile(new URL("../dist/exercise-detail-tabs.js", import.meta.url), "utf8")
]);

const expected = "0.12.20"
assert.equal(version.trim(), expected, "VERSION must match the release");
assert.equal(packageJson.version, expected, "package.json must match the release");
assert.equal(lockJson.version, expected, "package-lock.json must match the release");
assert.equal(lockJson.packages?.[""]?.version, expected, "lockfile root package must match the release");
assert.match(indexHtml, new RegExp(`<strong>${expected.replaceAll(".", "\\.")}</strong>`), "the in-app version must match the release");
assert.match(serviceWorker, new RegExp(`hustle-fitness-shell-v${expected.replaceAll(".", "\\.")}`), "the service-worker cache must be versioned for this release");
assert.match(readme, new RegExp(`PWA v${expected.replaceAll(".", "\\.")}`), "README release heading must match");
assert.match(serviceWorker, /\.\/exercise-tracking\.js/, "service worker must cache the exercise tracking foundation");
assert.match(serviceWorker, /\.\/exercise-formatting\.js/, "service worker must cache the shared formatting module");
assert.match(serviceWorker, /\.\/history-line-chart\.js/, "service worker must cache the shared line-chart module");
assert.match(serviceWorker, /\.\/history-chart-range\.js/, "service worker must cache the shared relative-date range module");
assert.match(serviceWorker, /\.\/progression-history\.js/, "service worker must cache shared daily progression aggregation");
assert.match(serviceWorker, /\.\/exercise-instructions\.js/, "service worker must cache instruction normalization");
assert.match(serviceWorker, /\.\/exercise-detail-tabs\.js/, "service worker must cache local exercise tab handling");
assert.match(historyChartModule, /export function renderHistoryLineChart/);
assert.ok(distHistoryChartModule.length > 0, "production build must include the shared line-chart module");
assert.match(rangeModule, /export function getHistoryChartView/);
assert.ok(distRangeModule.length > 0, "production build must include the shared relative-date range module");
assert.match(progressionModule, /export function aggregateDailyProgression/);
assert.ok(distProgressionModule.length > 0, "production build must include shared daily progression aggregation");
assert.match(instructionsModule, /export function normalizeExerciseInstructions/);
assert.ok(distInstructionsModule.length > 0, "production build must include exercise instruction normalization");
assert.match(tabsModule, /export function bindExerciseDetailTabs/);
assert.ok(distTabsModule.length > 0, "production build must include local exercise detail tabs");
assert.match(indexHtml, new RegExp(`<strong>${expected.replaceAll(".", "\\.")}</strong>`), "the root app must display the current release version");
assert.ok((await readFile(new URL("../dist/exercise-tracking.js", import.meta.url), "utf8")).length > 0, "production build must include the exercise tracking module");
assert.match(await readFile(new URL("../dist/app.js", import.meta.url), "utf8"), /exercise-formatting\.js/, "the production app must import the formatting module");
assert.match(await readFile(new URL("../dist/app.js", import.meta.url), "utf8"), /history-line-chart\.js/, "the production app must import the shared line chart module");
assert.match(await readFile(new URL("../dist/app.js", import.meta.url), "utf8"), /history-chart-range\.js/, "the production app must import the shared relative-date range module");
assert.match(await readFile(new URL("../dist/app.js", import.meta.url), "utf8"), /progression-history\.js/, "the production app must import shared daily progression aggregation");
assert.match(await readFile(new URL("../dist/app.js", import.meta.url), "utf8"), /exercise-instructions\.js/, "the production app must import instruction normalization");
assert.match(await readFile(new URL("../dist/app.js", import.meta.url), "utf8"), /exercise-detail-tabs\.js/, "the production app must import local exercise tab handling");
assert.match(formattingModule, /export function normalizeExerciseTitle/, "the source formatting helper must be present");
assert.ok(distFormattingModule.length > 0, "the production build must include the formatting module");
assert.match(indexHtml, /Content-Security-Policy/, "the release must declare a restrictive script policy");
assert.match(indexHtml, /id="apply-update-button"/, "the update must require an explicit safe apply action");
assert.match(serviceWorker, /icon-192\.png/);
assert.match(serviceWorker, /icon-512\.png/);

console.log(`Release metadata tests passed (${expected}).`);
