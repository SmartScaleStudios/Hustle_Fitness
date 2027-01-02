import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const renderer = await readFile(new URL("../history-line-chart.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../styles.css", import.meta.url), "utf8");

assert.match(app, /import \{ renderHistoryLineChart \} from "\.\/history-line-chart\.js"/);
assert.match(app, /import \{ getHistoryChartView \} from "\.\/history-chart-range\.js"/);
const exerciseChart = app.slice(app.indexOf("function renderExercisePerformanceChart("), app.indexOf("function renderHome()"));
const progressChart = app.slice(app.indexOf("function renderProgressChart("), app.indexOf("function renderGoals()"));
assert.match(exerciseChart, /renderHistoryLineChart\(target/);
assert.match(progressChart, /renderHistoryLineChart\(target/);
assert.match(exerciseChart, /getHistoryChartView\(performance\.sessions, period, now\)/, "Exercise Details must use the shared relative-date filter calculation");
assert.match(progressChart, /getHistoryChartView\(history, period, now\)/, "Progress must use the same relative-date filter calculation");
assert.match(exerciseChart, /restorePointFocus,\s*dateAxis\s*\}/, "Exercise Details must pass the shared date domain to the shared chart renderer");
assert.match(progressChart, /restorePointFocus,\s*dateAxis\s*\}/, "Progress must pass the same date domain to the shared chart renderer");
assert.match(renderer, /r="13" data-chart-x="[^"]+" data-line-session-id=/, "all charts must use the same large point hit areas");
assert.match(renderer, /role="button" tabindex="0" aria-pressed=/, "all graph points must be keyboard-focusable controls");
assert.match(renderer, /point\.addEventListener\("click"/);
assert.match(renderer, /point\.addEventListener\("keydown"/);
assert.match(renderer, /addEventListener\("pointerdown"/);
assert.match(renderer, /addEventListener\("pointermove"/);
assert.match(renderer, /addEventListener\("pointerup"/);
assert.match(renderer, /data-line-indicator/, "the selected point must have a matching vertical indicator");
assert.match(renderer, /exercise-history-line-interaction-surface/, "the full plot area must be touchable, including blank space between points");
assert.match(styles, /\.exercise-history-line-interaction-surface\{fill:transparent;pointer-events:all\}/, "the transparent plot surface must receive pointer input without changing the chart appearance");
assert.match(styles, /\.exercise-history-line-svg\{[^}]*touch-action:pan-y/, "vertical page scrolling must remain available from within the chart");
assert.match(renderer, /onSelect\?\.\(point\.dataset\.lineSessionId\)/, "both graphs must use the same selection callback path");
assert.match(renderer, /exercise-history-line-point-visual \$\{isSelected \? "selected" : ""\}/, "both graphs must use the same selected marker");
assert.match(styles, /\.exercise-history-line-chart-scroll\{[^}]*overflow:hidden/, "shared graph frame must fit the available width without a horizontal scrollbar");
assert.match(styles, /\.exercise-history-line-svg\{[^}]*width:100%/, "shared SVG must scale to its chart container");
assert.doesNotMatch(styles, /\.progress-line-chart-svg/, "there must not be a separate Progress-only SVG sizing rule");
assert.doesNotMatch(app, /data-(?:history|progress)-session-id/, "the old chart-specific point event wiring must be removed");

console.log("Shared Exercise Details / Progress chart parity checks passed.");
