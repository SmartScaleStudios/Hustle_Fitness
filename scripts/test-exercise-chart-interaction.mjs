import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../styles.css", import.meta.url), "utf8");

assert.match(app, /data-history-session-id=.*role="button" tabindex="0"/, "exercise history points must be keyboard-focusable controls");
assert.match(app, /r="13" data-history-session-id/, "exercise history points must have mobile-friendly hit areas");
assert.match(app, /point\.addEventListener\("click"/, "exercise history points must have a direct click handler");
assert.match(app, /point\.addEventListener\("keydown"/, "exercise history points must support keyboard activation");
assert.match(app, /renderExercisePerformanceChart\(screen, screen\.dataset\.historyPeriod \|\| period, point\.dataset\.historySessionId, true\)/, "selecting a point must update the selected session and restore focus");
assert.match(styles, /\.exercise-history-line-point\{fill:transparent;stroke:transparent;[^}]*pointer-events:all/, "the full point hit area must receive pointer input");
assert.match(styles, /\.exercise-history-line-point-visual\.selected/, "the selected data point must have a visible selected state");

console.log("Exercise chart interaction parity tests passed.");

assert.match(app, /r="13" data-progress-session-id/, "Progress points must use the same mobile-friendly hit areas as Exercise Details");
assert.match(app, /point\.addEventListener\("click"[\s\S]*?renderProgressChart\(progressHistoryPeriod, point\.dataset\.progressSessionId, true\)/, "Progress points must have direct click handlers that update the selected session");
assert.match(app, /point\.addEventListener\("keydown"[\s\S]*?renderProgressChart\(progressHistoryPeriod, point\.dataset\.progressSessionId, true\)/, "Progress points must support direct keyboard activation");
assert.match(app, /exercise-history-line-point-visual \${isSelected \? "selected" : ""}/, "Progress graph must use the same separate selected visual marker as Exercise Details");

// Overall Progress must fill its available card width when there are only a few sessions.
const progressChart = app.slice(app.indexOf("function renderProgressChart("), app.indexOf("function renderGoals("));
assert.match(progressChart, /const availableWidth = Math\.max\(320, Math\.floor\(target\.clientWidth \|\| target\.parentElement\?\.clientWidth \|\| 0\)\)/, "Progress chart must measure its available layout width");
assert.match(progressChart, /const chartWidth = Math\.max\(availableWidth, sessions\.length \* 64\)/, "Progress chart must expand to fill the card while preserving horizontal scrolling for long histories");
