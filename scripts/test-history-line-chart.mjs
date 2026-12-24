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
