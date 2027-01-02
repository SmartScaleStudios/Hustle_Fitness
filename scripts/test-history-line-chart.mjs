import assert from "node:assert/strict";
import { renderHistoryLineChart } from "../history-line-chart.js";

class FakePoint {
  constructor(id, selected, x, y, description) {
    this.dataset = { lineSessionId: id };
    this.selected = selected;
    this.x = Number(x);
    this.y = Number(y);
    this.attributes = { "aria-pressed": String(selected), "aria-label": description };
    this.listeners = new Map();
    this.focused = false;
    this.title = { textContent: description };
  }
  addEventListener(type, callback) { this.listeners.set(type, callback); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  querySelector(selector) { return selector === "title" ? this.title : null; }
  setPointerCapture(pointerId) { this.capturedPointerId = pointerId; }
  releasePointerCapture(pointerId) { this.releasedPointerId = pointerId; }
  focus(options) { this.focused = true; this.focusOptions = options; }
}

class FakeVisual {
  constructor(id, x, y, radius, selected) {
    this.dataset = { linePointVisualId: id };
    this.attributes = { r: String(radius) };
    this.selected = selected;
    this.classList = { toggle: (name, force) => { if (name === "selected") this.selected = force; } };
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
}

class FakeIndicator {
  constructor(x, visibility = "hidden") { this.attributes = { x1: String(x), x2: String(x), visibility }; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
}

class FakeSvg {
  constructor(width, height, points, visuals, indicator) {
    this.width = width;
    this.height = height;
    this.points = points;
    this.visuals = visuals;
    this.indicator = indicator;
    this.listeners = new Map();
  }
  addEventListener(type, callback, options) { this.listeners.set(type, { callback, options }); }
  querySelectorAll(selector) {
    if (selector === "[data-line-session-id]") return this.points;
    if (selector === "[data-line-point-visual-id]") return this.visuals;
    return [];
  }
  querySelector(selector) { return selector === "[data-line-indicator]" ? this.indicator : null; }
  getBoundingClientRect() { return { left: 0, top: 0, width: this.width, height: this.height, bottom: this.height }; }
  setPointerCapture(pointerId) { this.capturedPointerId = pointerId; }
  releasePointerCapture(pointerId) { this.releasedPointerId = pointerId; }
  dispatch(type, event) {
    const listener = this.listeners.get(type);
    assert.ok(listener, `expected ${type} listener to be registered`);
    listener.callback(event);
  }
}

class FakeDetails {
  constructor(html) { this.innerHTML = html; }
}

class FakeTarget {
  constructor(width) {
    this.clientWidth = width;
    this.parentElement = { clientWidth: width };
    this.points = [];
    this.visuals = [];
    this.html = "";
    this.svg = null;
    this.details = new FakeDetails("");
  }
  set innerHTML(html) {
    this.html = html;
    const pointPattern = /<circle class="exercise-history-line-point" cx="([0-9.]+)" cy="([0-9.]+)" r="13" data-chart-x="([0-9.]+)" data-line-session-id="([^"]+)" role="button" tabindex="0" aria-pressed="(true|false)" aria-label="([^"]*)"><title>(.*?)<\/title><\/circle>/g;
    this.points = [...html.matchAll(pointPattern)].map(match => new FakePoint(match[4], match[5] === "true", match[1], match[2], match[6]));
    const visualPattern = /<circle class="exercise-history-line-point-visual ([^"]*)" data-line-point-visual-id="([^"]+)" cx="([0-9.]+)" cy="([0-9.]+)" r="([0-9.]+)"/g;
    this.visuals = [...html.matchAll(visualPattern)].map(match => new FakeVisual(match[2], match[3], match[4], match[5], match[1].includes("selected")));
    const indicatorMatch = html.match(/data-line-indicator visibility="(hidden|visible)" x1="([0-9.]+)"/);
    const indicator = new FakeIndicator(indicatorMatch?.[2] || 0, indicatorMatch?.[1] || "hidden");
    const viewBoxMatch = html.match(/<svg class="exercise-history-line-svg" viewBox="0 0 ([0-9.]+) ([0-9.]+)"/);
    this.svg = new FakeSvg(Number(viewBoxMatch?.[1] || width), Number(viewBoxMatch?.[2] || 180), this.points, this.visuals, indicator);
    const detailMatch = html.match(/<div class="exercise-history-selected" aria-live="polite">([\s\S]*?)<\/div>/);
    this.details = new FakeDetails(detailMatch?.[1] || "");
  }
  querySelectorAll(selector) {
    assert.equal(selector, "[data-line-session-id]");
    return this.points;
  }
  querySelector(selector) {
    if (selector === ".exercise-history-line-svg") return this.svg;
    if (selector === ".exercise-history-selected") return this.details;
    if (selector === '[data-line-session-id][aria-pressed="true"]') return this.points.find(point => point.attributes["aria-pressed"] === "true") || null;
    throw new Error(`Unexpected selector: ${selector}`);
  }
}

const sessions = [
  { id: "session-1", date: new Date("2026-12-20T12:00:00"), chartValue: 120, reps: 10 },
  { id: "session-2", date: new Date("2026-12-22T12:00:00"), chartValue: 150, reps: 8 },
  { id: "session-3", date: new Date("2026-12-23T12:00:00"), chartValue: 180, reps: 6 }
];
const target = new FakeTarget(832);
const selectedIds = [];
renderHistoryLineChart(target, {
  sessions,
  selectedSessionId: "session-2",
  axisTitle: "Weight (lb)",
  ariaLabel: "Exercise strength progression",
  formatValue: value => Math.round(value).toLocaleString("en-US"),
  pointDescription: session => `${session.date.toDateString()}: ${session.chartValue} lb, ${session.reps} reps`,
  selectedDetails: session => [
    { label: "SESSION DATE", value: session.date.toDateString() },
    { label: "HEAVIEST SET", value: `${session.chartValue} lb × ${session.reps} reps` }
  ],
  onSelect: id => selectedIds.push(id),
  restorePointFocus: true
});

assert.match(target.html, /viewBox="0 0 794 180"/, "SVG viewBox should use the available content width after the y-axis gutter");
assert.equal((target.html.match(/data-line-session-id=/g) || []).length, 3, "every session must be plotted");
assert.match(target.html, /exercise-history-line-path/);
assert.match(target.html, /exercise-history-line-point-visual selected/);
assert.match(target.html, /exercise-history-selected/);
assert.equal(target.svg.indicator.attributes.visibility, "hidden", "the vertical guide must start hidden when no pointer is active");
assert.doesNotMatch(target.html, /overflow-x|scrollbar/);
assert.equal(target.points.length, 3);
assert.equal(target.points[1].focused, true, "the selected point should regain focus after rendering");
assert.deepEqual(target.points[1].focusOptions, { preventScroll: true });

let prevented = false;
let stopped = false;
target.points[0].listeners.get("click")({
  preventDefault() { prevented = true; },
  stopPropagation() { stopped = true; }
});
assert.equal(prevented, true);
assert.equal(stopped, true);
assert.deepEqual(selectedIds, ["session-1"], "mouse/touch selection should pass the selected session id to the caller");

target.points[2].listeners.get("keydown")({
  key: "Enter",
  preventDefault() { prevented = true; },
  stopPropagation() { stopped = true; }
});
assert.deepEqual(selectedIds, ["session-1", "session-3"], "keyboard activation should use the same selection callback");

// Touch drag starts anywhere inside the plot, updates selection/details live,
// follows the dot with a vertical indicator, and commits once on release.
const pointerEvent = (pointerId, clientX, clientY, target) => ({
  pointerId, pointerType: "touch", isPrimary: true, button: 0,
  clientX, clientY, target,
  preventDefault() {}, stopPropagation() {}
});
const svg = target.svg;
svg.dispatch("pointerdown", pointerEvent(7, 200, 70, svg));
assert.equal(svg.indicator.attributes.visibility, "visible", "pressing inside the chart should show the vertical guide");
assert.equal(svg.indicator.attributes.x1, String(target.points[0].x), "the guide must immediately align with the nearest point under the initial press, before any drag movement");
assert.equal(svg.indicator.attributes.x2, String(target.points[0].x), "both guide endpoints must use the initial press point");
assert.equal(selectedIds.length, 2, "pointerdown alone should not commit a selection");
svg.dispatch("pointermove", pointerEvent(7, 760, 70, svg));
assert.equal(target.points[2].attributes["aria-pressed"], "true", "dragging should highlight the nearest point before release");
assert.equal(target.visuals[2].selected, true, "the selected marker should receive its visual highlight during dragging");
assert.equal(svg.indicator.attributes.x1, String(target.points[2].x), "the vertical indicator should track the selected dot during drag");
assert.equal(svg.indicator.attributes.x2, String(target.points[2].x), "the vertical indicator should remain aligned at both endpoints during drag");
assert.match(target.details.innerHTML, /180 lb/, "the displayed metric details should update continuously during drag");
svg.dispatch("pointerup", pointerEvent(7, 760, 70, svg));
// A tap (without horizontal movement) must not leave the temporary guide visible.
const tapTarget = new FakeTarget(832);
renderHistoryLineChart(tapTarget, {
  sessions,
  selectedSessionId: "session-1",
  axisTitle: "Weight (lb)",
  ariaLabel: "Tap selection chart",
  pointDescription: session => `${session.chartValue} lb`,
  selectedDetails: session => [{ label: "WEIGHT", value: `${session.chartValue} lb` }],
  onSelect: () => {}
});
const tapEvent = { pointerId: 11, pointerType: "touch", isPrimary: true, button: 0, clientX: 180, clientY: 70, target: tapTarget.svg };
tapTarget.svg.dispatch("pointerdown", tapEvent);
assert.equal(tapTarget.svg.indicator.attributes.visibility, "visible", "a pressed pointer should temporarily show the guide");
tapTarget.svg.dispatch("pointerup", tapEvent);
assert.equal(tapTarget.svg.indicator.attributes.visibility, "hidden", "a tap release must hide the guide");

const directPointTarget = new FakeTarget(832);
renderHistoryLineChart(directPointTarget, {
  sessions,
  selectedSessionId: "session-1",
  axisTitle: "Weight (lb)",
  ariaLabel: "Direct point press positioning",
  pointDescription: session => `${session.chartValue} lb`,
  selectedDetails: session => [{ label: "WEIGHT", value: `${session.chartValue} lb` }],
  onSelect: () => {}
});
const secondPoint = directPointTarget.points[1];
directPointTarget.svg.dispatch("pointerdown", {
  pointerId: 12, pointerType: "touch", isPrimary: true, button: 0,
  clientX: secondPoint.x, clientY: secondPoint.y, target: secondPoint
});
assert.equal(directPointTarget.svg.indicator.attributes.visibility, "visible", "pressing a non-selected data point should immediately show the guide");
assert.equal(directPointTarget.svg.indicator.attributes.x1, String(secondPoint.x), "pressing directly on a dot should place the guide on that dot immediately");
assert.equal(directPointTarget.svg.indicator.attributes.x2, String(secondPoint.x), "the full guide should align with a directly pressed dot");

assert.deepEqual(selectedIds, ["session-1", "session-3", "session-3"], "the last dragged point should be committed once on release");
assert.equal(target.points[2].attributes["aria-pressed"], "true", "the selected point should remain highlighted after release");
assert.equal(svg.indicator.attributes.visibility, "hidden", "the vertical guide must hide after release while the selected point remains highlighted");
assert.match(target.details.innerHTML, /180 lb/, "the selected metric details must remain visible after release");
let dragClickPrevented = false;
let dragClickStopped = false;
svg.listeners.get("click").callback({
  preventDefault() { dragClickPrevented = true; },
  stopPropagation() { dragClickStopped = true; }
});
assert.equal(dragClickPrevented, true, "the synthetic click after a drag should be suppressed");
assert.equal(dragClickStopped, true, "a drag should not trigger a second point-click selection");

// Desktop mouse dragging uses the same nearest-point behavior.
const mouseTarget = new FakeTarget(832);
const mouseSelections = [];
renderHistoryLineChart(mouseTarget, {
  sessions,
  selectedSessionId: "session-1",
  axisTitle: "Weight (lb)",
  ariaLabel: "Desktop progression chart",
  pointDescription: session => `${session.date.toDateString()}: ${session.chartValue} lb`,
  selectedDetails: session => [{ label: "WEIGHT", value: `${session.chartValue} lb` }],
  onSelect: id => mouseSelections.push(id)
});
const mouseEvent = (pointerId, clientX, clientY) => ({
  pointerId, pointerType: "mouse", isPrimary: true, button: 0,
  clientX, clientY, target: mouseTarget.svg,
  preventDefault() {}, stopPropagation() {}
});
mouseTarget.svg.dispatch("pointerdown", mouseEvent(3, 60, 70));
mouseTarget.svg.dispatch("pointermove", mouseEvent(3, 420, 70));
assert.equal(mouseTarget.points[1].attributes["aria-pressed"], "true", "mouse dragging should select the closest horizontal point");
mouseTarget.svg.dispatch("pointerup", mouseEvent(3, 420, 70));
assert.deepEqual(mouseSelections, ["session-2"], "desktop mouse drag should commit its final selection");

// A gesture that begins outside the plot must not capture or block normal scrolling.
const outsideTarget = new FakeTarget(832);
renderHistoryLineChart(outsideTarget, {
  sessions,
  selectedSessionId: "session-1",
  axisTitle: "Weight (lb)",
  ariaLabel: "Outside plot guard",
  pointDescription: session => String(session.chartValue),
  selectedDetails: () => [],
  onSelect() {}
});
outsideTarget.svg.dispatch("pointerdown", {
  pointerId: 1, pointerType: "touch", isPrimary: true, button: 0,
  clientX: 60, clientY: 4, target: outsideTarget.svg
});
assert.equal(outsideTarget.svg.capturedPointerId, undefined, "a touch beginning outside the plot should not capture the pointer");

// Predominantly vertical finger movement must not become a chart drag, allowing
// the browser's pan-y gesture to scroll the surrounding page.
const scrollTarget = new FakeTarget(832);
const scrollSelections = [];
renderHistoryLineChart(scrollTarget, {
  sessions,
  selectedSessionId: "session-1",
  axisTitle: "Weight (lb)",
  ariaLabel: "Vertical scroll behavior",
  pointDescription: session => String(session.chartValue),
  selectedDetails: () => [],
  onSelect: id => scrollSelections.push(id)
});
const scrollEvent = (pointerId, clientX, clientY) => ({
  pointerId, pointerType: "touch", isPrimary: true, button: 0,
  clientX, clientY, target: scrollTarget.svg
});
scrollTarget.svg.dispatch("pointerdown", scrollEvent(9, 100, 70));
assert.equal(scrollTarget.svg.indicator.attributes.visibility, "visible", "the guide should show while the touch pointer is held");
scrollTarget.svg.dispatch("pointermove", scrollEvent(9, 104, 135));
scrollTarget.svg.dispatch("pointercancel", scrollEvent(9, 104, 135));
assert.equal(scrollTarget.svg.indicator.attributes.visibility, "hidden", "the guide must also hide when a touch gesture is cancelled for scrolling");
assert.deepEqual(scrollSelections, [], "a vertical scroll gesture must not select a different chart point");
assert.equal(scrollTarget.points[0].attributes["aria-pressed"], "true", "vertical scrolling should leave the selected chart point unchanged");

// A single session remains centered, with a valid line and selectable point.
const onePointTarget = new FakeTarget(360);
renderHistoryLineChart(onePointTarget, {
  sessions: [sessions[0]],
  selectedSessionId: sessions[0].id,
  axisTitle: "Training volume (lb × reps)",
  ariaLabel: "Overall training volume progression",
  pointDescription: session => String(session.chartValue),
  selectedDetails: session => [{ label: "SESSION DATE", value: session.date.toDateString() }],
  onSelect() {}
});
assert.equal(onePointTarget.points.length, 1);
assert.match(onePointTarget.html, /viewBox="0 0 322 180"/);

console.log("Shared history line-chart rendering and interaction tests passed.");

// Progress uses calendar-aligned X-axis ticks for each selected timeframe.
function renderWithDateAxis(period, start, end, axisSessions) {
  const axisTarget = new FakeTarget(832);
  renderHistoryLineChart(axisTarget, {
    sessions: axisSessions,
    selectedSessionId: axisSessions.at(-1).id,
    axisTitle: "Training volume (lb × reps)",
    ariaLabel: "Completed training volume for each workout session",
    pointDescription: session => `${session.date.toDateString()}: ${session.chartValue}`,
    selectedDetails: session => [{ label: "SESSION DATE", value: session.date.toDateString() }],
    onSelect() {},
    dateAxis: { period, start, end }
  });
  const ticks = [...axisTarget.html.matchAll(/<time class="([^"]*)" datetime="([^"]*)" style="left:([0-9.]+)%">([^<]+)<\/time>/g)]
    .map(match => ({ className: match[1], date: match[2], position: Number(match[3]), label: match[4] }));
  const plottedPoints = [...axisTarget.html.matchAll(/<circle class="exercise-history-line-point" cx="([0-9.]+)" cy="([0-9.]+)"[^>]*data-line-session-id="([^"]+)"/g)]
    .map(match => ({ x: Number(match[1]), y: Number(match[2]), id: match[3] }));
  return { target: axisTarget, ticks, plottedPoints };
}

const progressSessions = [
  { id: "same-day-am", date: new Date(2026, 6, 15, 9, 0), timestamp: new Date(2026, 6, 15, 9, 0).getTime(), chartValue: 100 },
  { id: "same-day-pm", date: new Date(2026, 6, 15, 18, 0), timestamp: new Date(2026, 6, 15, 18, 0).getTime(), chartValue: 160 },
  { id: "later-session", date: new Date(2026, 11, 22, 12, 0), timestamp: new Date(2026, 11, 22, 12, 0).getTime(), chartValue: 220 },
  { id: "latest-session", date: new Date(2026, 11, 23, 12, 0), timestamp: new Date(2026, 11, 23, 12, 0).getTime(), chartValue: 260 }
];

const oneMonthAxis = renderWithDateAxis(
  "1m", new Date(2026, 10, 23, 12), new Date(2026, 11, 23, 12), progressSessions.slice(2)
);
assert.equal(oneMonthAxis.ticks.length, 5, "1M should use weekly date ticks across the selected month");
assert.ok(oneMonthAxis.ticks.every(tick => /[A-Za-z]{3} \d{1,2}/.test(tick.label)), "1M tick labels should include month and day");

const threeMonthAxis = renderWithDateAxis(
  "3m", new Date(2026, 8, 23, 12), new Date(2026, 11, 23, 12), progressSessions
);
assert.equal(threeMonthAxis.ticks.length, 3, "3M should use monthly ticks instead of labeling every workout");
assert.deepEqual(threeMonthAxis.ticks.map(tick => tick.label), ["Oct", "Nov", "Dec"]);

const sixMonthAxis = renderWithDateAxis(
  "6m", new Date(2026, 5, 23, 12), new Date(2026, 11, 23, 12), progressSessions
);
assert.deepEqual(sixMonthAxis.ticks.map(tick => tick.label), ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], "6M should display one month label per month");
assert.equal(new Set(sixMonthAxis.ticks.map(tick => tick.label)).size, sixMonthAxis.ticks.length, "6M axis labels must be unique");
assert.equal(sixMonthAxis.plottedPoints.length, progressSessions.length, "multiple workouts on the same day must remain separate data points");
assert.notEqual(sixMonthAxis.plottedPoints[0].x, sixMonthAxis.plottedPoints[1].x, "same-day workouts with distinct timestamps should retain their actual time order");
assert.ok(sixMonthAxis.ticks.every((tick, index, all) => index === 0 || tick.position > all[index - 1].position), "month ticks should be positioned in chronological order");

const oneYearAxis = renderWithDateAxis(
  "1y", new Date(2025, 11, 23, 12), new Date(2026, 11, 23, 12), progressSessions
);
assert.equal(oneYearAxis.ticks.length, 4, "1Y should use quarterly markers to keep the axis readable");
assert.deepEqual(oneYearAxis.ticks.map(tick => tick.label), ["Jan 26", "Apr 26", "Jul 26", "Oct 26"]);

const allLongAxis = renderWithDateAxis(
  "all", new Date(2023, 0, 15, 12), new Date(2026, 11, 23, 12), progressSessions
);
assert.deepEqual(allLongAxis.ticks.map(tick => tick.label), ["2023", "2024", "2025", "2026"], "long all-time histories should use year labels, including the first history year");

const allShortAxis = renderWithDateAxis(
  "all", new Date(2026, 6, 15, 12), new Date(2026, 11, 23, 12), progressSessions
);
assert.deepEqual(allShortAxis.ticks.map(tick => tick.label), ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], "short all-time histories should use monthly labels, including the first history month");
assert.equal(sixMonthAxis.ticks.length, 6, "Progress date labels should reflect six month ticks, not individual workout records");

console.log("Adaptive Progress date-axis tests passed.");
