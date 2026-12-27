import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AppStore, STORAGE_KEY } from "../store.js";
import {
  attachWorkoutTemplate,
  completeWorkout,
  createWorkout,
  getWorkoutTemplateNote,
  updateActiveWorkoutTemplateNote,
  updateWorkoutSessionNote,
  updateWorkoutTemplateNote
} from "../workouts.js";

class MemoryStorage {
  constructor(entries = {}) { this.values = new Map(Object.entries(entries)); }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
}
const storage = new MemoryStorage();
const options = { channel: null, eventTarget: null, locks: null, instanceId: "workout-notes-test" };
const store = new AppStore(storage, options);
const routine = {
  id: "routine-chest-day",
  name: "Chest Day",
  notes: "Focus on controlled reps.",
  description: "Focus on controlled reps.",
  exercises: [{ name: "Bench Press", muscle: "Chest", sets: 1, reps: 10, weight: 40, weightUnit: "kg" }]
};

assert.equal(await store.update(state => state.routines.push(routine)), true);
assert.equal(getWorkoutTemplateNote(routine), "Focus on controlled reps.");
assert.equal(getWorkoutTemplateNote({ description: "Legacy template reminder" }), "Legacy template reminder", "older templates retain their existing description as the note source");

// Each launch receives the routine's persistent note but a fresh, independent session note and ID.
const firstSession = attachWorkoutTemplate(createWorkout(routine.name, routine.exercises), routine);
assert.equal(firstSession.routineId, routine.id);
assert.equal(firstSession.workoutNotes, routine.notes);
assert.equal(firstSession.sessionNote, "");
assert.equal(await store.update(state => { state.activeWorkout = firstSession; }), true);
assert.equal(store.stageUpdate(state => updateWorkoutSessionNote(state, firstSession.id, "Felt strong today.")), true);
assert.equal(store.state.activeWorkout.sessionNote, "Felt strong today.", "staged autosave updates the current view immediately");
assert.equal(await store.save(), true, "staged session notes persist through the store");

// Completing the session retains both independent note fields in the saved history record.
const firstCompleted = completeWorkout(store.state.activeWorkout);
assert.equal(await store.update(state => { state.workouts.push(firstCompleted); state.activeWorkout = null; }), true);
assert.equal(store.state.workouts[0].workoutNotes, "Focus on controlled reps.");
assert.equal(store.state.workouts[0].sessionNote, "Felt strong today.");

// A second start of the same template has the same permanent note and a new blank session note.
const secondSession = attachWorkoutTemplate(createWorkout(routine.name, routine.exercises), store.state.routines[0]);
assert.notEqual(secondSession.id, firstSession.id, "every performance of the routine gets its own session ID");
assert.equal(secondSession.workoutNotes, "Focus on controlled reps.");
assert.equal(secondSession.sessionNote, "", "session notes never carry over to the next performance");
assert.equal(await store.update(state => { state.activeWorkout = secondSession; }), true);
assert.equal(await store.update(state => updateWorkoutSessionNote(state, secondSession.id, "Had some shoulder discomfort.")), true);
const secondCompleted = completeWorkout(store.state.activeWorkout);
assert.equal(await store.update(state => { state.workouts.push(secondCompleted); state.activeWorkout = null; }), true);

// Editing a template note updates the template and a linked active copy, but never rewrites old history snapshots.
const thirdSession = attachWorkoutTemplate(createWorkout(routine.name, routine.exercises), store.state.routines[0]);
assert.equal(await store.update(state => { state.activeWorkout = thirdSession; }), true);
assert.equal(await store.update(state => updateWorkoutTemplateNote(state, routine.id, "Pause briefly at the bottom.")), true);
assert.equal(store.state.routines[0].notes, "Pause briefly at the bottom.");
assert.equal(store.state.routines[0].description, "Pause briefly at the bottom.", "legacy description stays synchronized");
assert.equal(store.state.activeWorkout.workoutNotes, "Pause briefly at the bottom.");
assert.equal(store.state.workouts[0].workoutNotes, "Focus on controlled reps.", "previous sessions retain their original template-note snapshot");

// Clearing a permanent note clears the template and linked active copy, but not prior session snapshots.
assert.equal(await store.update(state => updateWorkoutTemplateNote(state, routine.id, "")), true);
assert.equal(store.state.routines[0].notes, "");
assert.equal(store.state.routines[0].description, "", "clearing the note also clears its legacy alias");
assert.equal(store.state.activeWorkout.workoutNotes, "", "the active session reflects the cleared template note");
assert.equal(store.state.workouts[0].workoutNotes, "Focus on controlled reps.", "clearing the current template does not rewrite completed session history");
assert.equal(await store.update(state => updateWorkoutTemplateNote(state, routine.id, "Pause briefly at the bottom.")), true);

// An active-session note can also update the permanent note when the workout has no saved template.
const freestyle = attachWorkoutTemplate(createWorkout("Freestyle", []));
assert.equal(await store.update(state => { state.activeWorkout = freestyle; }), true);
assert.equal(await store.update(state => updateActiveWorkoutTemplateNote(state, freestyle.id, "Today's plan.")), true);
assert.equal(store.state.activeWorkout.workoutNotes, "Today's plan.");
assert.equal(store.state.routines[0].notes, "Pause briefly at the bottom.", "freestyle notes do not alter a saved template");

// Historical editing targets only the selected session ID; clearing it does not touch another session.
assert.equal(await store.update(state => updateWorkoutSessionNote(state, firstSession.id, "Updated after reviewing the session.")), true);
assert.equal(store.state.workouts.find(item => item.id === firstSession.id).sessionNote, "Updated after reviewing the session.");
assert.equal(store.state.workouts.find(item => item.id === secondSession.id).sessionNote, "Had some shoulder discomfort.");
assert.equal(await store.update(state => updateWorkoutSessionNote(state, secondSession.id, "")), true);
assert.equal(store.state.workouts.find(item => item.id === secondSession.id).sessionNote, "");
assert.equal(store.state.workouts.find(item => item.id === firstSession.id).sessionNote, "Updated after reviewing the session.");

// Reloading the device store preserves template notes and the distinct session records.
const reloaded = new AppStore(storage, options);
assert.equal(reloaded.state.routines[0].notes, "Pause briefly at the bottom.");
assert.equal(reloaded.state.workouts.find(item => item.id === firstSession.id).sessionNote, "Updated after reviewing the session.");
assert.equal(reloaded.state.workouts.find(item => item.id === secondSession.id).sessionNote, "");
assert.equal(reloaded.state.workouts.find(item => item.id === firstSession.id).workoutNotes, "Focus on controlled reps.");

// Existing pre-feature workout rows remain valid without the new optional note fields.
const legacy = new AppStore(new MemoryStorage(), options);
assert.equal(await legacy.update(state => state.workouts.push({ id: "legacy-session", name: "Old workout", exercises: [] })), true);
const invalidNoteStore = new AppStore(new MemoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: 1, routines: [], workouts: [{ id: "old-invalid", exercises: [], sessionNote: 12 }] }) }), options);
assert.equal(invalidNoteStore.state.workouts.length, 0, "non-string note fields are isolated rather than passed into note renderers");
assert.equal(invalidNoteStore.state.quarantinedRecords.length, 1, "invalid optional note data is preserved in the quarantine record");

const read = name => readFile(new URL(`../${name}`, import.meta.url), "utf8");
const [app, html, css] = await Promise.all([read("app.js"), read("index.html"), read("styles.css")]);
assert.match(app, /attachWorkoutTemplate\(createWorkout/);
assert.match(app, /data-action="view-workout-history"/);
assert.match(app, /flushActiveSessionNoteSave\(\)/);
assert.match(app, /flushHistorySessionNoteSave\(\)/);
assert.match(app, /updateWorkoutTemplateNote\(state, routineId, note\)/);
assert.match(html, /id="active-session-note"/);
assert.match(html, /id="history-session-note"/);
assert.match(html, /id="workout-note-editor-value"/);
assert.match(html, /TODAY'S SESSION NOTES/);
assert.match(css, /\.workout-template-note/);
assert.match(css, /\.history-session-note-editor/);

store.close();
reloaded.close();
legacy.close();
invalidNoteStore.close();
console.log("Workout template-note and independent session-note tests passed.");
