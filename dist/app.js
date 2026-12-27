import { AppStore } from "./store.js";
import { loadExerciseLibrary } from "./exercise-library.js";
import { formatDisplayLabel, formatMuscleName } from "./exercise-formatting.js";
import { normalizeExerciseInstructions } from "./exercise-instructions.js";
import { createTrackingConfig, getExerciseTrackingConfig, getAvailableMetrics, getInputMetrics, METRIC_DEFINITIONS, convertMetricValue, calculateDerivedMetrics } from "./exercise-tracking.js";
import { buildExerciseMetricHistory, getMetricUnit, getUnitPreferences, formatMetricValue } from "./exercise-analytics.js";
import { bindExerciseDetailTabs } from "./exercise-detail-tabs.js";
import { renderHistoryLineChart } from "./history-line-chart.js";
import { getHistoryChartView } from "./history-chart-range.js";
import { createWorkout, attachWorkoutTemplate, getWorkoutTemplateNote, updateWorkoutTemplateNote, updateActiveWorkoutTemplateNote, updateWorkoutSessionNote, starterExercises, elapsedSeconds, totalCompletedSets, totalSets, trainingVolume, completeWorkout, buildExercisePerformance, toKilograms, fromKilograms, createId, createWorkoutExercise, localDateKey, parseLocaleDateKey } from "./workouts.js";

const store = new AppStore();
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
let currentRoute = "home";
let elapsedInterval = null;
let toastTimer = null;
let dialogSubmit = null;
let editingRoutineId = null;
let routineBuilderDraft = null;
let workoutHistoryExpanded = false;
let activeSessionNoteSaveTimer = null;
let pendingActiveSessionNote = null;
let historySessionNoteSaveTimer = null;
let pendingHistorySessionNote = null;
let goalFilter = "all";
let libraryContext = "active";
let libraryReturnRoute = "active";
let exerciseLibrary = [];
let libraryLoaded = false;
let libraryLoadInProgress = false;
let librarySearchTimer = null;
let libraryVisibleLimit = 60;
let closeActiveExerciseDetails = null;
let progressHistoryPeriod = "6m";
let progressSelectedSessionId = null;
const LIBRARY_PAGE_SIZE = 60;

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
}
function showToast(message) {
  const toast = $("#toast"); toast.textContent = message; toast.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}
function setSaveStatus(message, error = false) {
  const node = $("#save-status"); node.textContent = message; node.classList.toggle("error", error);
}
function updateDataIntegrityPanel(reason = "") {
  const panel = $("#data-integrity-panel");
  if (!panel) return;
  const hasQuarantinedRecords = Array.isArray(store.state.quarantinedRecords) && store.state.quarantinedRecords.length > 0;
  const hasUnmigratedFoodDates = Number(store.state.settings?.unmigratedFoodDateCount) > 0;
  const needsAttention = store.recoveryRequired || store.conflictDetected || store.hasUnsavedChanges || !store.storage || Boolean(store.storageError) || hasQuarantinedRecords || hasUnmigratedFoodDates;
  panel.hidden = !needsAttention;
  const message = $("#data-integrity-message");
  if (message) {
    message.textContent = store.recoveryRequired
      ? "The saved data could not be read. The original text has been preserved; export it before choosing to reset."
      : store.conflictDetected
        ? "Another tab has a newer saved version. Your unsaved changes remain in this tab; export them or load the saved version before continuing."
        : store.hasUnsavedChanges
          ? "Changes could not be saved to this device. Keep this tab open, retry the save, or export a recovery copy."
          : hasQuarantinedRecords
            ? `${store.state.quarantinedRecords.length} malformed saved record(s) were isolated so they cannot crash the app. Their original values are preserved in a recovery export.`
            : hasUnmigratedFoodDates
              ? `${store.state.settings.unmigratedFoodDateCount} older food date(s) could not be converted safely because their original locale is unknown. The original values are preserved in a recovery export.`
              : "Browser storage is unavailable or cannot be read. Your current session can be exported, but will not survive closing this tab.";
  }
  $("#retry-save-button").hidden = !store.hasUnsavedChanges || store.conflictDetected || store.recoveryRequired;
  $("#reload-saved-data-button").hidden = !store.conflictDetected;
  const migrationPanel = $("#weight-migration-panel");
  if (migrationPanel) migrationPanel.hidden = !store.requiresWeightMigration;
  const unitSetting = $("#unit-setting");
  if (unitSetting) unitSetting.disabled = store.requiresWeightMigration;
}
function currentWeightUnit() { return store.state.settings?.unit === "kg" ? "kg" : "lb"; }
function unitPreferences() { return getUnitPreferences(store.state.settings || {}); }
function preferredMetricUnit(metricId) { return getMetricUnit(metricId, unitPreferences()); }
function canonicalMetricUnit(metricId) { return METRIC_DEFINITIONS[metricId]?.canonicalUnit || metricId; }
function isValidRequiredMetricValue(metricId, value) {
  const numeric = Number(value);
  if (value === undefined || value === null || value === "" || !Number.isFinite(numeric) || numeric < 0) return false;
  return !["distance", "duration", "reps"].includes(metricId) || numeric > 0;
}
function metricToCanonical(metricId, value, unit) {
  return convertMetricValue(metricId, Number(value), unit || canonicalMetricUnit(metricId), canonicalMetricUnit(metricId));
}
function metricFromCanonical(metricId, value, unit = preferredMetricUnit(metricId)) {
  return convertMetricValue(metricId, Number(value), canonicalMetricUnit(metricId), unit);
}
function configuredTrackingConfig(exercise) {
  const key = String(exercise?.exerciseId || exercise?.id || "");
  const override = key && store.state.settings?.exerciseTrackingConfigs?.[key];
  return override ? structuredClone(override) : getExerciseTrackingConfig(exercise);
}
// A workout/history record keeps the configuration it was created with. New
// library selections resolve the latest user override through configuredTrackingConfig.
function recordTrackingConfig(exercise) {
  return exercise?.trackingConfig ? getExerciseTrackingConfig(exercise) : configuredTrackingConfig(exercise);
}
function savedMetricValue(set, metricId, displayUnit = preferredMetricUnit(metricId)) {
  const saved = set?.metrics?.[metricId];
  if (saved && Number.isFinite(Number(saved.value))) {
    const sourceUnit = saved.unit || canonicalMetricUnit(metricId);
    return metricFromCanonical(metricId, metricToCanonical(metricId, saved.value, sourceUnit), displayUnit);
  }
  if (metricId === "weight" && Number.isFinite(Number(set?.weight))) {
    const sourceUnit = set.weightUnit === "lb" ? "lb" : "kg";
    return metricFromCanonical("weight", metricToCanonical("weight", set.weight, sourceUnit), displayUnit);
  }
  if (metricId === "reps" && Number.isFinite(Number(set?.reps))) return Number(set.reps);
  return "";
}
function metricInputLabel(metricId, unit = preferredMetricUnit(metricId)) {
  const label = METRIC_DEFINITIONS[metricId]?.label || metricId;
  return `${label} (${unit})`;
}
function saveFailureMessage(subject = "This change") {
  if (store.recoveryRequired) return "Saved data needs recovery. This change was not applied; export the original data or explicitly reset before continuing.";
  if (store.conflictDetected) return `${subject} could not be saved because another tab has a newer version. Export this tab's draft or load the saved version.`;
  return `${subject} remains available in this tab but could not be saved. Export a recovery copy before closing.`;
}
function workoutVolumeKilograms(workout) {
  const sets = (workout?.exercises || []).flatMap(exercise => Array.isArray(exercise?.sets) ? exercise.sets : []);
  if (sets.length) return sets.reduce((total, set) => {
    if (set?.completed !== true) return total;
    const sourceUnit = set.weightUnit === "kg" ? "kg" : set.weightUnit === "lb" ? "lb" : currentWeightUnit();
    return total + toKilograms(Number(set.weight) || 0, sourceUnit) * (Number(set.reps) || 0);
  }, 0);
  const historicalVolume = Number(workout?.volume) || 0;
  return store.requiresWeightMigration ? toKilograms(historicalVolume, currentWeightUnit()) : historicalVolume;
}
function displayWeight(value) { return fromKilograms(Number(value) || 0, currentWeightUnit()); }
function displayRecordWeight(value, sourceUnit) {
  if (sourceUnit === "kg") return displayWeight(value);
  if (sourceUnit === "lb") return fromKilograms(toKilograms(Number(value) || 0, "lb"), currentWeightUnit());
  return Number(value) || 0;
}
function storedWeight(value) { return toKilograms(Number(value) || 0, currentWeightUnit()); }
function performanceWorkouts() {
  const workouts = structuredClone(store.state.workouts);
  workouts.forEach(workout => workout.exercises?.forEach(exercise => exercise.sets?.forEach(set => {
    if (set.weightUnit !== "kg") {
      const sourceUnit = set.weightUnit === "lb" ? "lb" : currentWeightUnit();
      set.weight = toKilograms(Number(set.weight) || 0, sourceUnit);
      set.weightUnit = "kg";
    }
  })));
  return workouts;
}
function updateSaveStatusFromStore(reason = "") {
  if (store.conflictDetected) setSaveStatus("Changes conflict", true);
  else if (store.recoveryRequired) setSaveStatus("Recovery needed", true);
  else if (store.hasUnsavedChanges || !store.storage || store.storageError) setSaveStatus("Not saved", true);
  else setSaveStatus("All changes saved");
  updateDataIntegrityPanel(reason);
}
function exportRecoveryCopy() {
  const content = JSON.stringify(store.getRecoveryExport(), null, 2);
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `hustle-fitness-recovery-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url);
}
document.addEventListener("hustle:saved", () => updateSaveStatusFromStore());
document.addEventListener("hustle:save-error", event => {
  updateSaveStatusFromStore(event.detail?.reason || "storage");
  showToast("Changes are not safely saved. Open Settings to retry or export a recovery copy.");
});
document.addEventListener("hustle:conflict", () => updateSaveStatusFromStore("conflict"));
document.addEventListener("hustle:recovery-needed", () => updateSaveStatusFromStore("recovery"));
document.addEventListener("hustle:storage-unavailable", () => updateSaveStatusFromStore("storage"));
document.addEventListener("hustle:reloaded", () => {
  updateSaveStatusFromStore();
  render();
});
updateSaveStatusFromStore();

function navigate(route) {
  const valid = ["home","workouts","routine-builder","active","library","nutrition","progress","goals","profile"];
  if (!valid.includes(route)) route = "home";
  if (currentRoute === "active" && route !== "active") void flushActiveSessionNoteSave();
  if (route === "library" && currentRoute !== "routine-builder") {
    libraryContext = "active";
    libraryReturnRoute = currentRoute === "active" ? "active" : "workouts";
  }
  currentRoute = route;
  $$(".view").forEach(view => view.classList.toggle("active", view.dataset.view === route));
  $$(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.route === (route === "routine-builder" ? "workouts" : route)));
  $("#main-content").focus({ preventScroll: true });
  render();
  if (route === "library") void ensureExerciseLibraryLoaded();
  if (route === "active") startElapsedClock(); else stopElapsedClock();
  if (location.hash !== `#${route}`) history.replaceState(null, "", `#${route}`);
}
function startElapsedClock() {
  stopElapsedClock(); renderElapsed();
  elapsedInterval = setInterval(renderElapsed, 1000);
}
function stopElapsedClock() { if (elapsedInterval) clearInterval(elapsedInterval); elapsedInterval = null; }
function renderElapsed() {
  const workout = store.state.activeWorkout; if (!workout) return;
  const seconds = elapsedSeconds(workout);
  $("#elapsed-time").textContent = `${String(Math.floor(seconds/60)).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")}`;
}
function fmt(value) { return Math.round(Number(value)||0).toLocaleString(); }
function formatWeight(value) {
  return Number(value).toLocaleString(undefined, { maximumFractionDigits: 1 });
}
function todayKey() { return localDateKey(); }

function refreshExerciseDetailsHistory() {
  const screen = $("#exercise-detail-screen");
  if (!screen) return;
  const exerciseId = screen.dataset.exerciseId;
  const exercise = exerciseLibrary.find(item => String(item.id) === String(exerciseId));
  if (!exercise) return;
  const trackingConfig = configuredTrackingConfig(exercise);
  screen.exerciseMetricHistory = buildExerciseMetricHistory(performanceWorkouts(), { ...exercise, trackingConfig }, unitPreferences());
  const period = screen.dataset.historyPeriod || "6m";
  renderExercisePerformanceChart(screen, period);
  const counts = $$(".exercise-detail-count", screen);
  if (counts[0]) counts[0].textContent = `${screen.exerciseMetricHistory.sessions.length} sessions`;
  if (counts[1]) counts[1].textContent = `${screen.exerciseMetricHistory.sessions.length} entries`;
}

function renderExercisePerformanceChart(screen, period = "6m", selectedSessionId = null, restorePointFocus = false) {
  const target = screen.querySelector("#exercise-strength-chart");
  const history = screen.exerciseMetricHistory;
  if (!target || !history) return;
  const metricId = history.availableMetrics.includes(screen.dataset.historyMetric)
    ? screen.dataset.historyMetric : history.config.defaultGraphMetric;
  screen.dataset.historyMetric = metricId;
  const unit = getMetricUnit(metricId, unitPreferences(), history.config.supportedUnits);
  const labels = { "1w": "1 week", "1m": "1 month", "3m": "3 months", "6m": "6 months", "1y": "1 year", all: "all time" };
  screen.dataset.historyPeriod = period;
  const sessionsWithMetric = history.sessions.filter(session => Number.isFinite(session.values[metricId]));
  const { sessions, dateAxis } = getHistoryChartView(sessionsWithMetric, period, new Date());
  const { sessions: historySessionsInRange } = getHistoryChartView(history.sessions, period, new Date());
  const valuesInRange = sessions.map(session => session.values[metricId]);
  const definition = METRIC_DEFINITIONS[metricId];
  const stat = valuesInRange.length ? {
    best: definition.direction === "lower" ? Math.min(...valuesInRange) : Math.max(...valuesInRange),
    latest: valuesInRange.at(-1),
    average: valuesInRange.reduce((sum, value) => sum + value, 0) / valuesInRange.length
  } : null;
  const displayStat = value => {
    if (value === null || value === undefined) return "—";
    try { return formatMetricValue(metricFromCanonical(metricId, value, unit), metricId, unit); }
    catch { return formatMetricValue(value, metricId, canonicalMetricUnit(metricId)); }
  };
  const formatValue = value => {
    if (metricId === "pace") return formatMetricValue(value, metricId, unit);
    return Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
  };
  const statCards = screen.querySelector("#exercise-history-stat-grid");
  if (statCards) {
    const cards = stat ? [
      [definition.direction === "lower" ? "BEST (FASTEST)" : definition.direction === "higher" ? "BEST" : "PEAK", stat.best],
      ["LATEST", stat.latest],
      ["AVERAGE", stat.average]
    ] : [["BEST", null], ["LATEST", null], ["AVERAGE", null]];
    statCards.innerHTML = cards.map(([label, value]) => `<article><span>${escapeHTML(label)}</span><strong>${escapeHTML(displayStat(value))}</strong><small>${escapeHTML(definition.label)}</small></article>`).join("");
  }
  const historyList = screen.querySelector("#exercise-metric-history-list");
  if (historyList) {
    const ordered = historySessionsInRange.slice().reverse();
    historyList.innerHTML = ordered.length ? ordered.map(session => {
      const point = session.displayValues[metricId];
      const contextValues = Object.entries(session.displayValues).filter(([key]) => key !== metricId).slice(0, 3).map(([key, item]) =>
        `<span>${escapeHTML(METRIC_DEFINITIONS[key]?.label || key)}: ${escapeHTML(formatMetricValue(item.value, key, item.unit))}</span>`);
      const legacyEntry = session.entries.find(entry => Number.isFinite(Number(entry.weight)) || Number.isFinite(Number(entry.reps)));
      if (!contextValues.length && legacyEntry) {
        const legacy = [];
        if (Number.isFinite(Number(legacyEntry.weight))) {
          const legacyUnit = legacyEntry.weightUnit === "lb" ? "lb" : "kg";
          const shownWeight = displayRecordWeight(legacyEntry.weight, legacyUnit);
          legacy.push(`Legacy weight: ${formatMetricValue(shownWeight, "weight", currentWeightUnit())}`);
        }
        if (Number.isFinite(Number(legacyEntry.reps))) legacy.push(`Legacy reps: ${Number(legacyEntry.reps)}`);
        if (legacy.length) contextValues.push(`<span>Previous logging format · ${escapeHTML(legacy.join(" · "))}</span>`);
      }
      return `<article class="exercise-metric-history-row"><div><strong>${escapeHTML(session.date.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}))}</strong><small>${escapeHTML(session.name)}</small><div class="exercise-metric-history-context">${contextValues.join("")}</div></div><div class="exercise-metric-history-value"><strong>${point ? escapeHTML(formatMetricValue(point.value, metricId, point.unit)) : "—"}</strong><button type="button" class="link-button" data-action="view-workout-history" data-id="${escapeHTML(session.workoutId)}" ${session.workoutId ? "" : "disabled"}>Details / Edit</button></div></article>`;
    }).join("") : `<div class="empty-state">Your completed ${escapeHTML(history.exerciseName)} entries will appear here.</div>`;
  }
  if (!sessions.length) {
    const message = sessionsWithMetric.length
      ? `No completed sessions in the last ${labels[period] || "selected period"}. Try a longer time range.`
      : `No completed ${METRIC_DEFINITIONS[metricId]?.label.toLowerCase() || "metric"} records are available for this exercise yet.`;
    target.innerHTML = `<div class="exercise-history-chart-empty">${escapeHTML(message)}</div>`;
    return;
  }
  const plotSessions = sessions.map(session => ({ ...session, chartValue: session.displayValues[metricId].value }));
  const selected = plotSessions.find(session => session.id === selectedSessionId) || plotSessions.at(-1);
  const fullDate = date => date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  renderHistoryLineChart(target, {
    sessions: plotSessions,
    selectedSessionId: selected.id,
    axisTitle: `${METRIC_DEFINITIONS[metricId]?.label || metricId} (${unit}) · ${definition.direction === "lower" ? "lower is better" : definition.direction === "higher" ? "higher is generally better" : "context metric"}`,
    ariaLabel: `${METRIC_DEFINITIONS[metricId]?.label || metricId} over completed exercise sessions`,
    formatValue,
    pointDescription: (session, formatDate, format) => `${formatDate(session.date)}: ${formatMetricValue(session.chartValue, metricId, unit)} · ${session.name}`,
    selectedDetails: session => [
      { label: "SESSION DATE", value: fullDate(session.date) },
      { label: METRIC_DEFINITIONS[metricId]?.label.toUpperCase() || metricId.toUpperCase(), value: formatMetricValue(session.chartValue, metricId, unit) }
    ],
    onSelect: id => renderExercisePerformanceChart(screen, screen.dataset.historyPeriod || period, id, true),
    restorePointFocus,
    dateAxis
  });
}

function renderHome() {
  const workouts = store.state.workouts;
  const weekAgo = Date.now() - 7*86400000;
  $("#today-label").textContent = new Date().toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
  $("#total-workouts").textContent = workouts.length;
  $("#week-workouts").textContent = workouts.filter(w => new Date(w.completedAt).getTime() >= weekAgo).length;
  $("#total-volume").textContent = fmt(displayWeight(workouts.reduce((sum,w)=>sum+workoutVolumeKilograms(w),0)));
  $("#active-goals").textContent = store.state.goals.filter(g=>Number(g.current)<Number(g.target)).length;
}
function renderWorkoutLanding() {
  const active = store.state.activeWorkout;
  $("#active-resume").innerHTML = active ? `<div class="list-row"><div><strong>Workout in progress</strong><small>${escapeHTML(active.name)} · ${totalCompletedSets(active)}/${totalSets(active)} sets complete</small></div><button class="button button-primary button-small" data-action="resume-workout">Continue →</button></div>` : "";
  const routines = store.state.routines || [];
  $("#routine-list").innerHTML = routines.length ? routines.map(routine => {
    const workoutNote = getWorkoutTemplateNote(routine);
    return `<article class="routine-card routine-saved"><div><span class="tag">CUSTOM WORKOUT</span><h3>${escapeHTML(routine.name)}</h3><p class="muted">${routine.exercises.length} exercises · ${routine.exercises.reduce((n,e)=>n+(Array.isArray(e.setConfigurations)?e.setConfigurations.length:Number(e.sets)||0),0)} planned sets</p><small class="muted">${routine.exercises.map(e=>escapeHTML(e.name)).join(" · ")}</small>${workoutNote ? `<div class="workout-template-note"><p class="eyebrow">WORKOUT NOTES</p><p>${escapeHTML(workoutNote)}</p></div>` : ""}</div><div class="routine-actions"><button class="button button-primary button-small" data-action="start-routine" data-id="${escapeHTML(routine.id)}">Start workout</button><button class="link-button" data-action="edit-workout-note" data-id="${escapeHTML(routine.id)}">${workoutNote ? "Edit notes" : "Add notes"}</button><button class="link-button" data-action="edit-routine" data-id="${escapeHTML(routine.id)}">Edit workout</button><button class="link-button" data-action="delete-routine" data-id="${escapeHTML(routine.id)}">Delete</button></div></article>`;
  }).join("") : empty("You haven't created a custom workout yet. Build your first routine and it will be saved here.");
  const history = store.state.workouts.slice().sort((a,b)=>new Date(b.completedAt)-new Date(a.completedAt));
  const visibleHistory = workoutHistoryExpanded ? history : history.slice(0,6);
  $("#history-list").innerHTML = visibleHistory.length ? visibleHistory.map(workoutRow).join("") : empty("No completed workouts yet. Start your first session.");
  const historyToggle = $("#workout-history-toggle");
  if (historyToggle) {
    historyToggle.hidden = history.length <= 6;
    historyToggle.textContent = workoutHistoryExpanded ? "Show recent" : `View all (${history.length})`;
  }
}
function workoutRow(workout) {
  const sessionDate = new Date(workout.completedAt || workout.startedAt).toLocaleDateString();
  return `<article class="list-row workout-history-row"><div><strong>${escapeHTML(workout.name)}</strong><small>${escapeHTML(sessionDate)} · ${workout.exercises.length} exercises · ${workout.completedSets||0} sets</small>${String(workout.sessionNote || "").trim() ? `<small class="workout-history-note-indicator">Session note saved</small>` : ""}</div><div class="workout-history-actions"><span class="tag">${fmt((workout.durationSeconds||0)/60)} MIN</span><button class="link-button" type="button" data-action="view-workout-history" data-id="${escapeHTML(workout.id || "")}" ${workout.id ? "" : "disabled"}>Details</button></div></article>`;
}
function empty(message) { return `<div class="empty-state">${escapeHTML(message)}</div>`; }
function renderActiveWorkout() {
  const workout = store.state.activeWorkout;
  if (!workout) { $("#exercise-list").innerHTML = empty("There is no active workout. Start one from Workouts."); return; }
  $("#session-name").textContent = workout.name;
  $("#session-meta").textContent = `${workout.exercises.length} exercises · ${totalCompletedSets(workout)}/${totalSets(workout)} sets complete`;
  const workoutNote = String(workout.workoutNotes || "").trim();
  $("#active-workout-notes").innerHTML = workoutNote
    ? `<section class="workout-note-card"><div><p class="eyebrow">WORKOUT NOTES</p><p>${escapeHTML(workoutNote)}</p></div><button class="link-button" type="button" data-action="edit-active-workout-note">Edit</button></section>`
    : `<div class="workout-note-add"><button class="link-button" type="button" data-action="edit-active-workout-note">＋ Add workout note</button></div>`;
  const sessionNote = $("#active-session-note");
  if (sessionNote && document.activeElement !== sessionNote) sessionNote.value = String(workout.sessionNote || "");
  const exerciseMarkup = workout.exercises.map((exercise,index) => {
    const config = recordTrackingConfig(exercise);
    const metrics = getInputMetrics(config);
    const entryKind = config.supportsSets ? "set" : config.supportsIntervals ? "interval" : "entry";
    const entryLabel = entryKind.toUpperCase();
    const header = metrics.map(metricId => `<span>${escapeHTML(metricInputLabel(metricId, getMetricUnit(metricId, unitPreferences(), config.supportedUnits)).toUpperCase())}</span>`).join("");
    const rows = exercise.sets.map((set,i) => {
      const fields = metrics.map(metricId => {
        const unit = getMetricUnit(metricId, unitPreferences(), config.supportedUnits);
        const value = savedMetricValue(set, metricId, unit);
        const step = ["weight", "distance", "duration", "pace", "speed", "power", "elevation"].includes(metricId) ? "0.01" : "1";
        return `<label class="adaptive-metric-field"><span class="sr-only">${escapeHTML(metricInputLabel(metricId))}</span><input class="set-input" type="number" min="0" step="${step}" inputmode="decimal" aria-label="${escapeHTML(metricInputLabel(metricId, unit))} ${i+1}" data-metric-field="${escapeHTML(metricId)}" data-metric-unit="${escapeHTML(unit)}" data-exercise-id="${escapeHTML(exercise.id)}" data-set-id="${escapeHTML(set.id)}" value="${escapeHTML(value)}"></label>`;
      }).join("");
      return `<div class="set-row adaptive-set-row" style="grid-template-columns:36px repeat(${metrics.length},minmax(0,1fr)) 40px 36px" data-set="${escapeHTML(set.id)}"><span class="set-number">${i+1}</span>${fields}<button class="complete-set ${set.completed?"done":""}" data-action="toggle-set" data-exercise-id="${escapeHTML(exercise.id)}" data-set-id="${escapeHTML(set.id)}" aria-label="${set.completed?"Mark incomplete":"Complete entry"}">${set.completed?"✓":"○"}</button><button class="remove-set" data-action="remove-set" data-exercise-id="${escapeHTML(exercise.id)}" data-set-id="${escapeHTML(set.id)}" aria-label="Remove ${entryKind}" ${exercise.sets.length <= 1 ? "disabled" : ""}>×</button></div>`;
    }).join("");
    const derived = exercise.sets.length ? calculateDerivedMetrics({ sets: exercise.sets }) : {};
    const derivedSummary = ["pace", "speed", "total_volume", "total_reps", "total_duration", "longest_hold"]
      .filter(metricId => derived[metricId] && (config.primaryMetrics.includes("distance") || config.primaryMetrics.includes("duration") || config.primaryMetrics.includes("weight") || config.primaryMetrics.includes("reps")))
      .map(metricId => {
        const value = derived[metricId];
        const targetUnit = preferredMetricUnit(metricId);
        let converted = value.value;
        try { converted = metricFromCanonical(metricId, value.value, targetUnit); } catch { /* canonical fallback */ }
        return `<span>${escapeHTML(METRIC_DEFINITIONS[metricId]?.label || metricId)}: <strong>${escapeHTML(formatMetricValue(converted, metricId, targetUnit))}</strong></span>`;
      }).join("");
    return `<article class="exercise-card ${exercise.expanded !== false ? "expanded" : ""}" data-exercise="${escapeHTML(exercise.id)}">
      <button class="exercise-head" data-action="toggle-exercise" data-id="${escapeHTML(exercise.id)}"><span><strong>${escapeHTML(exercise.name)}</strong><small>${escapeHTML(exercise.muscle)} · ${exercise.sets.filter(s=>s.completed).length}/${exercise.sets.length} ${config.supportsSets ? "sets" : config.supportsIntervals ? "intervals" : "entries"} complete</small></span><span class="tag">${exercise.sets.length && exercise.sets.every(s=>s.completed) ? "✓ DONE" : `${index+1} / ${workout.exercises.length}`}</span></button>
      ${exercise.expanded !== false ? `<div class="exercise-body"><div class="set-header adaptive-set-header" style="grid-template-columns:36px repeat(${metrics.length},minmax(0,1fr)) 40px 36px"><span>${entryLabel}</span>${header}<span>DONE</span><span></span></div>${rows}<div class="exercise-actions">${config.supportsSets || config.supportsIntervals ? `<button class="link-button" data-action="add-set" data-exercise-id="${escapeHTML(exercise.id)}" ${exercise.sets.length >= 30 ? "disabled" : ""}>＋ Add ${entryKind}</button>` : ""}${config.allowAdditionalMetrics ? `<label class="adaptive-add-metric"><span>Add metric</span><select class="field-select" data-add-exercise-metric="${escapeHTML(exercise.id)}"><option value="">Choose metric…</option>${Object.entries(METRIC_DEFINITIONS).filter(([metricId, definition]) => definition.kind === "recorded" && !getInputMetrics(config).includes(metricId)).map(([metricId, definition]) => `<option value="${escapeHTML(metricId)}">${escapeHTML(definition.label)}</option>`).join("")}</select></label>` : ""}<button class="link-button" data-action="remove-exercise" data-id="${escapeHTML(exercise.id)}">Remove exercise</button></div>${derivedSummary ? `<div class="adaptive-derived-summary">${derivedSummary}</div>` : ""}</div>` : ""}
    </article>`;
  }).join("");
  $("#exercise-list").innerHTML = exerciseMarkup;
  renderElapsed();
}

function openWorkoutNoteEditor({ routineId = null, workoutId = null } = {}) {
  const dialog = $("#workout-note-dialog");
  const field = $("#workout-note-editor-value");
  if (!dialog || !field) return;
  const routine = routineId ? store.state.routines.find(item => item.id === routineId) : null;
  const active = workoutId ? store.state.activeWorkout : null;
  if (routineId && !routine) {
    showToast("That saved workout is no longer available.");
    return;
  }
  if (workoutId && active?.id !== workoutId) {
    showToast("That active workout is no longer available.");
    return;
  }
  dialog.dataset.targetRoutineId = routine?.id || "";
  dialog.dataset.targetWorkoutId = active?.id || "";
  $("#workout-note-dialog-title").textContent = routine ? `${routine.name} notes` : "Workout Notes";
  field.value = routine ? getWorkoutTemplateNote(routine) : String(active?.workoutNotes || "");
  dialog.showModal();
  field.focus();
}

async function saveWorkoutNote(clear = false) {
  const dialog = $("#workout-note-dialog");
  const field = $("#workout-note-editor-value");
  const routineId = dialog?.dataset.targetRoutineId || null;
  const workoutId = dialog?.dataset.targetWorkoutId || null;
  if (!routineId && !workoutId) return false;
  const note = clear ? "" : String(field?.value || "").slice(0, 1200).trim();
  const saved = await store.update(state => {
    if (routineId) {
      if (!updateWorkoutTemplateNote(state, routineId, note) && workoutId) {
        updateActiveWorkoutTemplateNote(state, workoutId, note);
      }
    } else {
      updateActiveWorkoutTemplateNote(state, workoutId, note);
    }
  });
  if (!saved) {
    showToast(saveFailureMessage("Workout note"));
    return false;
  }
  dialog.close();
  if (currentRoute === "workouts") renderWorkoutLanding();
  if (currentRoute === "active") renderActiveWorkout();
  showToast(clear ? "Workout note cleared." : "Workout note saved.");
  return true;
}

function queueActiveSessionNoteSave(note) {
  const workoutId = store.state.activeWorkout?.id;
  if (!workoutId) return;
  const value = String(note ?? "").slice(0, 1200);
  const staged = store.stageUpdate(state => updateWorkoutSessionNote(state, workoutId, value));
  if (!staged) {
    $("#active-session-note-status").textContent = "Could not save — resolve the data warning";
    return;
  }
  pendingActiveSessionNote = { workoutId, note: value };
  clearTimeout(activeSessionNoteSaveTimer);
  const status = $("#active-session-note-status");
  if (status) status.textContent = "Saving…";
  activeSessionNoteSaveTimer = setTimeout(() => { void flushActiveSessionNoteSave(); }, 400);
}

async function flushActiveSessionNoteSave() {
  clearTimeout(activeSessionNoteSaveTimer);
  activeSessionNoteSaveTimer = null;
  const pending = pendingActiveSessionNote;
  pendingActiveSessionNote = null;
  if (!pending) return true;
  const saved = store.state.activeWorkout?.id === pending.workoutId ? await store.save() : true;
  const status = $("#active-session-note-status");
  if (status) status.textContent = saved ? "Saved automatically" : "Could not save — changes remain in this tab";
  if (!saved) showToast(saveFailureMessage("Session note"));
  return saved;
}

function openWorkoutHistoryDetails(workoutId) {
  const workout = store.state.workouts.find(item => item.id === workoutId);
  if (!workout) { showToast("That workout history entry could not be found."); return; }
  const dialog = $("#workout-history-dialog");
  if (!dialog) return;
  clearTimeout(historySessionNoteSaveTimer);
  pendingHistorySessionNote = null;
  dialog.dataset.workoutId = workout.id;
  $("#workout-history-dialog-title").textContent = workout.name || "Workout details";
  const completedAt = new Date(workout.completedAt || workout.startedAt);
  const summary = `${completedAt.toLocaleDateString(undefined, { dateStyle: "long" })} · ${workout.exercises.length} exercises · ${workout.completedSets || 0} completed sets · ${fmt((workout.durationSeconds || 0) / 60)} min`;
  const workoutNote = String(workout.workoutNotes || "").trim();
  const exerciseDetails = workout.exercises.map((exercise, exerciseIndex) => {
    const config = recordTrackingConfig(exercise);
    const metrics = getInputMetrics(config);
    const sets = exercise.sets.map((set, index) => {
      const hasNewRecordedMetrics = Object.entries(set.metrics || {}).some(([metricId, metric]) =>
        !["weight", "reps"].includes(metricId) && Number(metric?.value) > 0);
      const displayMetrics = !hasNewRecordedMetrics && !metrics.includes("weight") && !metrics.includes("reps")
        ? [...metrics, "weight", "reps"] : metrics;
      const fields = displayMetrics.map(metricId => {
        const unit = getMetricUnit(metricId, unitPreferences(), config.supportedUnits);
        const saved = set.metrics?.[metricId];
        const fallback = metricId === "weight" ? { value: set.weight, unit: set.weightUnit || "kg" } : metricId === "reps" ? { value: set.reps, unit: "reps" } : null;
        let value = "";
        const source = saved || fallback;
        if (source && Number.isFinite(Number(source.value))) {
          try { value = metricFromCanonical(metricId, metricToCanonical(metricId, source.value, source.unit || canonicalMetricUnit(metricId)), unit); }
          catch { value = source.value; }
        }
        return `<label class="history-edit-metric"><span>${escapeHTML(metricInputLabel(metricId, unit))}</span><input class="set-input" type="number" min="0" step="0.01" value="${escapeHTML(value)}" data-history-metric-field="${escapeHTML(metricId)}" data-history-unit="${escapeHTML(unit)}" data-workout-id="${escapeHTML(workout.id)}" data-exercise-index="${exerciseIndex}" data-set-id="${escapeHTML(set.id)}" aria-label="Edit ${escapeHTML(metricInputLabel(metricId, unit))} for ${escapeHTML(exercise.name)} entry ${index+1}"></label>`;
      }).join("");
      const entryLabel = config.supportsSets ? "Set" : config.supportsIntervals ? "Interval" : "Entry";
      return `<li class="history-edit-entry"><div class="history-edit-entry-fields"><span class="history-edit-entry-number">${entryLabel} ${index + 1}</span>${fields}</div><div class="history-edit-entry-footer"><small>${set.completed ? "Completed" : "Not completed"}</small><button type="button" class="link-button danger-link" data-action="delete-history-entry" data-workout-id="${escapeHTML(workout.id)}" data-exercise-index="${exerciseIndex}" data-set-id="${escapeHTML(set.id)}">Delete entry</button></div></li>`;
    }).join("");
    return `<article class="history-exercise"><h3>${escapeHTML(exercise.name)}</h3><ul class="history-edit-entry-list">${sets || "<li>No entries recorded.</li>"}</ul></article>`;
  }).join("");
  $("#workout-history-dialog-content").innerHTML = `
    <p class="workout-history-summary">${escapeHTML(summary)}</p>
    ${workoutNote ? `<section class="history-note-block"><p class="eyebrow">WORKOUT NOTES</p><p>${escapeHTML(workoutNote)}</p></section>` : ""}
    <section class="history-exercises"><p class="eyebrow">WORKOUT DETAILS · EDITABLE</p>${exerciseDetails}</section>`;
  const field = $("#history-session-note");
  field.value = String(workout.sessionNote || "");
  $("#history-session-note-status").textContent = "Saved automatically";
  if (!dialog.open) dialog.showModal();
}

function queueHistorySessionNoteSave(note) {
  const workoutId = $("#workout-history-dialog")?.dataset.workoutId;
  if (!workoutId) return;
  const value = String(note ?? "").slice(0, 1200);
  const staged = store.stageUpdate(state => updateWorkoutSessionNote(state, workoutId, value));
  if (!staged) {
    $("#history-session-note-status").textContent = "Could not save — resolve the data warning";
    return;
  }
  pendingHistorySessionNote = { workoutId, note: value };
  clearTimeout(historySessionNoteSaveTimer);
  $("#history-session-note-status").textContent = "Saving…";
  historySessionNoteSaveTimer = setTimeout(() => { void flushHistorySessionNoteSave(); }, 400);
}

async function flushHistorySessionNoteSave() {
  clearTimeout(historySessionNoteSaveTimer);
  historySessionNoteSaveTimer = null;
  const pending = pendingHistorySessionNote;
  pendingHistorySessionNote = null;
  if (!pending) return true;
  const saved = store.state.workouts.some(workout => workout.id === pending.workoutId) ? await store.save() : true;
  const status = $("#history-session-note-status");
  if (status) status.textContent = saved ? "Saved automatically" : "Could not save — changes remain in this tab";
  if (!saved) showToast(saveFailureMessage("Session note"));
  else {
    if (currentRoute === "workouts") renderWorkoutLanding();
    if (currentRoute === "progress") renderProgress();
  }
  return saved;
}

async function closeWorkoutHistoryDetails() {
  await flushHistorySessionNoteSave();
  const dialog = $("#workout-history-dialog");
  if (dialog?.open) dialog.close();
}

$("#workout-history-dialog")?.addEventListener("cancel", event => {
  event.preventDefault();
  void closeWorkoutHistoryDetails();
});
function renderExerciseLibrary() {
  const backButton = $("#library-back-button");
  if (backButton) {
    backButton.dataset.route = libraryReturnRoute;
    backButton.textContent = libraryReturnRoute === "routine-builder" ? "← Back to workout builder" : "← Back to workouts";
  }
  const list = $("#library-list");
  if (!libraryLoaded) {
    if (!libraryLoadInProgress && !list.dataset.loadError) list.innerHTML = '<div class="empty-state">Open the Exercise Library to load the catalog.</div>';
    return;
  }

  const search = ($("#library-search")?.value || "").trim().toLowerCase();
  const muscle = $("#library-muscle")?.value || "all";
  const equipment = $("#library-equipment")?.value || "all";
  const type = $("#library-type")?.value || "all";
  const filtered = exerciseLibrary.filter(ex => {
    const text = ex.searchText || `${ex.name} ${ex.muscle} ${ex.equipment} ${ex.type} ${ex.secondary}`.toLowerCase();
    const matchesMuscle = muscle === "all" ||
      (muscle === "category:cardio" ? ex.category === "cardio" : ex.primaryMuscles.includes(muscle));
    return (!search || text.includes(search)) && matchesMuscle &&
      (equipment === "all" || ex.equipment === equipment) && (type === "all" || ex.type === type);
  });
  const visible = filtered.slice(0, libraryVisibleLimit);
  $("#library-count").textContent = `Showing ${visible.length.toLocaleString()} of ${filtered.length.toLocaleString()} exercises`;
  list.dataset.loadError = "";
  list.innerHTML = visible.length ? visible.map(ex => `
    <article class="library-card exercise-library-tile">
      <button class="library-card-main" type="button" data-action="exercise-details" data-id="${escapeHTML(ex.id)}" aria-label="View ${escapeHTML(ex.name)} details">
        <span class="library-card-copy"><strong>${escapeHTML(ex.name)}</strong><small>${escapeHTML(formatDisplayLabel(ex.muscle))}</small></span>
      </button>
    </article>`).join("") : empty("No exercises match those filters. Try a different search.");
  if (visible.length < filtered.length) {
    list.insertAdjacentHTML("beforeend", `<div class="library-load-more"><button class="button button-secondary" type="button" data-action="load-more-library">Show more exercises (${(filtered.length - visible.length).toLocaleString()} remaining)</button></div>`);
  }
}

async function ensureExerciseLibraryLoaded(forceReload = false) {
  if (libraryLoadInProgress) return;
  if (libraryLoaded && !forceReload) {
    renderExerciseLibrary();
    return;
  }
  libraryLoadInProgress = true;
  const list = $("#library-list");
  list.dataset.loadError = "";
  list.innerHTML = '<div class="empty-state" role="status">Loading the exercise library…</div>';
  $("#library-count").textContent = "Loading exercise catalog…";
  try {
    exerciseLibrary = await loadExerciseLibrary({ forceReload });
    libraryLoaded = true;
    initializeLibraryFilters();
    libraryVisibleLimit = LIBRARY_PAGE_SIZE;
    if (currentRoute === "library") renderExerciseLibrary();
  } catch (error) {
    console.error("Exercise catalog could not be loaded.", error);
    list.dataset.loadError = "true";
    list.innerHTML = '<div class="empty-state" role="alert">The exercise catalog could not be loaded. Your workouts and other app areas are still available. Check your connection and try again.<br><button class="button button-secondary" type="button" data-action="retry-library-load">Retry loading the library</button></div>';
    $("#library-count").textContent = "Exercise catalog unavailable";
  } finally {
    libraryLoadInProgress = false;
  }
}

function initializeLibraryFilters() {
  if (!libraryLoaded) return;
  // Group primary muscle filters by anatomical region so the dropdown is easier to scan.
  const muscleGroups = [
    { label: "Upper Body", values: ["chest", "lats", "middle back", "shoulders", "traps", "biceps", "triceps", "forearms"] },
    { label: "Lower Body", values: ["quadriceps", "hamstrings", "glutes", "calves", "adductors", "abductors"] },
    { label: "Core", values: ["abdominals", "lower back"] },
    { label: "Other", values: ["neck"] }
  ];
  const availableMuscles = new Set(exerciseLibrary.flatMap(ex => ex.primaryMuscles));
  const muscleSelect = $("#library-muscle");
  muscleSelect.innerHTML = `<option value="all">All muscle groups</option>` +
    muscleGroups.map(group => {
      const options = group.values.filter(value => availableMuscles.has(value));
      return options.length ? `<optgroup label="${group.label}">${options.map(value =>
        `<option value="${escapeHTML(value)}">${escapeHTML(value.replace(/\b\w/g, char => char.toUpperCase()))}</option>`
      ).join("")}</optgroup>` : "";
    }).join("") +
    (exerciseLibrary.some(ex => ex.category === "cardio")
      ? `<optgroup label="Cardio"><option value="category:cardio">Cardio exercises</option></optgroup>` : "");

  const otherFilters = [
    ["library-equipment", [...new Set(exerciseLibrary.map(ex => ex.equipment))].sort(), "equipment"],
    ["library-type", [...new Set(exerciseLibrary.map(ex => ex.type))].sort(), "types"]
  ];
  otherFilters.forEach(([id, values, label]) => {
    const select = $("#"+id);
    select.innerHTML = `<option value="all">All ${label}</option>` +
      values.map(value => {
        const label = id === "library-equipment" && String(value).toLowerCase() === "body only"
          ? "Bodyweight" : formatDisplayLabel(value);
        return `<option value="${escapeHTML(value)}">${escapeHTML(label)}</option>`;
      }).join("");
  });
}
function openExerciseLibrary(context = "active") {
  libraryContext = context;
  libraryReturnRoute = context === "routine" ? "routine-builder" : "active";
  if (context === "active" && !store.state.activeWorkout) {
    showToast("Start a workout before adding exercises."); return;
  }
  navigate("library");
}
async function addLibraryExercise(exercise, context = libraryContext) {
  if (context === "routine") {
    if (!routineBuilderDraft || currentRoute !== "library") {
      showToast("The workout draft is no longer available. Reopen the workout builder and try again.");
      navigate("workouts");
      return false;
    }
    routineBuilderDraft.exercises.push(createRoutineBuilderExercise(exercise));
    navigate("routine-builder");
    showToast(`${exercise.name} added to your workout.`);
    return true;
  }
  if (!store.state.activeWorkout || !Array.isArray(store.state.activeWorkout.exercises)) {
    showToast("Start a workout before adding exercises.");
    navigate("workouts");
    return false;
  }
  const newExercise = createWorkoutExercise({ ...exercise, trackingConfig: configuredTrackingConfig(exercise) });
  const saved = await store.update(state => {
    if (!state.activeWorkout || !Array.isArray(state.activeWorkout.exercises)) {
      throw new Error("The active workout is no longer available.");
    }
    state.activeWorkout.exercises.push(newExercise);
  });
  const addedInMemory = store.state.activeWorkout?.exercises?.some(item => item.id === newExercise.id) === true;
  if (!addedInMemory) {
    showToast(saveFailureMessage("Exercise addition"));
    return false;
  }
  navigate("active");
  showToast(saved ? `${exercise.name} added to your workout.` : `${exercise.name} was added in this tab but could not be saved. Export a recovery copy.`);
  return true;
}
function showExerciseDetails(exercise) {
  const detailContext = libraryContext;
  const trackingConfig = configuredTrackingConfig(exercise);
  const metricHistory = buildExerciseMetricHistory(performanceWorkouts(), { ...exercise, trackingConfig }, unitPreferences());
  const priorSessions = metricHistory.sessions;
  const selectedMetric = store.state.settings?.exerciseMetricSelections?.[exercise.id] || trackingConfig.defaultGraphMetric;
  const last = metricHistory.lastSession;
  const muscles = exercise.primaryMuscleLabels?.length ? exercise.primaryMuscleLabels : (exercise.primaryMuscles?.length ? exercise.primaryMuscles.map(formatMuscleName) : [exercise.muscle].filter(Boolean).map(formatMuscleName));
  const returnFocusTarget = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const appShell = $("#app-shell");
  const overlay = document.createElement("section");
  overlay.className = "exercise-detail-screen";
  overlay.id = "exercise-detail-screen";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "exercise-detail-title");
  const safeInstructions = normalizeExerciseInstructions(exercise.instructions);
  const secondaryMuscles = exercise.secondaryMuscleLabels?.length
    ? exercise.secondaryMuscleLabels
    : (Array.isArray(exercise.secondaryMuscles)
      ? exercise.secondaryMuscles
      : String(exercise.secondary || "").split(/[,;|]/).map(value => value.trim()).filter(Boolean))
      .filter(value => value && !/^(not specified|none|n\/a)/i.test(value))
      .map(formatMuscleName);
  const exerciseHeading = exercise.name;
  overlay.innerHTML = `
    <header class="exercise-detail-header">
      <button class="icon-button" type="button" data-action="close-exercise-details" aria-label="Back to exercise library">←</button>
      <span class="eyebrow">${escapeHTML(exerciseHeading)}</span>
      <span aria-hidden="true"></span>
    </header>
    <div class="exercise-detail-scroll">
      <section class="exercise-detail-hero">
        <h1 id="exercise-detail-title">${escapeHTML(exerciseHeading)}</h1>
        <div class="exercise-detail-tags"><span>${escapeHTML(String(exercise.equipment || "Equipment not specified").toLowerCase() === "body only" ? "Bodyweight" : formatDisplayLabel(exercise.equipment || "Equipment not specified"))}</span><span>${escapeHTML(formatDisplayLabel(exercise.type || "Strength"))}</span></div>
      </section>
      <nav class="exercise-detail-tabs" role="tablist" aria-label="Exercise information">
        <button class="exercise-detail-tab active" type="button" role="tab" id="detail-tab-summary" aria-selected="true" aria-controls="detail-panel-summary" data-detail-tab="summary">Summary</button>
        <button class="exercise-detail-tab" type="button" role="tab" id="detail-tab-howto" aria-selected="false" aria-controls="detail-panel-howto" data-detail-tab="howto">How To</button>
      </nav>
      <section class="exercise-detail-panel active" id="detail-panel-summary" role="tabpanel" aria-labelledby="detail-tab-summary" data-detail-panel="summary">
        <section class="exercise-detail-section">
          <div class="exercise-detail-section-heading"><p class="eyebrow">MUSCLE FOCUS</p></div>
          <div class="exercise-muscle-group"><strong>Primary</strong><div class="exercise-muscle-chips">${muscles.map(muscle=>`<span>${escapeHTML(formatMuscleName(muscle))}</span>`).join("") || "<span>Not specified</span>"}</div></div>
          ${secondaryMuscles.length ? `<div class="exercise-muscle-group"><strong>Secondary</strong><div class="exercise-muscle-chips">${secondaryMuscles.map(muscle=>`<span>${escapeHTML(muscle)}</span>`).join("")}</div></div>` : ""}
        </section>
        <section class="exercise-detail-section exercise-performance-section">
          <div class="exercise-detail-section-heading"><div><p class="eyebrow">YOUR TRAINING</p><h2>Performance History</h2></div><div class="exercise-detail-heading-actions"><span class="exercise-detail-count">${priorSessions.length} sessions</span><button type="button" class="link-button" data-action="configure-exercise-tracking" data-id="${escapeHTML(exercise.id)}">⚙ Configure tracking</button></div></div>
          <div id="exercise-history-stat-grid" class="exercise-history-stat-grid"></div>
          <div class="exercise-history-chart-heading"><div><p class="eyebrow">PERFORMANCE ANALYTICS</p><h3>Track a metric over time</h3></div><label class="metric-select-label">Metric<select id="exercise-history-metric" class="field-select">${metricHistory.availableMetrics.map(metricId => `<option value="${escapeHTML(metricId)}" ${metricId === selectedMetric ? "selected" : ""}>${escapeHTML(METRIC_DEFINITIONS[metricId]?.label || metricId)}</option>`).join("")}</select></label></div>
          <div class="exercise-history-periods" role="group" aria-label="Filter exercise progression by time period">
            <button type="button" class="exercise-history-period" data-history-period="1w" aria-label="1 week">1W</button>
            <button type="button" class="exercise-history-period active" data-history-period="1m" aria-label="1 month">1M</button>
            <button type="button" class="exercise-history-period" data-history-period="3m" aria-label="3 months">3M</button>
            <button type="button" class="exercise-history-period" data-history-period="6m" aria-label="6 months">6M</button>
            <button type="button" class="exercise-history-period" data-history-period="1y" aria-label="1 year">1Y</button>
            <button type="button" class="exercise-history-period" data-history-period="all" aria-label="All time">All</button>
          </div>
          <div id="exercise-strength-chart" class="exercise-strength-chart"></div>
          <div class="exercise-history-chart-heading"><div><p class="eyebrow">SESSION DETAILS</p><h3>Performance history</h3></div><span class="exercise-detail-count">${priorSessions.length} entries</span></div>
          <div id="exercise-metric-history-list" class="exercise-metric-history-list"></div>
        </section>
      </section>
      <section class="exercise-detail-panel" id="detail-panel-howto" role="tabpanel" aria-labelledby="detail-tab-howto" data-detail-panel="howto" hidden>
        <section class="exercise-detail-section">
          <div class="exercise-detail-section-heading"><div><p class="eyebrow">THE MOVEMENT</p><h2>How to perform</h2></div></div>
          ${safeInstructions.length
            ? `<ol class="exercise-instruction-list">${safeInstructions.map((line,index)=>`<li><span>${index+1}</span><p>${escapeHTML(line)}</p></li>`).join("")}</ol>`
            : `<p class="exercise-detail-muted">Instructions have not yet been added for this exercise.</p>`}
        </section>
        <section class="exercise-detail-section exercise-detail-tips"><p class="eyebrow">TRAINING NOTE</p><p>Use a controlled range of motion and choose a load that lets you maintain good technique throughout each set.</p></section>
      </section>
    </div>
    <footer class="exercise-detail-footer">
      <button class="button button-secondary" type="button" data-action="close-exercise-details">Close</button>
      <button class="button button-primary" type="button" data-action="detail-add-exercise" data-id="${escapeHTML(exercise.id)}">＋ Add to workout</button>
    </footer>`;
  overlay.exerciseMetricHistory = metricHistory;
  overlay.dataset.exerciseId = exercise.id || "";
  overlay.dataset.historyMetric = metricHistory.availableMetrics.includes(selectedMetric) ? selectedMetric : trackingConfig.defaultGraphMetric;
  document.body.append(overlay);
  bindExerciseDetailTabs(overlay);
  document.body.classList.add("exercise-detail-open");
  if (appShell) appShell.inert = true;
  const closeDetails = (restoreFocus = true) => {
    overlay.remove();
    document.body.classList.remove("exercise-detail-open");
    if (appShell) appShell.inert = false;
    if (closeActiveExerciseDetails === closeDetails) closeActiveExerciseDetails = null;
    if (restoreFocus && returnFocusTarget?.isConnected) returnFocusTarget.focus({ preventScroll: true });
  };
  closeActiveExerciseDetails = closeDetails;
  overlay.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeDetails();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...overlay.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter(element => !element.hidden && !element.closest("[hidden]") && element.getAttribute("aria-hidden") !== "true");
    if (!focusable.length) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && (document.activeElement === first || !overlay.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !overlay.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  });
  overlay.querySelectorAll('[data-action="close-exercise-details"]').forEach(button => {
    button.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      closeDetails();
    });
  });
  const addButton = overlay.querySelector('[data-action="detail-add-exercise"]');
  addButton.addEventListener("click", async event => {
    event.preventDefault();
    event.stopPropagation();
    if (addButton.disabled) return;
    addButton.disabled = true;
    addButton.textContent = "Adding…";
    try {
      const added = await addLibraryExercise(exercise, detailContext);
      if (added) closeDetails(false);
    } catch (error) {
      console.error("Could not add the selected exercise to the workout.", error);
      showToast("The exercise could not be added. Your workout has not been discarded; please try again.");
      addButton.disabled = false;
      addButton.textContent = "＋ Add to workout";
    }
  });
  const initialPeriod = "6m";
  $$('[data-history-period]', overlay).forEach(button => {
    const active = button.dataset.historyPeriod === initialPeriod;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  const metricSelect = overlay.querySelector("#exercise-history-metric");
  if (metricSelect) metricSelect.value = overlay.dataset.historyMetric;
  metricSelect?.addEventListener("change", async event => {
    const metricId = event.target.value;
    overlay.dataset.historyMetric = metricId;
    const saved = await store.update(state => {
      state.settings.exerciseMetricSelections ||= {};
      state.settings.exerciseMetricSelections[exercise.id] = metricId;
    });
    if (!saved) showToast(saveFailureMessage("Metric preference"));
    renderExercisePerformanceChart(overlay, overlay.dataset.historyPeriod || initialPeriod);
  });
  renderExercisePerformanceChart(overlay, initialPeriod);
  overlay.querySelector('[data-action="close-exercise-details"]').focus();
}

function ensureTrackingConfigDialog() {
  let dialog = $("#tracking-config-dialog");
  if (dialog) return dialog;
  dialog = document.createElement("dialog");
  dialog.id = "tracking-config-dialog";
  dialog.className = "tracking-config-dialog";
  dialog.innerHTML = `<form method="dialog" id="tracking-config-form" class="tracking-config-form">
    <header><p class="eyebrow">EXERCISE SETUP</p><h2 id="tracking-config-title">Tracking configuration</h2><p class="muted">Choose the metrics this exercise records and how its progress is measured.</p></header>
    <label class="field-label">Category<select id="tracking-category" class="field-select">${["strength","timed","distance_time","bodyweight","timed_repetition"].map(category=>`<option value="${category}">${category.replaceAll("_"," ").replace(/\b\w/g,char=>char.toUpperCase())}</option>`).join("")}</select></label>
    <div class="tracking-config-metric-list"><div class="tracking-config-columns"><span>Metric</span><span>Role</span><span>Supported units</span></div><div id="tracking-config-metrics"></div></div>
    <label class="field-label">Default graph metric<select id="tracking-default-metric" class="field-select"></select></label>
    <div class="tracking-config-toggles"><label><input id="tracking-supports-sets" type="checkbox"> Supports sets</label><label><input id="tracking-supports-intervals" type="checkbox"> Supports intervals</label><label><input id="tracking-allow-additional" type="checkbox"> Allow additional metrics</label></div>
    <footer><button type="button" class="button button-secondary" data-action="cancel-tracking-config">Cancel</button><button type="button" class="button button-primary" data-action="save-tracking-config">Save configuration</button></footer>
  </form>`;
  document.body.append(dialog);
  return dialog;
}

let trackingConfigTarget = null;
function renderTrackingConfigEditor(config) {
  const metricsNode = $("#tracking-config-metrics");
  const roles = Object.fromEntries(Object.keys(METRIC_DEFINITIONS).map(metricId => [metricId,
    config.requiredMetrics.includes(metricId) ? "required" : config.primaryMetrics.includes(metricId) ? "primary" : config.optionalMetrics.includes(metricId) ? "optional" : "none"]));
  metricsNode.innerHTML = Object.entries(METRIC_DEFINITIONS).map(([metricId, definition]) => {
    const units = definition.units;
    const allowed = config.supportedUnits?.[metricId] || units;
    return `<div class="tracking-config-metric-row"><strong>${escapeHTML(definition.label)}</strong><select class="field-select" data-config-role="${metricId}"><option value="none" ${roles[metricId]==="none"?"selected":""}>Not used</option><option value="primary" ${roles[metricId]==="primary"?"selected":""}>Primary</option><option value="optional" ${roles[metricId]==="optional"?"selected":""}>Optional</option><option value="required" ${roles[metricId]==="required"?"selected":""}>Required</option></select><div class="tracking-config-units">${units.map(unit=>`<label><input type="checkbox" data-config-unit="${metricId}" value="${escapeHTML(unit)}" ${allowed.includes(unit)?"checked":""}>${escapeHTML(unit)}</label>`).join("")}</div></div>`;
  }).join("");
  const refreshDefaultMetrics = () => {
    const selectedRoles = Object.fromEntries($$("[data-config-role]", metricsNode).map(select => [select.dataset.configRole, select.value]));
    const available = Object.entries(selectedRoles).filter(([, role]) => role !== "none").map(([id]) => id);
    const current = $("#tracking-default-metric").value || config.defaultGraphMetric;
    const next = available.includes(current) ? current : available[0];
    $("#tracking-default-metric").innerHTML = available.map(metricId => `<option value="${metricId}" ${next === metricId ? "selected" : ""}>${escapeHTML(METRIC_DEFINITIONS[metricId].label)}</option>`).join("");
  };
  $("#tracking-default-metric").innerHTML = Object.entries(roles).filter(([, role]) => role !== "none").map(([metricId]) => `<option value="${metricId}" ${config.defaultGraphMetric === metricId ? "selected" : ""}>${escapeHTML(METRIC_DEFINITIONS[metricId].label)}</option>`).join("");
  $$("[data-config-role]", metricsNode).forEach(select => select.addEventListener("change", refreshDefaultMetrics));
  $("#tracking-supports-sets").checked = config.supportsSets;
  $("#tracking-supports-intervals").checked = config.supportsIntervals;
  $("#tracking-allow-additional").checked = config.allowAdditionalMetrics;
}

function openTrackingConfigurationEditor(exercise, builderExerciseId = null) {
  const config = structuredClone(exercise.trackingConfig || configuredTrackingConfig(exercise));
  trackingConfigTarget = { exerciseId: builderExerciseId ? (exercise.exerciseId || null) : (exercise.id || exercise.exerciseId || null), builderExerciseId, exerciseName: exercise.name, originalExercise: builderExerciseId ? null : exercise };
  const dialog = ensureTrackingConfigDialog();
  $("#tracking-config-title").textContent = `${exercise.name} tracking`;
  $("#tracking-category").value = config.category;
  renderTrackingConfigEditor(config);
  $("#tracking-category").onchange = event => renderTrackingConfigEditor(createTrackingConfig(event.target.value));
  dialog.dataset.originalConfig = JSON.stringify(config);
  dialog.showModal();
}

async function saveTrackingConfiguration() {
  const dialog = $("#tracking-config-dialog");
  if (!trackingConfigTarget || !dialog) return;
  const primaryMetrics = [];
  const optionalMetrics = [];
  const requiredMetrics = [];
  $$("[data-config-role]", dialog).forEach(select => {
    const metricId = select.dataset.configRole;
    if (select.value === "primary") primaryMetrics.push(metricId);
    if (select.value === "optional") optionalMetrics.push(metricId);
    if (select.value === "required") { primaryMetrics.push(metricId); requiredMetrics.push(metricId); }
  });
  const available = [...primaryMetrics, ...optionalMetrics];
  const nonRecordedPrimary = primaryMetrics.find(metricId => METRIC_DEFINITIONS[metricId]?.kind !== "recorded");
  if (nonRecordedPrimary) {
    showToast(`${METRIC_DEFINITIONS[nonRecordedPrimary].label} is calculated or aggregated. Keep it optional instead of making it a manual input.`);
    return;
  }
  if (!available.length) { showToast("Select at least one tracking metric."); return; }
  if (!available.includes($("#tracking-default-metric").value)) { showToast("Choose a default graph metric that is enabled above."); return; }
  const supportedUnits = {};
  $$("[data-config-unit]", dialog).forEach(box => {
    if (!box.checked) return;
    supportedUnits[box.dataset.configUnit] ||= [];
    supportedUnits[box.dataset.configUnit].push(box.value);
  });
  for (const metricId of available) {
    const canonical = METRIC_DEFINITIONS[metricId].canonicalUnit;
    if (!supportedUnits[metricId]?.length) { showToast(`Choose at least one unit for ${METRIC_DEFINITIONS[metricId].label}.`); return; }
  }
  const config = createTrackingConfig($("#tracking-category").value, {
    primaryMetrics, optionalMetrics, requiredMetrics, supportedUnits,
    defaultGraphMetric: $("#tracking-default-metric").value,
    supportsSets: $("#tracking-supports-sets").checked,
    supportsIntervals: $("#tracking-supports-intervals").checked,
    allowAdditionalMetrics: $("#tracking-allow-additional").checked
  });
  const target = trackingConfigTarget;
  if (target.builderExerciseId && routineBuilderDraft) {
    const draftExercise = routineBuilderDraft.exercises.find(item => item.id === target.builderExerciseId);
    if (draftExercise) {
      draftExercise.trackingConfig = config;
      const previous = draftExercise.setConfigurations;
      const count = config.supportsSets ? Math.max(1, previous.length) : Math.max(1, previous.length);
      draftExercise.setConfigurations = Array.from({ length: count }, (_, index) => {
        const current = previous[index] || previous.at(-1) || { id: createId(), metrics: {} };
        const metrics = {};
        for (const metricId of getInputMetrics(config)) {
          if (current.metrics?.[metricId]) metrics[metricId] = current.metrics[metricId];
          else if (config.primaryMetrics.includes(metricId)) {
            metrics[metricId] = { value: metricId === "reps" ? 10 : 0, unit: canonicalMetricUnit(metricId), source: "recorded" };
          }
        }
        return { ...current, metrics };
      });
    }
  }
  const saved = await store.update(state => {
    if (target.exerciseId) {
      state.settings.exerciseTrackingConfigs ||= {};
      state.settings.exerciseTrackingConfigs[target.exerciseId] = config;
    }
  });
  if (!saved) { showToast(saveFailureMessage("Exercise tracking configuration")); return; }
  dialog.close();
  if (currentRoute === "routine-builder") renderRoutineBuilder();
  if (target.builderExerciseId && routineBuilderDraft) renderRoutineBuilder();
  if (target.originalExercise && $("#exercise-detail-screen")) {
    closeActiveExerciseDetails?.(false);
    showExerciseDetails({ ...target.originalExercise, trackingConfig: config });
  }
  showToast("Exercise tracking configuration saved.");
  trackingConfigTarget = null;
}

async function migrateLegacyFoodDates() {
  if (Number(store.state.settings?.dateKeyVersion) >= 2) return;
  const changes = [];
  let unresolved = 0;
  store.state.foods.forEach((food, index) => {
    if (!food || typeof food.date !== "string" || /^\d{4}-\d{2}-\d{2}$/.test(food.date)) return;
    const converted = parseLocaleDateKey(food.date, navigator.language || "en-US");
    if (converted) changes.push({ index, original: food.date, converted });
    else unresolved += 1;
  });
  const saved = await store.update(state => {
    changes.forEach(({ index, original, converted }) => {
      const food = state.foods[index];
      if (food && food.date === original) {
        food.legacyDate = original;
        food.date = converted;
      }
    });
    state.settings.dateKeyVersion = 2;
    state.settings.unmigratedFoodDateCount = unresolved;
  });
  if (!saved) updateSaveStatusFromStore("food-date-migration");
}

function renderNutrition() {
  const foods = store.state.foods.filter(f=>f.date===todayKey());
  const totals = foods.reduce((a,f)=>({calories:a.calories+Number(f.calories||0),protein:a.protein+Number(f.protein||0),carbs:a.carbs+Number(f.carbs||0),fat:a.fat+Number(f.fat||0)}),{calories:0,protein:0,carbs:0,fat:0});
  $("#calories-total").textContent = fmt(totals.calories);
  $("#protein-total").textContent = `${fmt(totals.protein)}g`; $("#carbs-total").textContent = `${fmt(totals.carbs)}g`; $("#fat-total").textContent = `${fmt(totals.fat)}g`;
  $("#food-list").innerHTML = foods.length ? foods.map(f=>`<article class="list-row"><div><strong>${escapeHTML(f.name)}</strong><small>${escapeHTML(f.meal)} · P ${fmt(f.protein)}g · C ${fmt(f.carbs)}g · F ${fmt(f.fat)}g</small></div><strong>${fmt(f.calories)} kcal</strong></article>`).join("") : empty("No food logged today. Add your first meal.");
}
function renderProgress() {
  const workouts=store.state.workouts;
  $("#progress-sessions").textContent=workouts.length;
  $("#progress-sets").textContent=workouts.reduce((s,w)=>s+(w.completedSets||0),0);
  $("#progress-volume").textContent=fmt(displayWeight(workouts.reduce((s,w)=>s+workoutVolumeKilograms(w),0)));
  $("#progress-history").innerHTML=workouts.length?workouts.slice().sort((a,b)=>new Date(b.completedAt)-new Date(a.completedAt)).slice(0,10).map(workoutRow).join(""):empty("Complete workouts to start building your training history.");
  $$('[data-progress-period]').forEach(button => {
    const active = button.dataset.progressPeriod === progressHistoryPeriod;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  renderProgressChart(progressHistoryPeriod, progressSelectedSessionId);
}

function renderProgressChart(period = "6m", selectedSessionId = null, restorePointFocus = false) {
  const target = $("#progress-strength-chart");
  if (!target) return;

  const history = store.state.workouts
    .map(workout => {
      const timestamp = new Date(workout.completedAt).getTime();
      return {
        id: String(workout.id || ""),
        name: String(workout.name || "Workout"),
        timestamp,
        date: new Date(timestamp),
        volumeKg: workoutVolumeKilograms(workout)
      };
    })
    .filter(session => session.id && Number.isFinite(session.timestamp))
    .sort((a, b) => a.timestamp - b.timestamp);
  const now = new Date();
  const { sessions, dateAxis } = getHistoryChartView(history, period, now);
  const unit = currentWeightUnit();
  const labels = { "1w": "1 week", "1m": "1 month", "3m": "3 months", "6m": "6 months", "1y": "1 year", all: "all time" };

  if (!sessions.length) {
    const message = history.length
      ? `No completed workouts in the last ${labels[period] || "selected period"}. Try a longer time range.`
      : "Your completed workout volume will appear here after you finish your first session.";
    target.innerHTML = `<div class="exercise-history-chart-empty">${escapeHTML(message)}</div>`;
    return;
  }

  const plotSessions = sessions.map(session => ({
    ...session,
    chartValue: displayWeight(session.volumeKg)
  }));
  const selected = plotSessions.find(session => session.id === selectedSessionId) || plotSessions.at(-1);
  progressSelectedSessionId = selected.id;
  const fullDate = date => date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });

  renderHistoryLineChart(target, {
    sessions: plotSessions,
    selectedSessionId: selected.id,
    axisTitle: `Training volume (${unit} × reps)`,
    ariaLabel: "Completed training volume for each workout session",
    formatValue: formatWeight,
    pointDescription: (session, formatDate, format) =>
      `${formatDate(session.date)}: ${format(session.chartValue)} ${unit} times reps — ${session.name}`,
    selectedDetails: session => [
      { label: "SESSION DATE", value: fullDate(session.date) },
      { label: session.name, value: `${formatWeight(session.chartValue)} ${unit} × reps` }
    ],
    onSelect: id => renderProgressChart(progressHistoryPeriod, id, true),
    restorePointFocus,
    dateAxis
  });
}

function renderGoals() {
  const goals=store.state.goals;
  const active=goals.filter(g=>Number(g.current)<Number(g.target));
  const completed=goals.length-active.length;
  $("#goal-overview").innerHTML = `<article class="goal-stat-card"><span class="metric-label">TOTAL GOALS</span><strong>${goals.length}</strong></article><article class="goal-stat-card"><span class="metric-label">IN PROGRESS</span><strong>${active.length}</strong></article><article class="goal-stat-card"><span class="metric-label">COMPLETED</span><strong>${completed}</strong></article>`;
  const visible=goals.filter(g=>goalFilter==="all" || (goalFilter==="active" ? Number(g.current)<Number(g.target) : Number(g.current)>=Number(g.target)));
  $("#goal-count").textContent=`${visible.length} shown`;
  $$(".filter-chip").forEach(b=>b.classList.toggle("active",b.dataset.goalFilter===goalFilter));
  $("#goal-list").innerHTML=visible.length?visible.map(g=>{
    const pct=Math.min(100,Math.max(0,Number(g.current)/Math.max(1,Number(g.target))*100));
    const done=pct>=100;
    const deadline=g.deadline?`Due ${new Date(`${g.deadline}T12:00:00`).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}`:"No deadline";
    return `<article class="goal-card ${done?"goal-complete":""}">
      <div class="goal-card-top"><span class="goal-category">${escapeHTML(g.category||"Personal")}</span><span class="goal-status">${done?"✓ COMPLETED":"IN PROGRESS"}</span></div>
      <h3>${escapeHTML(g.name)}</h3><p class="goal-description">${escapeHTML(g.description||"Keep working toward this target.")}</p>
      <div class="goal-progress-label"><strong>${fmt(g.current)} <small>/ ${fmt(g.target)} ${escapeHTML(g.unit)}</small></strong><b>${Math.round(pct)}%</b></div>
      <div class="progress-track"><span style="width:${pct}%"></span></div>
      <div class="goal-card-footer"><span>${deadline}</span><div><button class="link-button" data-action="update-goal" data-id="${g.id}">Update progress</button><button class="link-button" data-action="edit-goal" data-id="${g.id}">Edit</button><button class="link-button" data-action="delete-goal" data-id="${g.id}">Delete</button></div></div>
    </article>`;
  }).join(""):empty(goalFilter==="completed"?"No completed goals yet. Keep going.":"No goals in this view. Create a goal to give your training direction.");
}
function render() {
  if(currentRoute==="home") renderHome();
  if(currentRoute==="workouts") renderWorkoutLanding();
  if(currentRoute==="routine-builder") renderRoutineBuilder();
  if(currentRoute==="active") renderActiveWorkout();
  if(currentRoute==="library") renderExerciseLibrary();
  if(currentRoute==="nutrition") renderNutrition();
  if(currentRoute==="progress") renderProgress();
  if(currentRoute==="goals") renderGoals();
  if(currentRoute==="profile") {
    const prefs = unitPreferences();
    $("#unit-setting").value = prefs.weight;
    $("#distance-unit-setting").value = prefs.distance;
    $("#duration-unit-setting").value = prefs.duration;
    $("#pace-unit-setting").value = prefs.pace;
    $("#speed-unit-setting").value = prefs.speed;
    if ($("#elevation-unit-setting")) $("#elevation-unit-setting").value = prefs.elevation;
    const isMetric = prefs.weight === "kg" && prefs.distance === "km" && prefs.pace === "min/km" && prefs.speed === "km/h";
    const isImperial = prefs.weight === "lb" && prefs.distance === "mi" && prefs.pace === "min/mi" && prefs.speed === "mph";
    $("#unit-system-setting").value = isMetric ? "metric" : isImperial ? "imperial" : "custom";
    updateDataIntegrityPanel();
  }
}

async function startWorkout(starter=false, routine=null) {
  if(store.state.activeWorkout){navigate("active");return;}
  const source = routine
    ? routine.exercises.map(ex => ({ ...ex, weight: ex.weightUnit === "kg" ? Number(ex.weight) : toKilograms(Number(ex.weight) || 0, ex.weightUnit === "lb" ? "lb" : currentWeightUnit()) }))
    : (starter ? starterExercises.map(ex => ({ ...ex, weight: toKilograms(ex.weight, "lb") })) : []);
  const workout=attachWorkoutTemplate(createWorkout(routine?.name || (starter?"Strength foundation":"Freestyle workout"),source), routine);
  const saved = await store.update(s=>{s.activeWorkout=workout;});
  navigate("active");
  showToast(saved ? "Workout started and saved." : saveFailureMessage("Workout"));
}
function createRoutineBuilderExercise(exercise) {
  const config = configuredTrackingConfig(exercise);
  const entryCount = config.supportsSets ? 3 : 1;
  const defaultMetrics = Object.fromEntries(getInputMetrics(config).filter(metricId => config.primaryMetrics.includes(metricId)).map(metricId => {
    const defaults = { weight: 0, reps: 10, distance: 0, duration: 0, pace: 0, speed: 0 };
    return [metricId, { value: defaults[metricId] ?? 0, unit: canonicalMetricUnit(metricId), source: "recorded" }];
  }));
  return {
    id: createId(), exerciseId: exercise.id || exercise.exerciseId || null,
    name: String(exercise.name || "").trim(),
    muscle: exercise.muscle || exercise.primaryMuscleLabels?.[0] || "General",
    trackingConfig: config,
    setConfigurations: Array.from({ length: entryCount }, () => ({ id: createId(), weight: 0, weightUnit: "kg", reps: 10, metrics: structuredClone(defaultMetrics) }))
  };
}

function routineExerciseToBuilder(exercise) {
  const config = recordTrackingConfig(exercise);
  const configuredSets = Array.isArray(exercise.setConfigurations) && exercise.setConfigurations.length
    ? exercise.setConfigurations
    : Array.isArray(exercise.entries) && exercise.entries.length
      ? exercise.entries
      : Array.from({ length: Math.max(1, Math.min(30, Number(exercise.sets) || (config.supportsSets ? 3 : 1))) }, () => ({
          weight: exercise.weight ?? 0, weightUnit: exercise.weightUnit || "kg", reps: exercise.reps ?? 10
        }));
  return {
    ...exercise,
    id: exercise.id || createId(), exerciseId: exercise.exerciseId || exercise.sourceExerciseId || null,
    name: exercise.name, muscle: exercise.muscle || "General", trackingConfig: config,
    setConfigurations: configuredSets.map(set => {
      const metrics = set.metrics && typeof set.metrics === "object" ? structuredClone(set.metrics) : {};
      if (config.primaryMetrics.includes("weight") && !metrics.weight) {
        const kg = set.weightUnit === "lb" ? toKilograms(Number(set.weight) || 0, "lb") : Number(set.weight) || 0;
        metrics.weight = { value: kg, unit: "kg", source: "recorded" };
      }
      if (config.primaryMetrics.includes("reps") && !metrics.reps) metrics.reps = { value: Number(set.reps ?? 10), unit: "reps", source: "recorded" };
      return { id: set.id || createId(), weight: set.weightUnit === "lb" ? toKilograms(Number(set.weight) || 0, "lb") : Number(set.weight) || 0,
        weightUnit: "kg", reps: Number(set.reps ?? 10), metrics };
    })
  };
}

function createRoutine(routine = null) {
  editingRoutineId = routine?.id || null;
  routineBuilderDraft = {
    id: editingRoutineId || createId(),
    name: routine?.name || "",
    notes: routine?.notes ?? routine?.description ?? "",
    exercises: routine ? routine.exercises.map(routineExerciseToBuilder) : []
  };
  routineBuilderDraft.initialSignature = JSON.stringify({ name: routineBuilderDraft.name, notes: routineBuilderDraft.notes, exercises: routineBuilderDraft.exercises });
  navigate("routine-builder");
  $("#routine-builder-name")?.focus({ preventScroll: true });
}

function renderRoutineBuilder() {
  if (!routineBuilderDraft) { navigate("workouts"); return; }
  const draft = routineBuilderDraft;
  $("#routine-builder-title").textContent = editingRoutineId ? "Edit custom workout" : "Create custom workout";
  $("#routine-builder-name").value = draft.name;
  $("#routine-builder-notes").value = draft.notes;
  const count = draft.exercises.length;
  $("#routine-builder-exercise-count").textContent = count ? `${count} ${count === 1 ? "exercise" : "exercises"} · ${draft.exercises.reduce((sum, exercise) => sum + exercise.setConfigurations.length, 0)} planned entries` : "Add exercises to build your workout.";
  $("#routine-builder-exercise-list").innerHTML = count ? draft.exercises.map((exercise, exerciseIndex) => {
    const config = exercise.trackingConfig || getExerciseTrackingConfig(exercise);
    const metrics = getInputMetrics(config);
    const builderEntryKind = config.supportsSets ? "set" : config.supportsIntervals ? "interval" : "entry";
    const header = metrics.map(metricId => `<span>${escapeHTML(metricInputLabel(metricId, getMetricUnit(metricId, unitPreferences(), config.supportedUnits)).toUpperCase())}</span>`).join("");
    const rows = exercise.setConfigurations.map((set,setIndex) => {
      const fields = metrics.map(metricId => {
        const unit = getMetricUnit(metricId, unitPreferences(), config.supportedUnits);
        const saved = set.metrics?.[metricId];
        let value = saved ? metricFromCanonical(metricId, saved.value, unit) : metricId === "weight" ? displayRecordWeight(set.weight, set.weightUnit) : metricId === "reps" ? set.reps : "";
        const step = ["weight", "distance", "duration", "pace", "speed", "elevation", "power"].includes(metricId) ? "0.01" : "1";
        return `<input class="set-input routine-config-input" type="number" min="0" step="${step}" inputmode="decimal" data-builder-metric="${escapeHTML(metricId)}" data-builder-field="${metricId === "weight" || metricId === "reps" ? metricId : ""}" data-builder-unit="${escapeHTML(unit)}" data-exercise-id="${escapeHTML(exercise.id)}" data-set-id="${escapeHTML(set.id)}" aria-label="${escapeHTML(exercise.name)} ${escapeHTML(metricInputLabel(metricId))} ${setIndex + 1}" value="${escapeHTML(value)}">`;
      }).join("");
      return `<div class="routine-set-row adaptive-routine-set-row" style="grid-template-columns:36px repeat(${metrics.length},minmax(0,1fr)) 36px"><span class="routine-set-number">${setIndex + 1}</span>${fields}<button class="builder-remove-set" type="button" data-action="builder-remove-set" data-exercise-id="${escapeHTML(exercise.id)}" data-set-id="${escapeHTML(set.id)}" aria-label="Remove entry ${setIndex + 1} from ${escapeHTML(exercise.name)}" ${exercise.setConfigurations.length === 1 ? "disabled" : ""}>×</button></div>`;
    }).join("");
    return `<article class="routine-builder-exercise-card" data-builder-exercise="${escapeHTML(exercise.id)}">
      <header class="routine-builder-exercise-heading"><div class="routine-builder-exercise-title"><span class="routine-builder-exercise-number">${exerciseIndex + 1}</span><div><h3>${escapeHTML(exercise.name)}</h3><small>${escapeHTML(formatDisplayLabel(exercise.muscle || "General"))} · ${escapeHTML(config.category.replaceAll("_", " "))}</small></div></div>
        <div class="routine-builder-card-actions"><button class="builder-icon-button" type="button" data-action="builder-configure-exercise" data-id="${escapeHTML(exercise.id)}" aria-label="Configure tracking for ${escapeHTML(exercise.name)}">⚙</button><button class="builder-icon-button" type="button" data-action="builder-move-exercise" data-id="${escapeHTML(exercise.id)}" data-direction="up" aria-label="Move ${escapeHTML(exercise.name)} up" ${exerciseIndex === 0 ? "disabled" : ""}>↑</button><button class="builder-icon-button" type="button" data-action="builder-move-exercise" data-id="${escapeHTML(exercise.id)}" data-direction="down" aria-label="Move ${escapeHTML(exercise.name)} down" ${exerciseIndex === count - 1 ? "disabled" : ""}>↓</button><button class="builder-icon-button builder-remove-button" type="button" data-action="builder-remove-exercise" data-id="${escapeHTML(exercise.id)}" aria-label="Remove ${escapeHTML(exercise.name)}">×</button></div>
      </header>
      <div class="routine-set-table adaptive-routine-set-table"><div class="routine-set-header" style="grid-template-columns:36px repeat(${metrics.length},minmax(0,1fr)) 36px"><span>${builderEntryKind.toUpperCase()}</span>${header}<span></span></div>${rows}</div>
      <div class="routine-builder-card-footer">${config.supportsSets || config.supportsIntervals ? `<button class="link-button" type="button" data-action="builder-add-set" data-id="${escapeHTML(exercise.id)}" ${exercise.setConfigurations.length >= 30 ? "disabled" : ""}>＋ Add ${config.supportsSets ? "set" : "interval"}</button>` : ""}<span>${exercise.setConfigurations.length} ${config.supportsSets ? "sets" : config.supportsIntervals ? "intervals" : "entries"}</span>${config.allowAdditionalMetrics ? `<label class="adaptive-add-metric"><span>Add metric</span><select class="field-select" data-builder-add-metric="${escapeHTML(exercise.id)}"><option value="">Choose metric…</option>${Object.entries(METRIC_DEFINITIONS).filter(([metricId, definition]) => definition.kind === "recorded" && !getInputMetrics(config).includes(metricId)).map(([metricId, definition]) => `<option value="${escapeHTML(metricId)}">${escapeHTML(definition.label)}</option>`).join("")}</select></label>` : ""}</div>
    </article>`;
  }).join("") : `<div class="routine-builder-empty"><strong>No exercises added yet</strong><p>Browse the exercise library and add the movements you want in this workout.</p><button class="button button-secondary" type="button" data-action="builder-add-exercise">＋ Browse exercise library</button></div>`;
}

async function saveRoutineBuilder() {
  const draft = routineBuilderDraft;
  if (!draft) return;
  const name = draft.name.trim();
  if (!name) {
    $("#routine-builder-name").focus();
    showToast("Enter a workout name before saving.");
    return;
  }
  if (!draft.exercises.length) {
    showToast("Add at least one exercise before saving.");
    return;
  }
  for (const exercise of draft.exercises) {
    const config = exercise.trackingConfig || getExerciseTrackingConfig(exercise);
    if (!exercise.name || !exercise.setConfigurations.length || exercise.setConfigurations.some(set =>
      config.requiredMetrics.some(metricId => {
        const value = set.metrics?.[metricId]?.value ?? (metricId === "weight" ? set.weight : metricId === "reps" ? set.reps : undefined);
        return !isValidRequiredMetricValue(metricId, value);
      }))) {
      showToast(`Check the required tracking values for ${exercise.name || "each exercise"}.`);
      return;
    }
  }
  const exercises = draft.exercises.map(exercise => {
    const config = exercise.trackingConfig || getExerciseTrackingConfig(exercise);
    const setConfigurations = exercise.setConfigurations.map(set => ({
      id: set.id || createId(),
      reps: Number(set.metrics?.reps?.value ?? set.reps ?? 0),
      weight: Number(set.metrics?.weight?.value ?? set.weight ?? 0),
      weightUnit: "kg",
      metrics: Object.fromEntries(Object.entries(set.metrics || {}).filter(([, metric]) =>
        metric && metric.value !== "" && metric.value !== undefined && Number.isFinite(Number(metric.value)))),
      completed: false
    }));
    return {
      ...exercise,
      id: exercise.id,
      exerciseId: exercise.exerciseId || null,
      name: exercise.name,
      muscle: exercise.muscle || "General",
      trackingConfig: structuredClone(config),
      sets: setConfigurations.length,
      reps: setConfigurations[0].reps,
      weight: setConfigurations[0].weight,
      weightUnit: "kg",
      setConfigurations
    };
  });
  const priorRoutine = store.state.routines.find(item => item.id === draft.id) || {};
  const record = {
    ...priorRoutine,
    id: draft.id,
    name,
    notes: draft.notes.trim(),
    description: draft.notes.trim(),
    exercises,
    updatedAt: new Date().toISOString()
  };
  const wasEditing = Boolean(editingRoutineId);
  const saved = await store.update(state => {
    const index = state.routines.findIndex(item => item.id === record.id);
    if (index >= 0) state.routines[index] = record;
    else state.routines.unshift(record);
    if (state.activeWorkout?.routineId === record.id) state.activeWorkout.workoutNotes = record.notes;
  });
  routineBuilderDraft = null;
  editingRoutineId = null;
  navigate("workouts");
  showToast(saved ? (wasEditing ? "Workout updated." : "Custom workout saved.") : saveFailureMessage("Workout"));
}

function cancelRoutineBuilder() {
  if (routineBuilderDraft) {
    const signature = JSON.stringify({ name: routineBuilderDraft.name, notes: routineBuilderDraft.notes, exercises: routineBuilderDraft.exercises });
    if (signature !== routineBuilderDraft.initialSignature && !confirm("Discard this workout draft? Your changes have not been saved.")) return;
  }
  routineBuilderDraft = null;
  editingRoutineId = null;
  navigate("workouts");
}

function addExercise() {
  openForm("ADD EXERCISE","Add an exercise","Add to workout",[
    {name:"name",label:"Exercise name",required:true,placeholder:"e.g. Dumbbell Shoulder Press"},
    {name:"muscle",label:"Primary muscle group",placeholder:"e.g. Shoulders"},
    {name:"sets",label:"Planned sets",type:"number",min:1}
  ],async values=>{
    if(!values.name.trim()) return false;
    const saved = await store.update(s=>{s.activeWorkout.exercises.push({id:createId(),name:values.name.trim(),muscle:values.muscle.trim()||"General",expanded:true,sets:Array.from({length:Math.max(1,Math.min(30,+values.sets||3))},()=>({id:createId(),weight:0,weightUnit:"kg",reps:10,completed:false}))});});
    renderActiveWorkout();showToast(saved ? "Exercise added." : saveFailureMessage("Exercise"));return true;
  });
}
function openForm(eyebrow,title,submitLabel,fields,onSubmit) {
  $("#dialog-eyebrow").textContent=eyebrow;$("#dialog-title").textContent=title;$("#dialog-submit").textContent=submitLabel;
  $("#dialog-fields").innerHTML=fields.map(field=>`<label class="field-label">${escapeHTML(field.label)}${field.type==="select"?`<select class="field-select" name="${field.name}">${field.options.map(o=>`<option value="${escapeHTML(o.value)}">${escapeHTML(o.label)}</option>`).join("")}</select>`:`<input class="field-input" name="${field.name}" type="${field.type||"text"}" ${field.required?"required":""} ${field.min!==undefined?`min="${field.min}"`:""} ${field.step!==undefined?`step="${field.step}"`:field.type==="number"?`step="any"`:""} placeholder="${escapeHTML(field.placeholder||"")}">`}</label>`).join("");
  dialogSubmit=onSubmit;$("#entry-dialog").showModal();
}
$("#entry-form").addEventListener("submit",async event=>{
  event.preventDefault();const values=Object.fromEntries(new FormData(event.currentTarget).entries());
  try { if(await dialogSubmit?.(values)!==false) $("#entry-dialog").close(); }
  catch (error) { console.error("Could not complete this form action.", error); showToast("The change could not be completed. Your existing data has not been replaced."); }
});
function addFood() {
  openForm("FOOD JOURNAL","Add food","Save food",[
    {name:"name",label:"Food / meal item",required:true,placeholder:"e.g. Grilled chicken and rice"},
    {name:"meal",label:"Meal",type:"select",options:[{value:"Breakfast",label:"Breakfast"},{value:"Lunch",label:"Lunch"},{value:"Dinner",label:"Dinner"},{value:"Snack",label:"Snack"}]},
    {name:"calories",label:"Calories (kcal)",type:"number",min:0,required:true},
    {name:"protein",label:"Protein (g)",type:"number",min:0},{name:"carbs",label:"Carbs (g)",type:"number",min:0},{name:"fat",label:"Fat (g)",type:"number",min:0}
  ],async v=>{if(!v.name.trim())return false;const saved=await store.update(s=>s.foods.push({id:createId(),name:v.name.trim(),meal:v.meal,date:todayKey(),calories:+v.calories||0,protein:+v.protein||0,carbs:+v.carbs||0,fat:+v.fat||0}));renderNutrition();showToast(saved?"Food entry saved.":saveFailureMessage("Food entry"));return true;});
}
function addGoal(existing=null) {
  openForm(existing?"EDIT GOAL":"GOAL PLANNING",existing?"Update your goal":"Create a meaningful goal",existing?"Save goal":"Create goal",[
    {name:"name",label:"Goal name",required:true,placeholder:"e.g. Bench press 225 lb"},
    {name:"category",label:"Goal category",type:"select",options:["Strength","Workout consistency","Body composition","Nutrition","Endurance","Mobility","Personal"].map(x=>({value:x,label:x}))},
    {name:"description",label:"Why this goal matters (optional)",placeholder:"Add a little context or motivation"},
    {name:"current",label:"Current progress",type:"number",min:0},
    {name:"target",label:"Target value",type:"number",min:1,required:true},
    {name:"unit",label:"Measurement",required:true,placeholder:"lb, workouts, miles, days..."},
    {name:"deadline",label:"Target date",type:"date"}
  ],async v=>{
    if(!v.name.trim()||+v.target<=0||+v.current<0){showToast("Check the goal name and target values.");return false;}
    const record={id:existing?.id||createId(),name:v.name.trim(),category:v.category,description:v.description.trim(),current:+v.current||0,target:+v.target,unit:v.unit.trim(),deadline:v.deadline||"",updatedAt:new Date().toISOString()};
    const saved=await store.update(s=>{const index=s.goals.findIndex(g=>g.id===record.id);if(index>=0)s.goals[index]=record;else s.goals.unshift(record);});
    renderGoals();showToast(saved?(existing?"Goal updated.":"Goal created."):saveFailureMessage("Goal"));return true;
  });
  if(existing){const form=$("#dialog-fields");for(const [key,value] of Object.entries(existing)){const input=form.querySelector(`[name="${key}"]`);if(input)input.value=value??"";}}
}
async function finishWorkout() {
  await flushActiveSessionNoteSave();
  const w=store.state.activeWorkout;if(!w)return;
  if(totalCompletedSets(w)===0&&!confirm("No sets are marked complete. Finish this workout anyway?"))return;
  if(totalCompletedSets(w)<totalSets(w)&&!confirm("Some sets are incomplete. Finish this workout anyway? Incomplete sets will remain incomplete."))return;
  const normalizedWorkout = structuredClone(w);
  normalizedWorkout.exercises.forEach(exercise => exercise.sets.forEach(set => {
    if (set.weightUnit !== "kg") {
      const sourceUnit = set.weightUnit === "lb" ? "lb" : currentWeightUnit();
      set.weight = toKilograms(Number(set.weight) || 0, sourceUnit);
      set.weightUnit = "kg";
    }
  }));
  const completed=completeWorkout(normalizedWorkout);
  const saved=await store.update(s=>{s.workouts.push(completed);s.activeWorkout=null;});
  navigate("workouts");showToast(saved?"Workout saved to history.":saveFailureMessage("Workout history entry"));
}

document.addEventListener("click",async event=>{
  const progressPeriod = event.target.closest("[data-progress-period]");
  if (progressPeriod) {
    progressHistoryPeriod = progressPeriod.dataset.progressPeriod;
    progressSelectedSessionId = null;
    $$('[data-progress-period]').forEach(button => {
      const active = button.dataset.progressPeriod === progressHistoryPeriod;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    renderProgressChart(progressHistoryPeriod);
    return;
  }
  const historyPeriod=event.target.closest("[data-history-period]");
  if(historyPeriod){
    const screen=$("#exercise-detail-screen");
    if(!screen)return;
    const period=historyPeriod.dataset.historyPeriod;
    $$('[data-history-period]',screen).forEach(button=>{
      const active=button.dataset.historyPeriod===period;
      button.classList.toggle("active",active);
      button.setAttribute("aria-pressed",String(active));
    });
    renderExercisePerformanceChart(screen,period);
    return;
  }
  const route=event.target.closest("[data-route]");if(route){navigate(route.dataset.route);return;}
  const goalTab=event.target.closest("[data-goal-filter]");if(goalTab){goalFilter=goalTab.dataset.goalFilter;renderGoals();return;}
  const action=event.target.closest("[data-action]");if(!action)return;
  const {action:kind,id,exerciseId,setId}=action.dataset;
  if(kind==="builder-cancel") { cancelRoutineBuilder(); return; }
  if(kind==="builder-save") { await saveRoutineBuilder(); return; }
  if(kind==="builder-configure-exercise") {
    const exercise = routineBuilderDraft?.exercises.find(item => item.id === id);
    if (exercise) openTrackingConfigurationEditor(exercise, exercise.id);
    return;
  }
  if(kind==="configure-exercise-tracking") {
    const exercise = exerciseLibrary.find(item => item.id === id);
    if (exercise) openTrackingConfigurationEditor({ ...exercise, trackingConfig: configuredTrackingConfig(exercise) });
    return;
  }
  if(kind==="cancel-tracking-config") { $("#tracking-config-dialog")?.close(); trackingConfigTarget = null; return; }
  if(kind==="save-tracking-config") { await saveTrackingConfiguration(); return; }
  if(kind==="edit-workout-note") { openWorkoutNoteEditor({ routineId: id }); return; }
  if(kind==="edit-active-workout-note") {
    const active = store.state.activeWorkout;
    if (active) openWorkoutNoteEditor({ routineId: active.routineId || null, workoutId: active.id });
    return;
  }
  if(kind==="save-workout-note") { await saveWorkoutNote(false); return; }
  if(kind==="clear-workout-note") { await saveWorkoutNote(true); return; }
  if(kind==="cancel-workout-note") { $("#workout-note-dialog")?.close(); return; }
  if(kind==="view-workout-history") { openWorkoutHistoryDetails(id); return; }
  if(kind==="delete-history-entry") {
    const workoutId = action.dataset.workoutId;
    const exerciseIndex = Number(action.dataset.exerciseIndex);
    const entryId = action.dataset.setId;
    if (!confirm("Delete this historical exercise entry? This cannot be undone unless you restore a recovery copy.")) return;
    const saved = await store.update(state => {
      const workout = state.workouts.find(item => item.id === workoutId);
      const exercise = workout?.exercises?.[exerciseIndex];
      if (exercise) exercise.sets = exercise.sets.filter(item => String(item.id) !== String(entryId));
      if (workout) {
        workout.completedSets = workout.exercises.reduce((sum, item) => sum + item.sets.filter(set => set.completed).length, 0);
        workout.totalSets = workout.exercises.reduce((sum, item) => sum + item.sets.length, 0);
        workout.volume = trainingVolume(workout);
      }
    });
    if (!saved) showToast(saveFailureMessage("Historical entry deletion"));
    else { openWorkoutHistoryDetails(workoutId); refreshExerciseDetailsHistory(); if (currentRoute === "progress") renderProgress(); }
    return;
  }
  if(kind==="clear-history-session-note") {
    const field = $("#history-session-note");
    if (field) {
      field.value = "";
      queueHistorySessionNoteSave("");
      await flushHistorySessionNoteSave();
    }
    return;
  }
  if(kind==="close-workout-history") { await closeWorkoutHistoryDetails(); return; }
  if(kind==="toggle-workout-history") { workoutHistoryExpanded = !workoutHistoryExpanded; renderWorkoutLanding(); return; }
  if(kind==="builder-add-exercise") {
    libraryContext = "routine";
    libraryReturnRoute = "routine-builder";
    navigate("library");
    void ensureExerciseLibraryLoaded();
    return;
  }
  if(kind==="builder-add-set") {
    const exercise = routineBuilderDraft?.exercises.find(item => item.id === id);
    if (exercise && exercise.setConfigurations.length < 30) {
      const last = exercise.setConfigurations.at(-1);
      exercise.setConfigurations.push({ id: createId(), reps: Number(last?.reps) || 10, weight: Number(last?.weight) || 0, weightUnit: "kg", metrics: structuredClone(last?.metrics || {}) });
      renderRoutineBuilder();
    }
    return;
  }
  if(kind==="builder-remove-set") {
    const exercise = routineBuilderDraft?.exercises.find(item => item.id === exerciseId);
    if (exercise?.setConfigurations.length > 1) {
      exercise.setConfigurations = exercise.setConfigurations.filter(item => item.id !== setId);
      renderRoutineBuilder();
    } else showToast("Each exercise must have at least one set.");
    return;
  }
  if(kind==="builder-remove-exercise") {
    const exercise = routineBuilderDraft?.exercises.find(item => item.id === id);
    if (exercise && confirm(`Remove ${exercise.name} from this workout?`)) {
      routineBuilderDraft.exercises = routineBuilderDraft.exercises.filter(item => item.id !== id);
      renderRoutineBuilder();
    }
    return;
  }
  if(kind==="builder-move-exercise") {
    const exercises = routineBuilderDraft?.exercises;
    const index = exercises?.findIndex(item => item.id === id) ?? -1;
    const nextIndex = index + (action.dataset.direction === "up" ? -1 : 1);
    if (index >= 0 && nextIndex >= 0 && nextIndex < exercises.length) {
      [exercises[index], exercises[nextIndex]] = [exercises[nextIndex], exercises[index]];
      renderRoutineBuilder();
    }
    return;
  }
  if(kind==="load-more-library") { libraryVisibleLimit += LIBRARY_PAGE_SIZE; renderExerciseLibrary(); }
  if(kind==="retry-library-load") { void ensureExerciseLibraryLoaded(true); }
  if(kind==="start-workout")await startWorkout(false);
  if(kind==="start-starter")await startWorkout(true);
  if(kind==="create-routine")createRoutine();
  if(kind==="edit-routine"){const routine=store.state.routines.find(r=>r.id===id);if(routine)createRoutine(routine);}
  if(kind==="start-routine"){const routine=store.state.routines.find(r=>r.id===id);if(routine)await startWorkout(false,routine);}
  if(kind==="delete-routine"&&confirm("Delete this saved custom workout?")){const saved=await store.update(s=>s.routines=s.routines.filter(r=>r.id!==id));renderWorkoutLanding();showToast(saved?"Custom workout deleted.":saveFailureMessage("Routine deletion"));}
  if(kind==="resume-workout")navigate("active");
  if(kind==="show-history")$("#history-list").scrollIntoView({behavior:"smooth",block:"center"});
  if(kind==="add-exercise")openExerciseLibrary("active");
  if(kind==="exercise-details"){const exercise=exerciseLibrary.find(item=>item.id===id);if(exercise)showExerciseDetails(exercise);}
  if(kind==="close-exercise-details"){closeActiveExerciseDetails?.();}
  if(kind==="select-library-exercise"){const exercise=exerciseLibrary.find(item=>item.id===id);if(exercise)await addLibraryExercise(exercise);}
  if(kind==="reset-library-filters"){
    ["library-muscle","library-equipment","library-type"].forEach(filterId=>{$("#"+filterId).value="all";});
    renderExerciseLibrary();
    showToast("Filters reset to all exercises.");
  }
  if(kind==="add-food")addFood();
  if(kind==="add-goal")addGoal();
  if(kind==="edit-goal"){const goal=store.state.goals.find(g=>g.id===id);if(goal)addGoal(goal);}
  if(kind==="finish-workout")await finishWorkout();
  if(kind==="discard-workout"&&confirm("Are you sure you want to discard this workout?")){await flushActiveSessionNoteSave();const saved=await store.update(s=>s.activeWorkout=null);navigate("workouts");showToast(saved?"Workout discarded.":saveFailureMessage("Workout discard"));}
  if(kind==="toggle-exercise"){await store.update(s=>s.activeWorkout.exercises.forEach(ex=>ex.expanded=ex.id===id?!ex.expanded:false));renderActiveWorkout();}
  if(kind==="add-set"){
    const exercise = store.state.activeWorkout?.exercises.find(item => item.id === exerciseId);
    const config = recordTrackingConfig(exercise);
    if (!exercise || (!config.supportsSets && !config.supportsIntervals) || exercise.sets.length >= 30) return;
    const saved = await store.update(state => {
      const target = state.activeWorkout?.exercises.find(item => item.id === exerciseId);
      if (!target || target.sets.length >= 30) return;
      const last = target.sets.at(-1);
      const weight = last ? toKilograms(Number(last.weight) || 0, last.weightUnit === "kg" ? "kg" : last.weightUnit === "lb" ? "lb" : currentWeightUnit()) : 0;
      target.sets.push({ id: createId(), weight, weightUnit: "kg", reps: last?.reps || 10, metrics: last?.metrics ? structuredClone(last.metrics) : {}, completed: false });
    });
    if (!saved) showToast(saveFailureMessage("Adding an exercise entry"));
    renderActiveWorkout();
  }
  if(kind==="remove-set"){
    const exercise = store.state.activeWorkout?.exercises.find(item => item.id === exerciseId);
    if (!exercise || exercise.sets.length <= 1) { showToast("Keep at least one entry for this exercise."); return; }
    await store.update(state=>{const ex=state.activeWorkout.exercises.find(e=>e.id===exerciseId);ex.sets=ex.sets.filter(set=>set.id!==setId);});
    renderActiveWorkout();
  }
  if(kind==="toggle-set"){
    const exercise = store.state.activeWorkout?.exercises.find(item => item.id === exerciseId);
    const entry = exercise?.sets.find(item => item.id === setId);
    const config = recordTrackingConfig(exercise);
    if (entry && !entry.completed) {
      const missing = config.requiredMetrics.filter(metricId => {
        const value = entry.metrics?.[metricId]?.value ?? (metricId === "weight" ? entry.weight : metricId === "reps" ? entry.reps : undefined);
        return !isValidRequiredMetricValue(metricId, value);
      });
      if (missing.length) { showToast(`Enter ${missing.map(id => METRIC_DEFINITIONS[id]?.label || id).join(" and ")} before completing this entry.`); return; }
    }
    const saved = await store.update(state=>{const set=state.activeWorkout.exercises.find(e=>e.id===exerciseId).sets.find(x=>x.id===setId);set.completed=!set.completed;});
    if (!saved) showToast(saveFailureMessage("Entry completion"));
    renderActiveWorkout();
  }
  if(kind==="remove-exercise"){if(confirm("Remove this exercise from the active workout?")){await store.update(s=>s.activeWorkout.exercises=s.activeWorkout.exercises.filter(ex=>ex.id!==id));renderActiveWorkout();}}
  if(kind==="update-goal"){const goal=store.state.goals.find(g=>g.id===id);openForm("GOAL CHECK-IN",`Update ${goal.name}`,"Save progress",[{name:"current",label:`Current progress (${goal.unit})`,type:"number",min:0,required:true}],async v=>{if(!Number.isFinite(+v.current)||+v.current<0)return false;const saved=await store.update(s=>s.goals.find(g=>g.id===id).current=+v.current);renderGoals();showToast(saved?"Goal progress updated.":saveFailureMessage("Goal progress"));return true;});$("#dialog-fields [name=current]").value=goal.current;}
  if(kind==="delete-goal"&&confirm("Delete this goal?")){await store.update(s=>s.goals=s.goals.filter(g=>g.id!==id));renderGoals();}
  if(kind==="reset-data"&&confirm("This permanently clears all locally saved Hustle Fitness data on this browser. Continue?")){const saved=await store.reset();navigate("home");showToast(saved?"Local data reset.":"Reset is pending in this tab but could not be saved.");}
  if(kind==="export-recovery-data"){exportRecoveryCopy();showToast("Recovery copy exported. Keep it somewhere safe.");}
  if(kind==="retry-save"){const saved=await store.retrySave();showToast(saved?"Your pending changes are now saved.":"Save still failed. Export a recovery copy or check for another tab's changes.");}
  if(kind==="reload-saved-data"){if(confirm("Load the latest saved version from this device? Unsaved changes in this tab will be discarded.")){const loaded=await store.reloadLatest();render();showToast(loaded?"Latest saved version loaded.":"The saved data still needs recovery. Export the recovery copy before resetting.");}}
  if(kind==="migrate-legacy-weights"){const legacyUnit=$("#legacy-weight-unit").value;if(legacyUnit!=="lb"&&legacyUnit!=="kg"){showToast("Choose pounds or kilograms for your existing saved weights first.");return;}const migrated=await store.migrateLegacyWeights(legacyUnit,toKilograms);render();updateSaveStatusFromStore();showToast(migrated?`Existing weights preserved and migrated from ${legacyUnit}.`:saveFailureMessage("Weight migration"));}
});
document.addEventListener("input", event => {
  const target = event.target;
  if (target.id === "active-session-note") {
    queueActiveSessionNoteSave(target.value);
    return;
  }
  if (target.id === "history-session-note") {
    queueHistorySessionNoteSave(target.value);
    return;
  }
  const builderMetric = target.dataset.builderMetric;
  if (!routineBuilderDraft) return;
  if (target.id === "routine-builder-name") { routineBuilderDraft.name = target.value; return; }
  if (target.id === "routine-builder-notes") { routineBuilderDraft.notes = target.value; return; }
  if (!builderMetric) return;
  const exercise = routineBuilderDraft.exercises.find(item => item.id === target.dataset.exerciseId);
  const set = exercise?.setConfigurations.find(item => item.id === target.dataset.setId);
  if (!set) return;
  set.metrics ||= {};
  const raw = target.value.trim();
  if (!raw) { delete set.metrics[builderMetric]; return; }
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return;
  const canonical = metricToCanonical(builderMetric, value, target.dataset.builderUnit || preferredMetricUnit(builderMetric));
  set.metrics[builderMetric] = { value: canonical, unit: canonicalMetricUnit(builderMetric), source: "recorded" };
  if (builderMetric === "weight") { set.weight = canonical; set.weightUnit = "kg"; }
  if (builderMetric === "reps") set.reps = canonical;
});

document.addEventListener("change",async event=>{
  if (event.target.id === "active-session-note") {
    queueActiveSessionNoteSave(event.target.value);
    await flushActiveSessionNoteSave();
    return;
  }
  if (event.target.id === "history-session-note") {
    queueHistorySessionNoteSave(event.target.value);
    await flushHistorySessionNoteSave();
    return;
  }
  const historyMetricField = event.target.dataset.historyMetricField;
  if (historyMetricField) {
    const raw = event.target.value.trim();
    const number = Number(raw);
    const { workoutId, exerciseIndex, setId, historyUnit } = event.target.dataset;
    const currentWorkout = store.state.workouts.find(item => item.id === workoutId);
    const currentExercise = currentWorkout?.exercises?.[Number(exerciseIndex)];
    const config = recordTrackingConfig(currentExercise);
    if (raw === "" && config.requiredMetrics.includes(historyMetricField)) {
      showToast(`${METRIC_DEFINITIONS[historyMetricField]?.label || historyMetricField} is required for this exercise.`);
      if (workoutId) openWorkoutHistoryDetails(workoutId);
      return;
    }
    if (raw !== "" && !isValidRequiredMetricValue(historyMetricField, number)) {
      showToast("Enter a valid value greater than zero for distance, duration, or reps; other metrics may be zero.");
      if (workoutId) openWorkoutHistoryDetails(workoutId);
      return;
    }
    const saved = await store.update(state => {
      const workout = state.workouts.find(item => item.id === workoutId);
      const exercise = workout?.exercises?.[Number(exerciseIndex)];
      const set = exercise?.sets?.find(item => String(item.id) === String(setId));
      if (!set) return;
      set.metrics ||= {};
      if (raw === "") {
        delete set.metrics[historyMetricField];
        if (historyMetricField === "weight") { delete set.weight; delete set.weightUnit; }
        if (historyMetricField === "reps") delete set.reps;
      } else {
        const canonicalValue = metricToCanonical(historyMetricField, number, historyUnit || preferredMetricUnit(historyMetricField));
        set.metrics[historyMetricField] = { value: canonicalValue, unit: canonicalMetricUnit(historyMetricField), source: "recorded" };
        if (historyMetricField === "weight") { set.weight = canonicalValue; set.weightUnit = "kg"; }
        if (historyMetricField === "reps") set.reps = canonicalValue;
      }
      if (workout) {
        workout.completedSets = workout.exercises.reduce((sum, item) => sum + item.sets.filter(entry => entry.completed).length, 0);
        workout.totalSets = workout.exercises.reduce((sum, item) => sum + item.sets.length, 0);
        workout.volume = trainingVolume(workout);
      }
    });
    if (!saved) showToast(saveFailureMessage("Historical metric update"));
    else if (workoutId) {
      openWorkoutHistoryDetails(workoutId);
      refreshExerciseDetailsHistory();
      if (currentRoute === "progress") renderProgress();
      if (currentRoute === "workouts") renderWorkoutLanding();
    }
    return;
  }
  const metricField = event.target.dataset.metricField;
  if (metricField) {
    const { exerciseId, setId } = event.target.dataset;
    const raw = event.target.value.trim();
    const number = Number(raw);
    const exercise = store.state.activeWorkout?.exercises.find(item => item.id === exerciseId);
    const config = recordTrackingConfig(exercise);
    if (raw === "" && config.requiredMetrics.includes(metricField)) {
      showToast(`${METRIC_DEFINITIONS[metricField]?.label || metricField} is required for this exercise.`);
      renderActiveWorkout();
      return;
    }
    if (raw !== "" && (!Number.isFinite(number) || number < 0 || !isValidRequiredMetricValue(metricField, number))) {
      showToast("Enter a valid value greater than zero for distance, duration, or reps; other metrics may be zero.");
      renderActiveWorkout();
      return;
    }
    const saved = await store.update(state => {
      const set = state.activeWorkout?.exercises.find(ex => ex.id === exerciseId)?.sets.find(item => item.id === setId);
      if (!set) return;
      set.metrics ||= {};
      if (raw === "") {
        delete set.metrics[metricField];
        if (metricField === "weight") { delete set.weight; delete set.weightUnit; }
        if (metricField === "reps") delete set.reps;
      } else {
        const displayUnit = event.target.dataset.metricUnit || preferredMetricUnit(metricField);
        const canonicalUnit = canonicalMetricUnit(metricField);
        const canonicalValue = metricToCanonical(metricField, number, displayUnit);
        set.metrics[metricField] = { value: canonicalValue, unit: canonicalUnit, source: "recorded" };
        if (metricField === "weight") { set.weight = canonicalValue; set.weightUnit = "kg"; }
        if (metricField === "reps") set.reps = canonicalValue;
      }
    });
    if (!saved) showToast(saveFailureMessage("Metric change"));
    return;
  }
  const field=event.target.dataset.field;if(field){
    const {exerciseId,setId}=event.target.dataset;
    const number=Number(event.target.value);if(!Number.isFinite(number)||number<0){showToast("Enter a valid non-negative number.");renderActiveWorkout();return;}
    const saved=await store.update(s=>{const set=s.activeWorkout?.exercises.find(ex=>ex.id===exerciseId)?.sets.find(x=>x.id===setId);if(set){set[field]=field==="weight"?storedWeight(number):number;if(field==="weight")set.weightUnit="kg";}});
    if(!saved)showToast(saveFailureMessage("Set change"));
    $("#session-meta").textContent=`${store.state.activeWorkout.exercises.length} exercises · ${totalCompletedSets(store.state.activeWorkout)}/${totalSets(store.state.activeWorkout)} sets complete`;
  }
  const builderAddMetric = event.target.dataset.builderAddMetric;
  if (builderAddMetric) {
    const metricId = event.target.value;
    if (!metricId) return;
    const definition = METRIC_DEFINITIONS[metricId];
    const exercise = routineBuilderDraft?.exercises.find(item => item.id === builderAddMetric);
    if (!exercise || definition?.kind !== "recorded") { showToast("That metric cannot be added as a recorded input."); return; }
    exercise.trackingConfig.optionalMetrics = [...new Set([...exercise.trackingConfig.optionalMetrics, metricId])];
    exercise.trackingConfig.supportedUnits[metricId] ||= [...definition.units];
    renderRoutineBuilder();
    return;
  }
  const activeAddMetric = event.target.dataset.addExerciseMetric;
  if (activeAddMetric) {
    const metricId = event.target.value;
    if (!metricId) return;
    const definition = METRIC_DEFINITIONS[metricId];
    const activeExercise = store.state.activeWorkout?.exercises.find(item => item.id === activeAddMetric);
    const config = recordTrackingConfig(activeExercise);
    if (!activeExercise || !config.allowAdditionalMetrics || definition?.kind !== "recorded") {
      showToast("That metric cannot be added to this exercise.");
      renderActiveWorkout();
      return;
    }
    if (getInputMetrics(config).includes(metricId)) return;
    config.optionalMetrics = [...config.optionalMetrics, metricId];
    config.supportedUnits[metricId] ||= [...definition.units];
    const exerciseKey = activeExercise.exerciseId || activeExercise.sourceExerciseId;
    const saved = await store.update(state => {
      const exercise = state.activeWorkout?.exercises.find(item => item.id === activeAddMetric);
      if (!exercise) return;
      exercise.trackingConfig = structuredClone(config);
      if (exerciseKey) {
        state.settings.exerciseTrackingConfigs ||= {};
        state.settings.exerciseTrackingConfigs[exerciseKey] = structuredClone(config);
      }
    });
    if (!saved) showToast(saveFailureMessage("Additional exercise metric"));
    renderActiveWorkout();
    return;
  }
  const preferenceFields = { "distance-unit-setting": "distance", "duration-unit-setting": "duration", "pace-unit-setting": "pace", "speed-unit-setting": "speed", "elevation-unit-setting": "elevation" };
  if(event.target.id==="unit-setting"){
    if(store.requiresWeightMigration){event.target.value=currentWeightUnit();showToast("Confirm the original units of existing weights before switching units.");return;}
    const saved=await store.update(s=>{s.settings.unit=event.target.value;s.settings.unitPreferences ||= {};s.settings.unitPreferences.weight=event.target.value;});
    if(!saved)showToast("Unit preference could not be saved.");
    render();
  }
  if(preferenceFields[event.target.id]){
    const key=preferenceFields[event.target.id];
    const saved=await store.update(s=>{s.settings.unitPreferences ||= {};s.settings.unitPreferences[key]=event.target.value;});
    if(!saved)showToast("Unit preference could not be saved.");
    render();
  }
  if(event.target.id==="unit-system-setting"){
    if(event.target.value === "custom") { render(); return; }
    if(store.requiresWeightMigration){event.target.value=currentWeightUnit()==="kg"?"metric":"imperial";showToast("Confirm the original weight units before changing the measurement system.");return;}
    const metric=event.target.value==="metric";
    const preferences=metric?{weight:"kg",distance:"km",duration:"min",pace:"min/km",speed:"km/h",elevation:"m"}:{weight:"lb",distance:"mi",duration:"min",pace:"min/mi",speed:"mph",elevation:"ft"};
    const saved=await store.update(s=>{s.settings.unit=preferences.weight;s.settings.unitPreferences={...s.settings.unitPreferences,...preferences};});
    if(!saved)showToast("Unit preferences could not be saved.");
    render();
  }
});
window.addEventListener("hashchange",()=>navigate(location.hash.slice(1)||"home"));
document.addEventListener("visibilitychange", async () => {
  if (document.visibilityState !== "hidden") return;
  await flushActiveSessionNoteSave();
  await flushHistorySessionNoteSave();
  await store.save();
});
window.addEventListener("beforeunload",()=>{
  // Flush any last keystrokes into the in-memory document before the existing
  // final store save is queued by the browser's unload lifecycle.
  clearTimeout(activeSessionNoteSaveTimer);
  clearTimeout(historySessionNoteSaveTimer);
  if (pendingActiveSessionNote && store.state.activeWorkout?.id === pendingActiveSessionNote.workoutId) {
    store.state.activeWorkout.sessionNote = String(pendingActiveSessionNote.note).trim();
    store.dirty = true;
  }
  if (pendingHistorySessionNote) {
    if (updateWorkoutSessionNote(store.state, pendingHistorySessionNote.workoutId, pendingHistorySessionNote.note)) store.dirty = true;
  }
  pendingActiveSessionNote = null;
  pendingHistorySessionNote = null;
  void store.save();
});

// PWA updates: the service worker is deliberately served from the repository root.
// This keeps its scope correct for both direct GitHub Pages publishing and the CI build.
let appWorkerRegistration = null;
let appReloadingForUpdate = false;
const watchedWorkers = new WeakSet();

function setUpdateStatus(message, state = "info") {
  const status = $("#update-status");
  if (!status) return;
  status.textContent = message;
  status.dataset.state = state;
}

function updateCanSafelyReload() {
  const entryDialogOpen = $("#entry-dialog")?.open === true;
  const editingWorkoutField = document.activeElement?.matches?.("[data-field], input, textarea, select") === true;
  return !entryDialogOpen
    && !store.state.activeWorkout
    && !store.hasUnsavedChanges
    && !store.conflictDetected
    && !store.recoveryRequired
    && !editingWorkoutField;
}

function showAvailableUpdate() {
  if (!appWorkerRegistration?.waiting || !navigator.serviceWorker.controller) return false;
  const button = $("#apply-update-button");
  if (button) button.hidden = false;
  setUpdateStatus("A new version is ready. Apply it when you have finished your current workout and closed any open forms.", "success");
  return true;
}

function activateAvailableUpdate() {
  const waitingWorker = appWorkerRegistration?.waiting;
  if (!waitingWorker) return false;
  if (!updateCanSafelyReload()) {
    setUpdateStatus("Update ready, but it has been paused to protect your work. Finish the active workout, close open forms, and resolve any unsaved changes before applying it.", "warning");
    return false;
  }
  if (!confirm("A new version of Hustle Fitness is ready. Apply the update and reload the app now?")) {
    setUpdateStatus("Update is ready and will remain available until you choose to apply it.", "info");
    return false;
  }
  setUpdateStatus("Applying the update…", "success");
  appReloadingForUpdate = true;
  waitingWorker.postMessage({ type: "SKIP_WAITING" });
  return true;
}

function observeInstallingWorker(worker) {
  if (!worker || watchedWorkers.has(worker)) return;
  watchedWorkers.add(worker);
  setUpdateStatus("A new version was found. Downloading app files…", "loading");
  worker.addEventListener("statechange", () => {
    if (worker.state === "installed") {
      if (navigator.serviceWorker.controller) showAvailableUpdate();
      else setUpdateStatus("Hustle Fitness is ready for offline use.", "success");
    } else if (worker.state === "redundant") {
      setUpdateStatus("The update could not be installed. Please try again.", "error");
    }
  });
}

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // Do not reload on the first-ever service-worker installation.
    if (appReloadingForUpdate) window.location.reload();
  });

  window.addEventListener("load", async () => {
    try {
      appWorkerRegistration = await navigator.serviceWorker.register("./service-worker.js", {
        scope: "./",
        updateViaCache: "none"
      });
      appWorkerRegistration.addEventListener("updatefound", () => {
        observeInstallingWorker(appWorkerRegistration.installing);
      });
      await appWorkerRegistration.update();
      if (appWorkerRegistration.waiting && navigator.serviceWorker.controller) {
        showAvailableUpdate();
      } else if (appWorkerRegistration.installing) {
        observeInstallingWorker(appWorkerRegistration.installing);
      } else {
        setUpdateStatus("Automatic update check complete. You're using the latest available version.", "success");
      }
    } catch (error) {
      console.warn("PWA update check failed.", error);
      setUpdateStatus("Couldn't check for updates. Check your connection and try again.", "error");
    }
  });

  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState === "visible" && appWorkerRegistration) {
      try { await appWorkerRegistration.update(); }
      catch (error) { console.warn("Background update check failed.", error); }
    }
  });
}

const applyUpdateButton = $("#apply-update-button");
applyUpdateButton?.addEventListener("click", () => activateAvailableUpdate());

const refreshAppButton = $("#refresh-app-button");
refreshAppButton?.addEventListener("click", async () => {
  const button = refreshAppButton;
  button.disabled = true;
  button.textContent = "Checking…";
  setUpdateStatus("Checking the published app for a newer version…", "loading");
  try {
    if (!("serviceWorker" in navigator) || location.protocol === "file:") {
      throw new Error("Updates require the published website over HTTPS.");
    }
    if (!appWorkerRegistration) {
      appWorkerRegistration = await navigator.serviceWorker.getRegistration("./");
      if (!appWorkerRegistration) {
        appWorkerRegistration = await navigator.serviceWorker.register("./service-worker.js", {
          scope: "./",
          updateViaCache: "none"
        });
        appWorkerRegistration.addEventListener("updatefound", () => {
          observeInstallingWorker(appWorkerRegistration.installing);
        });
      }
    }

    await appWorkerRegistration.update();
    if (appWorkerRegistration.waiting && navigator.serviceWorker.controller) {
      showAvailableUpdate();
    } else if (appWorkerRegistration.installing) {
      const installingWorker = appWorkerRegistration.installing;
      observeInstallingWorker(installingWorker);
      await new Promise(resolve => {
        const timeout = window.setTimeout(resolve, 12000);
        const finish = () => {
          if (["installed", "activated", "redundant"].includes(installingWorker.state)) {
            window.clearTimeout(timeout);
            resolve();
          }
        };
        installingWorker.addEventListener("statechange", finish);
        finish();
      });
      if (appWorkerRegistration.waiting && navigator.serviceWorker.controller) {
        showAvailableUpdate();
      } else if (installingWorker.state === "installed") {
        setUpdateStatus("Hustle Fitness is ready for offline use. Reload the app to finish first-time setup.", "success");
      } else if (!appWorkerRegistration.installing) {
        setUpdateStatus("You're already using the latest available version.", "success");
      }
    } else {
      setUpdateStatus("You're already using the latest available version. No reload was needed.", "success");
    }
  } catch (error) {
    console.error("Manual app update check failed.", error);
    setUpdateStatus("Update check failed. Confirm the latest GitHub Pages deployment completed, then try again.", "error");
    button.textContent = "Try again";
  } finally {
    button.disabled = false;
    if (button.textContent === "Checking…") button.textContent = "Check for updates";
  }
});
let installPrompt=null;
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installPrompt=event;$("#install-button").hidden=false;});
$("#install-button").addEventListener("click",async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$("#install-button").hidden=true;});
["library-search","library-muscle","library-equipment","library-type"].forEach(id => {
  const control = $("#"+id);
  control.addEventListener(id === "library-search" ? "input" : "change", () => {
    libraryVisibleLimit = LIBRARY_PAGE_SIZE;
    if (id === "library-search") {
      clearTimeout(librarySearchTimer);
      librarySearchTimer = setTimeout(renderExerciseLibrary, 140);
    } else {
      renderExerciseLibrary();
    }
  });
});
void migrateLegacyFoodDates().then(() => {
  if (currentRoute === "nutrition") renderNutrition();
  updateDataIntegrityPanel("food-date-migration");
});
navigate(location.hash.slice(1)||"home");

$("#dialog-cancel").addEventListener("click",()=>$("#entry-dialog").close());
$("#dialog-close").addEventListener("click",()=>$("#entry-dialog").close());
