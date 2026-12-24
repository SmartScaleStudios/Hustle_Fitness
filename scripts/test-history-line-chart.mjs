import assert from "node:assert/strict";
import { renderHistoryLineChart } from "../history-line-chart.js";

class FakePoint {
  constructor(id, selected) {
    this.dataset = { lineSessionId: id };
    this.selected = selected;
    this.listeners = new Map();
    this.focused = false;
  }
  addEventListener(type, callback) { this.listeners.set(type, callback); }
  focus(options) { this.focused = true; this.focusOptions = options; }
}

class FakeTarget {
  constructor(width) {
    this.clientWidth = width;
    this.parentElement = { clientWidth: width };
    this.points = [];
    this.html = "";
  }
  set innerHTML(html) {
    this.html = html;
    this.points = [...html.matchAll(/data-line-session-id="([^"]+)" role="button" tabindex="0" aria-pressed="(true|false)"/g)]
      .map((match) => new FakePoint(match[1], match[2] === "true"));
  }
  querySelectorAll(selector) {
    assert.equal(selector, "[data-line-session-id]");
    return this.points;
  }
  querySelector(selector) {
    assert.equal(selector, '[data-line-session-id][aria-pressed="true"]');
    return this.points.find(point => point.selected) || null;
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
