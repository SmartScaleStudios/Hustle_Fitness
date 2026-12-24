import { AppStore } from "./store.js";
import { loadExerciseLibrary } from "./exercise-library.js";
import { formatDisplayLabel, formatMuscleName } from "./exercise-formatting.js";
import { createWorkout, starterExercises, elapsedSeconds, totalCompletedSets, totalSets, trainingVolume, completeWorkout, buildExercisePerformance, toKilograms, fromKilograms, createId, createWorkoutExercise, localDateKey, parseLocaleDateKey } from "./workouts.js";

const store = new AppStore();
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
let currentRoute = "home";
let elapsedInterval = null;
let toastTimer = null;
let dialogSubmit = null;
let editingRoutineId = null;
let routineBuilderDraft = null;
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

function getHistoryRangeStart(period, now = new Date()) {
  const monthsByPeriod = { "1m": 1, "3m": 3, "6m": 6, "1y": 12 };
  const months = monthsByPeriod[period];
  if (!months) return null;

  // Clamp the day after moving back a calendar month (e.g. March 31 -> February 28).
  const cutoff = new Date(now);
  const originalDay = cutoff.getDate();
  cutoff.setDate(1);
  cutoff.setMonth(cutoff.getMonth() - months);
  const finalDay = new Date(cutoff.getFullYear(), cutoff.getMonth() + 1, 0).getDate();
  cutoff.setDate(Math.min(originalDay, finalDay));
  return cutoff;
}

function renderExercisePerformanceChart(screen, period = "6m", selectedSessionId = null, restorePointFocus = false) {
  const target = screen.querySelector("#exercise-strength-chart");
  const performance = screen.exercisePerformance;
  if (!target || !performance) return;

  const now = new Date();
  const rangeStart = getHistoryRangeStart(period, now);
  const sessions = performance.sessions.filter(session => !rangeStart || session.timestamp >= rangeStart.getTime());
  const unit = currentWeightUnit();
  const labels = { "1m": "1 month", "3m": "3 months", "6m": "6 months", "1y": "1 year", all: "all time" };
  screen.dataset.historyPeriod = period;

  if (!sessions.length) {
    const message = performance.sessions.length
      ? `No completed sessions in the last ${labels[period] || "selected period"}. Try a longer time range.`
      : "Your completed sets for this exercise will appear here after your first workout.";
    target.innerHTML = `<div class="exercise-history-chart-empty">${escapeHTML(message)}</div>`;
    return;
  }

  const plotSessions = sessions.map(session => ({ ...session, plotWeight: displayWeight(session.heaviestSet.weight) }));
  const maxWeight = Math.max(...plotSessions.map(session => session.plotWeight));
  const magnitude = maxWeight > 0 ? 10 ** Math.floor(Math.log10(maxWeight)) : 1;
  const axisStep = magnitude / 5;
  const axisMaximum = maxWeight > 0 ? Math.ceil(maxWeight / axisStep) * axisStep : 1;
  const middleTick = axisMaximum / 2;
  const selected = sessions.find(session => session.id === selectedSessionId) || sessions.at(-1);
  const chartWidth = Math.max(320, sessions.length * 64);
  const chartHeight = 180;
  const plotLeft = 42, plotRight = chartWidth - 18, plotTop = 14, plotBottom = 144;
  const xFor = index => sessions.length === 1 ? (plotLeft + plotRight) / 2
    : plotLeft + index * (plotRight - plotLeft) / (sessions.length - 1);
  const yFor = weight => plotBottom - (weight / axisMaximum) * (plotBottom - plotTop);
  const points = plotSessions.map((session, index) => ({
    session, x: xFor(index), y: yFor(session.plotWeight)
  }));
  const linePath = points.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ");
  const axisLabel = value => formatWeight(value);
  const fullDate = date => date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  const shortDate = date => date.toLocaleDateString(undefined, { month: "short", day: "numeric" });

  target.innerHTML = `
    <div class="exercise-history-chart-axis-title">Weight (${escapeHTML(unit)})</div>
    <div class="exercise-history-line-chart-scroll" tabindex="0" aria-label="Strength progression line graph. Scroll horizontally to view more workout sessions.">
      <div class="exercise-history-line-chart" style="width:${chartWidth}px">
        <div class="exercise-history-line-y-axis" aria-hidden="true">
          <span>${axisLabel(axisMaximum)}</span><span>${axisLabel(middleTick)}</span><span>0</span>
        </div>
        <svg class="exercise-history-line-svg" viewBox="0 0 ${chartWidth} ${chartHeight}" role="group" aria-label="Heaviest completed weight for each workout session">
          <line x1="${plotLeft}" y1="${plotTop}" x2="${plotRight}" y2="${plotTop}" class="exercise-history-line-grid"/>
          <line x1="${plotLeft}" y1="${(plotTop + plotBottom) / 2}" x2="${plotRight}" y2="${(plotTop + plotBottom) / 2}" class="exercise-history-line-grid"/>
          <line x1="${plotLeft}" y1="${plotBottom}" x2="${plotRight}" y2="${plotBottom}" class="exercise-history-line-grid"/>
          <path d="${linePath}" class="exercise-history-line-path"/>
          ${points.map(({session,x,y}) => {
            const isSelected = session.id === selected.id;
            const description = `${fullDate(session.date)}: ${formatWeight(session.plotWeight)} ${unit}, ${session.heaviestSet.reps} reps`;
            return `<circle class="exercise-history-line-point" cx="${x}" cy="${y}" r="13" data-history-session-id="${escapeHTML(session.id)}" role="button" tabindex="0" aria-pressed="${isSelected}" aria-label="${escapeHTML(description)}"><title>${escapeHTML(description)}</title></circle><circle class="exercise-history-line-point-visual ${isSelected ? "selected" : ""}" cx="${x}" cy="${y}" r="${isSelected ? 6 : 4.5}" aria-hidden="true"/>`;
          }).join("")}
        </svg>
        <div class="exercise-history-line-dates">
          ${points.map(({session}) => `<time datetime="${session.date.toISOString()}">${escapeHTML(shortDate(session.date))}</time>`).join("")}
        </div>
      </div>
    </div>
    <div class="exercise-history-axis-caption">Workout Date</div>
    <div class="exercise-history-selected" aria-live="polite">
      <div><span>SESSION DATE</span><strong>${escapeHTML(fullDate(selected.date))}</strong></div>
      <div><span>HEAVIEST SET</span><strong>${formatWeight(displayWeight(selected.heaviestSet.weight))} ${escapeHTML(unit)} × ${selected.heaviestSet.reps} reps</strong></div>
    </div>`;

  // Bind the exercise chart's own hit targets directly. This keeps point interaction
  // reliable inside the dynamically-created details overlay and gives touch users
  // a generous target without changing the visible graph styling.
  target.querySelectorAll("[data-history-session-id]").forEach(point => {
    point.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      renderExercisePerformanceChart(screen, screen.dataset.historyPeriod || period, point.dataset.historySessionId, true);
    });
    point.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      renderExercisePerformanceChart(screen, screen.dataset.historyPeriod || period, point.dataset.historySessionId, true);
    });
  });

  const selectedPoint = target.querySelector('[data-history-session-id][aria-pressed="true"]');
  const scrollArea = target.querySelector(".exercise-history-line-chart-scroll");
  if (selectedPoint && scrollArea) {
    if (restorePointFocus) selectedPoint.focus({ preventScroll: true });
    const desiredLeft = selectedPoint.getBoundingClientRect().left - scrollArea.getBoundingClientRect().left
      + scrollArea.scrollLeft - (scrollArea.clientWidth - selectedPoint.getBoundingClientRect().width) / 2;
    scrollArea.scrollLeft = Math.max(0, desiredLeft);
  }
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
  $("#routine-list").innerHTML = routines.length ? routines.map(routine => `<article class="routine-card routine-saved"><div><span class="tag">CUSTOM WORKOUT</span><h3>${escapeHTML(routine.name)}</h3><p class="muted">${routine.exercises.length} exercises · ${routine.exercises.reduce((n,e)=>n+(Array.isArray(e.setConfigurations)?e.setConfigurations.length:Number(e.sets)||0),0)} planned sets</p><small class="muted">${routine.exercises.map(e=>escapeHTML(e.name)).join(" · ")}</small></div><div class="routine-actions"><button class="button button-primary button-small" data-action="start-routine" data-id="${routine.id}">Start workout</button><button class="link-button" data-action="edit-routine" data-id="${routine.id}">Edit</button><button class="link-button" data-action="delete-routine" data-id="${routine.id}">Delete</button></div></article>`).join("") : empty("You haven't created a custom workout yet. Build your first routine and it will be saved here.");
  const history = store.state.workouts.slice().sort((a,b)=>new Date(b.completedAt)-new Date(a.completedAt)).slice(0,6);
  $("#history-list").innerHTML = history.length ? history.map(workoutRow).join("") : empty("No completed workouts yet. Start your first session.");
}
function workoutRow(workout) {
  return `<article class="list-row"><div><strong>${escapeHTML(workout.name)}</strong><small>${new Date(workout.completedAt).toLocaleDateString()} · ${workout.exercises.length} exercises · ${workout.completedSets||0} sets</small></div><span class="tag">${fmt(workout.durationSeconds/60)} MIN</span></article>`;
}
function empty(message) { return `<div class="empty-state">${escapeHTML(message)}</div>`; }
function renderActiveWorkout() {
  const workout = store.state.activeWorkout;
  if (!workout) { $("#exercise-list").innerHTML = empty("There is no active workout. Start one from Workouts."); return; }
  $("#session-name").textContent = workout.name;
  $("#session-meta").textContent = `${workout.exercises.length} exercises · ${totalCompletedSets(workout)}/${totalSets(workout)} sets complete`;
  $("#exercise-list").innerHTML = workout.exercises.map((exercise,index) => `
    <article class="exercise-card ${exercise.expanded !== false ? "expanded" : ""}" data-exercise="${exercise.id}">
      <button class="exercise-head" data-action="toggle-exercise" data-id="${exercise.id}">
        <span><strong>${escapeHTML(exercise.name)}</strong><small>${escapeHTML(exercise.muscle)} · ${exercise.sets.filter(s=>s.completed).length}/${exercise.sets.length} sets complete</small></span>
        <span class="tag">${exercise.sets.every(s=>s.completed) ? "✓ DONE" : `${index+1} / ${workout.exercises.length}`}</span>
      </button>
      ${exercise.expanded !== false ? `<div class="exercise-body"><div class="set-header"><span>SET</span><span>WEIGHT (${store.state.settings.unit})</span><span>REPS</span><span>DONE</span><span></span></div>
      ${exercise.sets.map((set,i)=>`<div class="set-row" data-set="${set.id}"><span class="set-number">${i+1}</span><input class="set-input" type="number" min="0" step="0.5" aria-label="Set ${i+1} weight" data-field="weight" data-exercise-id="${exercise.id}" data-set-id="${set.id}" value="${escapeHTML(displayRecordWeight(set.weight, set.weightUnit))}"><input class="set-input" type="number" min="0" step="1" aria-label="Set ${i+1} reps" data-field="reps" data-exercise-id="${exercise.id}" data-set-id="${set.id}" value="${escapeHTML(set.reps)}"><button class="complete-set ${set.completed?"done":""}" data-action="toggle-set" data-exercise-id="${exercise.id}" data-set-id="${set.id}" aria-label="${set.completed?"Mark incomplete":"Complete set"}">${set.completed?"✓":"○"}</button><button class="remove-set" data-action="remove-set" data-exercise-id="${exercise.id}" data-set-id="${set.id}" aria-label="Remove set">×</button></div>`).join("")}
      <div class="exercise-actions"><button class="link-button" data-action="add-set" data-exercise-id="${exercise.id}">＋ Add set</button><button class="link-button" data-action="remove-exercise" data-id="${exercise.id}">Remove exercise</button></div></div>` : ""}
    </article>`).join("");
  renderElapsed();
}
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
  const newExercise = createWorkoutExercise(exercise);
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
  const performance = buildExercisePerformance(performanceWorkouts(), exercise.name);
  const priorSessions = performance.sessions;
  const last = performance.lastSession;
  const unit = currentWeightUnit();
  const muscles = exercise.primaryMuscleLabels?.length ? exercise.primaryMuscleLabels : (exercise.primaryMuscles?.length ? exercise.primaryMuscles.map(formatMuscleName) : [exercise.muscle].filter(Boolean).map(formatMuscleName));
  const returnFocusTarget = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const appShell = $("#app-shell");
  const overlay = document.createElement("section");
  overlay.className = "exercise-detail-screen";
  overlay.id = "exercise-detail-screen";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "exercise-detail-title");
  // Source records sometimes store line breaks as literal \n sequences; normalize both forms.
  const safeInstructions = (exercise.instructions || "Instructions have not yet been added for this exercise.")
    .replace(/\\n/g, "\n").split(/\n+/).map(line => line.trim()).filter(Boolean);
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
          <div class="exercise-detail-section-heading"><div><p class="eyebrow">YOUR TRAINING</p><h2>Performance History</h2></div><span class="exercise-detail-count">${priorSessions.length} sessions</span></div>
          <div class="exercise-history-stat-grid">
            <article><span>ESTIMATED 1RM</span><strong>${performance.estimatedOneRepMax === null ? "—" : `${formatWeight(displayWeight(performance.estimatedOneRepMax))} ${escapeHTML(unit)}`}</strong><small>Epley estimate</small></article>
            <article><span>HEAVIEST WEIGHT</span><strong>${performance.heaviestWeight === null ? "—" : `${formatWeight(displayWeight(performance.heaviestWeight))} ${escapeHTML(unit)}`}</strong><small>All time</small></article>
            <article><span>LAST SESSION</span><strong>${last ? `${formatWeight(displayWeight(last.heaviestSet.weight))} × ${last.heaviestSet.reps}` : "—"}</strong><small>${last ? `${escapeHTML(unit)} · ${escapeHTML(last.date.toLocaleDateString(undefined,{month:"short",day:"numeric"}))}` : "No session yet"}</small></article>
          </div>
          <div class="exercise-history-chart-heading"><div><p class="eyebrow">STRENGTH PROGRESSION</p><h3>Top weight by session</h3></div></div>
          <div class="exercise-history-periods" role="group" aria-label="Filter strength progression by time period">
            <button type="button" class="exercise-history-period active" data-history-period="1m" aria-label="1 month">1M</button>
            <button type="button" class="exercise-history-period" data-history-period="3m" aria-label="3 months">3M</button>
            <button type="button" class="exercise-history-period" data-history-period="6m" aria-label="6 months">6M</button>
            <button type="button" class="exercise-history-period" data-history-period="1y" aria-label="1 year">1Y</button>
            <button type="button" class="exercise-history-period" data-history-period="all" aria-label="All time">All</button>
          </div>
          <div id="exercise-strength-chart" class="exercise-strength-chart"></div>
        </section>
      </section>
      <section class="exercise-detail-panel" id="detail-panel-howto" role="tabpanel" aria-labelledby="detail-tab-howto" data-detail-panel="howto" hidden>
        <section class="exercise-detail-section">
          <div class="exercise-detail-section-heading"><div><p class="eyebrow">THE MOVEMENT</p><h2>How to perform</h2></div></div>
          <ol class="exercise-instruction-list">${safeInstructions.map((line,index)=>`<li><span>${index+1}</span><p>${escapeHTML(line)}</p></li>`).join("")}</ol>
        </section>
        <section class="exercise-detail-section exercise-detail-tips"><p class="eyebrow">TRAINING NOTE</p><p>Use a controlled range of motion and choose a load that lets you maintain good technique throughout each set.</p></section>
      </section>
    </div>
    <footer class="exercise-detail-footer">
      <button class="button button-secondary" type="button" data-action="close-exercise-details">Close</button>
      <button class="button button-primary" type="button" data-action="detail-add-exercise" data-id="${escapeHTML(exercise.id)}">＋ Add to workout</button>
    </footer>`;
  overlay.exercisePerformance = performance;
  document.body.append(overlay);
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
  renderExercisePerformanceChart(overlay, initialPeriod);
  overlay.querySelector('[data-action="close-exercise-details"]').focus();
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
  const rangeStart = getHistoryRangeStart(period);
  const sessions = history.filter(session => !rangeStart || session.timestamp >= rangeStart.getTime());
  const unit = currentWeightUnit();
  const labels = { "1m": "1 month", "3m": "3 months", "6m": "6 months", "1y": "1 year", all: "all time" };
  if (!sessions.length) {
    const message = history.length
      ? `No completed workouts in the last ${labels[period] || "selected period"}. Try a longer time range.`
      : "Your completed workout volume will appear here after you finish your first session.";
    target.innerHTML = `<div class="exercise-history-chart-empty">${escapeHTML(message)}</div>`;
    return;
  }

  const plotSessions = sessions.map(session => ({ ...session, plotVolume: displayWeight(session.volumeKg) }));
  const maxVolume = Math.max(...plotSessions.map(session => session.plotVolume));
  const magnitude = maxVolume > 0 ? 10 ** Math.floor(Math.log10(maxVolume)) : 1;
  const axisStep = magnitude / 5;
  const axisMaximum = maxVolume > 0 ? Math.ceil(maxVolume / axisStep) * axisStep : 1;
  const selected = sessions.find(session => session.id === selectedSessionId) || sessions.at(-1);
  progressSelectedSessionId = selected.id;
  // The Progress view has a wide dashboard card. Size its plot to that available
  // width (or the per-session scrolling width, whichever is larger) so a small
  // number of workouts do not leave the graph stranded in the left corner.
  // Exercise Details intentionally retains its own compact, horizontally
  // scrollable sizing; only the overall Progress chart uses this responsive width.
  const availableWidth = Math.max(320, Math.floor(target.clientWidth || target.parentElement?.clientWidth || 0));
  const chartWidth = Math.max(availableWidth, sessions.length * 64);
  const chartHeight = 180;
  const plotLeft = 42, plotRight = chartWidth - 18, plotTop = 14, plotBottom = 144;
  const xFor = index => sessions.length === 1 ? (plotLeft + plotRight) / 2
    : plotLeft + index * (plotRight - plotLeft) / (sessions.length - 1);
  const yFor = volume => plotBottom - (volume / axisMaximum) * (plotBottom - plotTop);
  const points = plotSessions.map((session, index) => ({ session, x: xFor(index), y: yFor(session.plotVolume) }));
  const linePath = points.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ");
  const fullDate = date => date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  const shortDate = date => date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const formatVolume = value => formatWeight(value);

  target.innerHTML = `
    <div class="exercise-history-chart-axis-title">Training volume (${escapeHTML(unit)} × reps)</div>
    <div class="exercise-history-line-chart-scroll" tabindex="0" aria-label="Interactive training volume line graph. Scroll horizontally to view more workout sessions.">
      <div class="exercise-history-line-chart" style="width:${chartWidth}px">
        <div class="exercise-history-line-y-axis" aria-hidden="true">
          <span>${formatVolume(axisMaximum)}</span><span>${formatVolume(axisMaximum / 2)}</span><span>0</span>
        </div>
        <svg class="exercise-history-line-svg" viewBox="0 0 ${chartWidth} ${chartHeight}" role="group" aria-label="Completed training volume for each workout session">
          <line x1="${plotLeft}" y1="${plotTop}" x2="${plotRight}" y2="${plotTop}" class="exercise-history-line-grid"/>
          <line x1="${plotLeft}" y1="${(plotTop + plotBottom) / 2}" x2="${plotRight}" y2="${(plotTop + plotBottom) / 2}" class="exercise-history-line-grid"/>
          <line x1="${plotLeft}" y1="${plotBottom}" x2="${plotRight}" y2="${plotBottom}" class="exercise-history-line-grid"/>
          <path d="${linePath}" class="exercise-history-line-path"/>
          ${points.map(({session,x,y}) => {
            const isSelected = session.id === selected.id;
            const description = `${fullDate(session.date)}: ${formatVolume(session.plotVolume)} ${unit} times reps — ${session.name}`;
            return `<circle class="exercise-history-line-point" cx="${x}" cy="${y}" r="13" data-progress-session-id="${escapeHTML(session.id)}" role="button" tabindex="0" aria-pressed="${isSelected}" aria-label="${escapeHTML(description)}"><title>${escapeHTML(description)}</title></circle><circle class="exercise-history-line-point-visual ${isSelected ? "selected" : ""}" cx="${x}" cy="${y}" r="${isSelected ? 6 : 4.5}" aria-hidden="true"/>`;
          }).join("")}
        </svg>
        <div class="exercise-history-line-dates">
          ${points.map(({session}) => `<time datetime="${session.date.toISOString()}">${escapeHTML(shortDate(session.date))}</time>`).join("")}
        </div>
      </div>
    </div>
    <div class="exercise-history-axis-caption">Workout Date</div>
    <div class="exercise-history-selected" aria-live="polite">
      <div><span>SESSION DATE</span><strong>${escapeHTML(fullDate(selected.date))}</strong></div>
      <div><span>${escapeHTML(selected.name)}</span><strong>${formatVolume(displayWeight(selected.volumeKg))} ${escapeHTML(unit)} × reps</strong></div>
    </div>`;

  // Match Exercise Details exactly: a generous transparent hit target, a separate
  // visible marker, and direct handlers bound to the freshly-rendered SVG points.
  target.querySelectorAll("[data-progress-session-id]").forEach(point => {
    point.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      renderProgressChart(progressHistoryPeriod, point.dataset.progressSessionId, true);
    });
    point.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      event.stopPropagation();
      renderProgressChart(progressHistoryPeriod, point.dataset.progressSessionId, true);
    });
  });

  const selectedPoint = target.querySelector('[data-progress-session-id][aria-pressed="true"]');
  const scrollArea = target.querySelector(".exercise-history-line-chart-scroll");
  if (selectedPoint && scrollArea) {
    if (restorePointFocus) selectedPoint.focus({ preventScroll: true });
    const desiredLeft = selectedPoint.getBoundingClientRect().left - scrollArea.getBoundingClientRect().left
      + scrollArea.scrollLeft - (scrollArea.clientWidth - selectedPoint.getBoundingClientRect().width) / 2;
    scrollArea.scrollLeft = Math.max(0, desiredLeft);
  }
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
  if(currentRoute==="profile") { $("#unit-setting").value=store.state.settings.unit; updateDataIntegrityPanel(); }
}

async function startWorkout(starter=false, routine=null) {
  if(store.state.activeWorkout){navigate("active");return;}
  const source = routine
    ? routine.exercises.map(ex => ({ ...ex, weight: ex.weightUnit === "kg" ? Number(ex.weight) : toKilograms(Number(ex.weight) || 0, ex.weightUnit === "lb" ? "lb" : currentWeightUnit()) }))
    : (starter ? starterExercises.map(ex => ({ ...ex, weight: toKilograms(ex.weight, "lb") })) : []);
  const workout=createWorkout(routine?.name || (starter?"Strength foundation":"Freestyle workout"),source);
  const saved = await store.update(s=>{s.activeWorkout=workout;});
  navigate("active");
  showToast(saved ? "Workout started and saved." : saveFailureMessage("Workout"));
}
function createRoutineBuilderExercise(exercise) {
  return {
    id: createId(),
    name: String(exercise.name || "").trim(),
    muscle: exercise.muscle || exercise.primaryMuscleLabels?.[0] || "General",
    setConfigurations: Array.from({ length: 3 }, () => ({ id: createId(), weight: 0, weightUnit: "kg", reps: 10 }))
  };
}

function routineExerciseToBuilder(exercise) {
  const configuredSets = Array.isArray(exercise.setConfigurations) && exercise.setConfigurations.length
    ? exercise.setConfigurations
    : Array.from({ length: Math.max(1, Math.min(30, Number(exercise.sets) || 3)) }, () => ({
        weight: exercise.weight ?? 0,
        weightUnit: exercise.weightUnit || "kg",
        reps: exercise.reps ?? 10
      }));
  return {
    id: exercise.id || createId(),
    name: exercise.name,
    muscle: exercise.muscle || "General",
    setConfigurations: configuredSets.map(set => ({
      id: set.id || createId(),
      weight: set.weightUnit === "lb" ? toKilograms(Number(set.weight) || 0, "lb") : Number(set.weight) || 0,
      weightUnit: "kg",
      reps: Math.max(1, Number(set.reps) || 10)
    }))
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
  if (!routineBuilderDraft) {
    navigate("workouts");
    return;
  }
  const draft = routineBuilderDraft;
  $("#routine-builder-title").textContent = editingRoutineId ? "Edit custom workout" : "Create custom workout";
  $("#routine-builder-name").value = draft.name;
  $("#routine-builder-notes").value = draft.notes;
  const unit = currentWeightUnit();
  const count = draft.exercises.length;
  $("#routine-builder-exercise-count").textContent = count ? `${count} ${count === 1 ? "exercise" : "exercises"} · ${draft.exercises.reduce((sum, exercise) => sum + exercise.setConfigurations.length, 0)} planned sets` : "Add exercises to build your workout.";
  $("#routine-builder-exercise-list").innerHTML = count ? draft.exercises.map((exercise, exerciseIndex) => `
    <article class="routine-builder-exercise-card" data-builder-exercise="${escapeHTML(exercise.id)}">
      <header class="routine-builder-exercise-heading">
        <div class="routine-builder-exercise-title"><span class="routine-builder-exercise-number">${exerciseIndex + 1}</span><div><h3>${escapeHTML(exercise.name)}</h3><small>${escapeHTML(formatDisplayLabel(exercise.muscle || "General"))}</small></div></div>
        <div class="routine-builder-card-actions">
          <button class="builder-icon-button" type="button" data-action="builder-move-exercise" data-id="${escapeHTML(exercise.id)}" data-direction="up" aria-label="Move ${escapeHTML(exercise.name)} up" ${exerciseIndex === 0 ? "disabled" : ""}>↑</button>
          <button class="builder-icon-button" type="button" data-action="builder-move-exercise" data-id="${escapeHTML(exercise.id)}" data-direction="down" aria-label="Move ${escapeHTML(exercise.name)} down" ${exerciseIndex === count - 1 ? "disabled" : ""}>↓</button>
          <button class="builder-icon-button builder-remove-button" type="button" data-action="builder-remove-exercise" data-id="${escapeHTML(exercise.id)}" aria-label="Remove ${escapeHTML(exercise.name)}">×</button>
        </div>
      </header>
      <div class="routine-set-table">
        <div class="routine-set-header"><span>SET</span><span>REPS</span><span>WEIGHT (${escapeHTML(unit)})</span><span></span></div>
        ${exercise.setConfigurations.map((set, setIndex) => `
          <div class="routine-set-row">
            <span class="routine-set-number">${setIndex + 1}</span>
            <input class="set-input routine-config-input" type="number" min="1" step="1" inputmode="numeric" data-builder-field="reps" data-exercise-id="${escapeHTML(exercise.id)}" data-set-id="${escapeHTML(set.id)}" aria-label="${escapeHTML(exercise.name)} set ${setIndex + 1} reps" value="${escapeHTML(set.reps)}">
            <input class="set-input routine-config-input" type="number" min="0" step="0.5" inputmode="decimal" data-builder-field="weight" data-exercise-id="${escapeHTML(exercise.id)}" data-set-id="${escapeHTML(set.id)}" aria-label="${escapeHTML(exercise.name)} set ${setIndex + 1} weight in ${escapeHTML(unit)}" value="${escapeHTML(formatWeight(displayRecordWeight(set.weight, set.weightUnit)))}">
            <button class="builder-remove-set" type="button" data-action="builder-remove-set" data-exercise-id="${escapeHTML(exercise.id)}" data-set-id="${escapeHTML(set.id)}" aria-label="Remove set ${setIndex + 1} from ${escapeHTML(exercise.name)}" ${exercise.setConfigurations.length === 1 ? "disabled" : ""}>×</button>
          </div>`).join("")}
      </div>
      <div class="routine-builder-card-footer"><button class="link-button" type="button" data-action="builder-add-set" data-id="${escapeHTML(exercise.id)}" ${exercise.setConfigurations.length >= 30 ? "disabled" : ""}>＋ Add set</button><span>${exercise.setConfigurations.length} ${exercise.setConfigurations.length === 1 ? "set" : "sets"}</span></div>
    </article>`).join("") : `<div class="routine-builder-empty"><strong>No exercises added yet</strong><p>Browse the exercise library and add the movements you want in this workout.</p><button class="button button-secondary" type="button" data-action="builder-add-exercise">＋ Browse exercise library</button></div>`;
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
    if (!exercise.name || !exercise.setConfigurations.length || exercise.setConfigurations.some(set =>
      set.reps === "" || set.weight === "" || !Number.isFinite(Number(set.reps)) || Number(set.reps) < 1 || !Number.isFinite(Number(set.weight)) || Number(set.weight) < 0)) {
      showToast(`Check the reps and weight values for ${exercise.name || "each exercise"}.`);
      return;
    }
  }
  const exercises = draft.exercises.map(exercise => {
    const setConfigurations = exercise.setConfigurations.map(set => ({
      id: set.id || createId(),
      reps: Number(set.reps),
      weight: Number(set.weight),
      weightUnit: "kg"
    }));
    return {
      id: exercise.id,
      name: exercise.name,
      muscle: exercise.muscle || "General",
      sets: setConfigurations.length,
      reps: setConfigurations[0].reps,
      weight: setConfigurations[0].weight,
      weightUnit: "kg",
      setConfigurations
    };
  });
  const record = {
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

document.addEventListener("keydown", event => {
  const point = event.target.closest?.(".exercise-history-line-point[data-history-session-id]");
  if (point && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    const screen = $("#exercise-detail-screen");
    if (screen) renderExercisePerformanceChart(screen, screen.dataset.historyPeriod || "6m", point.dataset.historySessionId, true);
    return;
  }
  const progressPoint = event.target.closest?.(".exercise-history-line-point[data-progress-session-id]");
  if (progressPoint && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    renderProgressChart(progressHistoryPeriod, progressPoint.dataset.progressSessionId, true);
  }
});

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
  const progressPoint = event.target.closest("[data-progress-session-id]");
  if (progressPoint) {
    renderProgressChart(progressHistoryPeriod, progressPoint.dataset.progressSessionId, true);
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
  const historyPoint=event.target.closest("[data-history-session-id]");
  if(historyPoint){
    const screen=$("#exercise-detail-screen");
    if(!screen)return;
    renderExercisePerformanceChart(screen,screen.dataset.historyPeriod || "6m",historyPoint.dataset.historySessionId, true);
    return;
  }
  const route=event.target.closest("[data-route]");if(route){navigate(route.dataset.route);return;}
  const goalTab=event.target.closest("[data-goal-filter]");if(goalTab){goalFilter=goalTab.dataset.goalFilter;renderGoals();return;}
  const detailTab=event.target.closest("[data-detail-tab]");if(detailTab){
    const screen=$("#exercise-detail-screen");if(!screen)return;
    const selected=detailTab.dataset.detailTab;
    $$('[data-detail-tab]',screen).forEach(tab=>{const active=tab.dataset.detailTab===selected;tab.classList.toggle("active",active);tab.setAttribute("aria-selected",String(active));});
    $$('[data-detail-panel]',screen).forEach(panel=>{const active=panel.dataset.detailPanel===selected;panel.classList.toggle("active",active);panel.hidden=!active;});
    return;
  }
  const action=event.target.closest("[data-action]");if(!action)return;
  const {action:kind,id,exerciseId,setId}=action.dataset;
  if(kind==="builder-cancel") { cancelRoutineBuilder(); return; }
  if(kind==="builder-save") { await saveRoutineBuilder(); return; }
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
      exercise.setConfigurations.push({ id: createId(), reps: Number(last?.reps) || 10, weight: Number(last?.weight) || 0, weightUnit: "kg" });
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
  if(kind==="discard-workout"&&confirm("Are you sure you want to discard this workout?")){const saved=await store.update(s=>s.activeWorkout=null);navigate("workouts");showToast(saved?"Workout discarded.":saveFailureMessage("Workout discard"));}
  if(kind==="toggle-exercise"){await store.update(s=>s.activeWorkout.exercises.forEach(ex=>ex.expanded=ex.id===id?!ex.expanded:false));renderActiveWorkout();}
  if(kind==="add-set"){await store.update(s=>{const ex=s.activeWorkout.exercises.find(e=>e.id===exerciseId);const last=ex.sets.at(-1);const weight=last?toKilograms(Number(last.weight)||0,last.weightUnit==="kg"?"kg":last.weightUnit==="lb"?"lb":currentWeightUnit()):0;ex.sets.push({id:createId(),weight,weightUnit:"kg",reps:last?.reps||10,completed:false});});renderActiveWorkout();}
  if(kind==="remove-set"){await store.update(s=>{const ex=s.activeWorkout.exercises.find(e=>e.id===exerciseId);ex.sets=ex.sets.filter(set=>set.id!==setId);});renderActiveWorkout();}
  if(kind==="toggle-set"){await store.update(s=>{const set=s.activeWorkout.exercises.find(e=>e.id===exerciseId).sets.find(x=>x.id===setId);set.completed=!set.completed;});renderActiveWorkout();}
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
  const builderField = target.dataset.builderField;
  if (!routineBuilderDraft) return;
  if (target.id === "routine-builder-name") {
    routineBuilderDraft.name = target.value;
    return;
  }
  if (target.id === "routine-builder-notes") {
    routineBuilderDraft.notes = target.value;
    return;
  }
  if (!builderField) return;
  const exercise = routineBuilderDraft.exercises.find(item => item.id === target.dataset.exerciseId);
  const set = exercise?.setConfigurations.find(item => item.id === target.dataset.setId);
  if (!set) return;
  if (target.value.trim() === "") {
    set[builderField] = "";
    return;
  }
  const value = Number(target.value);
  if (!Number.isFinite(value)) return;
  if (builderField === "weight") {
    set.weight = storedWeight(value);
    set.weightUnit = "kg";
  } else {
    set.reps = value;
  }
});

document.addEventListener("change",async event=>{
  const field=event.target.dataset.field;if(field){
    const {exerciseId,setId}=event.target.dataset;
    const number=Number(event.target.value);if(!Number.isFinite(number)||number<0){showToast("Enter a valid non-negative number.");renderActiveWorkout();return;}
    const saved=await store.update(s=>{const set=s.activeWorkout?.exercises.find(ex=>ex.id===exerciseId)?.sets.find(x=>x.id===setId);if(set){set[field]=field==="weight"?storedWeight(number):number;if(field==="weight")set.weightUnit="kg";}});
    if(!saved)showToast(saveFailureMessage("Set change"));
    $("#session-meta").textContent=`${store.state.activeWorkout.exercises.length} exercises · ${totalCompletedSets(store.state.activeWorkout)}/${totalSets(store.state.activeWorkout)} sets complete`;
  }
  if(event.target.id==="unit-setting"){if(store.requiresWeightMigration){event.target.value=currentWeightUnit();showToast("Confirm the original units of existing weights before switching units.");return;}const saved=await store.update(s=>s.settings.unit=event.target.value);if(!saved)showToast("Unit preference could not be saved.");renderActiveWorkout();}
});
window.addEventListener("hashchange",()=>navigate(location.hash.slice(1)||"home"));
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")void store.save();});
window.addEventListener("beforeunload",()=>{void store.save();});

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
