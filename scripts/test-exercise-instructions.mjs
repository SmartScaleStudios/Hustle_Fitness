import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalizeExerciseInstructions } from "../exercise-instructions.js";
import { activateExerciseDetailTab, bindExerciseDetailTabs } from "../exercise-detail-tabs.js";

const catalog = JSON.parse(await readFile(new URL("../data/exercises.json", import.meta.url), "utf8"));
const complete = catalog.filter(exercise => exercise?.recordStatus === "source_complete_candidate");
assert.ok(complete.length >= 500, "the catalog must retain its expected source-complete exercise records");

assert.deepEqual(
  normalizeExerciseInstructions([" Step one. ", "Step two.\nStep three.", "", null]),
  ["Step one.", "Step two.", "Step three."],
  "array instructions should remain separate, trimmed steps"
);
assert.deepEqual(
  normalizeExerciseInstructions("First step.\\nSecond step.\r\nThird step."),
  ["First step.", "Second step.", "Third step."],
  "legacy strings with escaped or real line breaks should normalize consistently"
);
assert.deepEqual(normalizeExerciseInstructions([]), [], "empty source instructions should remain empty");

const byId = new Map(complete.map(exercise => [exercise.id, exercise]));
for (const exercise of complete) {
  const steps = normalizeExerciseInstructions(exercise.instructions);
  assert.ok(steps.length > 0, `${exercise.name} should have its own instructional steps`);
  assert.ok(steps.every(step => typeof step === "string" && step.length > 0), `${exercise.name} should not contain blank steps`);
}
const sitUp = normalizeExerciseInstructions(byId.get("yuhonas-3_4_Sit-Up").instructions);
const hamstring = normalizeExerciseInstructions(byId.get("yuhonas-90_90_Hamstring").instructions);
assert.match(sitUp[0], /Lie down on the floor/i, "the sit-up instructions must belong to the sit-up record");
assert.match(hamstring[0], /Lie on your back/i, "the hamstring instructions must belong to the hamstring record");
assert.notDeepEqual(sitUp, hamstring, "switching exercises must not reuse the previous exercise instructions");

// Minimal DOM fakes verify that local tab binding updates selected state and panel visibility.
class FakeClassList {
  constructor() { this.values = new Set(); }
  toggle(name, force) {
    const shouldAdd = force === undefined ? !this.values.has(name) : Boolean(force);
    if (shouldAdd) this.values.add(name); else this.values.delete(name);
    return shouldAdd;
  }
  contains(name) { return this.values.has(name); }
}
class FakeTab {
  constructor(key) { this.dataset = { detailTab: key }; this.classList = new FakeClassList(); this.attributes = {}; this.listeners = {}; }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, callback) { this.listeners[name] = callback; }
  click() { this.listeners.click?.({ preventDefault() {} }); }
}
class FakePanel {
  constructor(key) { this.dataset = { detailPanel: key }; this.classList = new FakeClassList(); this.hidden = key !== "summary"; }
}
const tabs = [new FakeTab("summary"), new FakeTab("howto")];
const panels = [new FakePanel("summary"), new FakePanel("howto")];
const fakeScreen = {
  querySelectorAll(selector) {
    if (selector === "[data-detail-tab]") return tabs;
    if (selector === "[data-detail-panel]") return panels;
    return [];
  }
};
bindExerciseDetailTabs(fakeScreen);
tabs[1].click();
assert.equal(tabs[1].classList.contains("active"), true, "How To tab should become active when clicked");
assert.equal(tabs[1].attributes["aria-selected"], "true");
assert.equal(panels[1].hidden, false, "How To panel should become visible when selected");
assert.equal(panels[0].hidden, true, "Summary panel should be hidden when How To is selected");
tabs[0].click();
assert.equal(activateExerciseDetailTab(fakeScreen, "summary"), true);
assert.equal(tabs[0].attributes["aria-selected"], "true", "switching back should restore Summary selection");
assert.equal(panels[0].hidden, false, "Summary panel should be visible again");
assert.equal(panels[1].hidden, true, "How To panel should hide when Summary is selected");
assert.equal(activateExerciseDetailTab(fakeScreen, "unknown"), false, "unknown tabs must not disturb the current view");

const [app, library] = await Promise.all([
  readFile(new URL("../app.js", import.meta.url), "utf8"),
  readFile(new URL("../exercise-library.js", import.meta.url), "utf8")
]);
assert.match(library, /instructions:\s*normalizeExerciseInstructions\(exercise\.instructions\)/, "the library adapter should preserve normalized instruction steps as an array");
assert.match(app, /const safeInstructions = normalizeExerciseInstructions\(exercise\.instructions\)/, "Exercise Details should render normalized steps from the selected record");
assert.match(app, /bindExerciseDetailTabs\(overlay\)/, "Exercise Details should bind tabs directly to its own overlay");
assert.doesNotMatch(app, /const detailTab\s*=\s*event\.target\.closest\("\[data-detail-tab\]"\)/, "the global click router should not own Exercise Details tab switching");

console.log(`Exercise instruction and How To tab tests passed (${complete.length} exercise records checked).`);
