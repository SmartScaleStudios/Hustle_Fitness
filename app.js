import { AppStore } from "./store.js";
import { exerciseLibrary } from "./exercise-library.js";
import { createWorkout, starterExercises, elapsedSeconds, totalCompletedSets, totalSets, trainingVolume, completeWorkout } from "./workouts.js";

const store = new AppStore();
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
let currentRoute = "home";
let elapsedInterval = null;
let toastTimer = null;
let dialogSubmit = null;
let editingRoutineId = null;
let goalFilter = "all";
let libraryContext = "active";
let libraryReturnRoute = "active";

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
document.addEventListener("hustle:saved", () => setSaveStatus("All changes saved"));
document.addEventListener("hustle:save-error", () => setSaveStatus("Save failed", true));

function navigate(route) {
  const valid = ["home","workouts","active","library","nutrition","progress","goals","profile"];
  if (!valid.includes(route)) route = "home";
  currentRoute = route;
  $$(".view").forEach(view => view.classList.toggle("active", view.dataset.view === route));
  $$(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.route === route));
  $("#main-content").focus({ preventScroll: true });
  render();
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
function todayKey() { return new Date().toLocaleDateString(); }

function renderHome() {
  const workouts = store.state.workouts;
  const weekAgo = Date.now() - 7*86400000;
  $("#today-label").textContent = new Date().toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
  $("#total-workouts").textContent = workouts.length;
  $("#week-workouts").textContent = workouts.filter(w => new Date(w.completedAt).getTime() >= weekAgo).length;
  $("#total-volume").textContent = fmt(workouts.reduce((sum,w)=>sum+(w.volume||0),0));
  $("#active-goals").textContent = store.state.goals.filter(g=>Number(g.current)<Number(g.target)).length;
}
function renderWorkoutLanding() {
  const active = store.state.activeWorkout;
  $("#active-resume").innerHTML = active ? `<div class="list-row"><div><strong>Workout in progress</strong><small>${escapeHTML(active.name)} · ${totalCompletedSets(active)}/${totalSets(active)} sets complete</small></div><button class="button button-primary button-small" data-action="resume-workout">Continue →</button></div>` : "";
  const routines = store.state.routines || [];
  $("#routine-list").innerHTML = routines.length ? routines.map(routine => `<article class="routine-card routine-saved"><div><span class="tag">${escapeHTML(routine.category || "CUSTOM")}</span><h3>${escapeHTML(routine.name)}</h3><p class="muted">${routine.exercises.length} exercises · ${routine.exercises.reduce((n,e)=>n+Number(e.sets||0),0)} planned sets</p><small class="muted">${routine.exercises.map(e=>escapeHTML(e.name)).join(" · ")}</small></div><div class="routine-actions"><button class="button button-primary button-small" data-action="start-routine" data-id="${routine.id}">Start workout</button><button class="link-button" data-action="edit-routine" data-id="${routine.id}">Edit</button><button class="link-button" data-action="delete-routine" data-id="${routine.id}">Delete</button></div></article>`).join("") : empty("You haven't created a custom workout yet. Build your first routine and it will be saved here.");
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
      ${exercise.sets.map((set,i)=>`<div class="set-row" data-set="${set.id}"><span class="set-number">${i+1}</span><input class="set-input" type="number" min="0" step="0.5" aria-label="Set ${i+1} weight" data-field="weight" data-exercise-id="${exercise.id}" data-set-id="${set.id}" value="${escapeHTML(set.weight)}"><input class="set-input" type="number" min="0" step="1" aria-label="Set ${i+1} reps" data-field="reps" data-exercise-id="${exercise.id}" data-set-id="${set.id}" value="${escapeHTML(set.reps)}"><button class="complete-set ${set.completed?"done":""}" data-action="toggle-set" data-exercise-id="${exercise.id}" data-set-id="${set.id}" aria-label="${set.completed?"Mark incomplete":"Complete set"}">${set.completed?"✓":"○"}</button><button class="remove-set" data-action="remove-set" data-exercise-id="${exercise.id}" data-set-id="${set.id}" aria-label="Remove set">×</button></div>`).join("")}
      <div class="exercise-actions"><button class="link-button" data-action="add-set" data-exercise-id="${exercise.id}">＋ Add set</button><button class="link-button" data-action="remove-exercise" data-id="${exercise.id}">Remove exercise</button></div></div>` : ""}
    </article>`).join("");
  renderElapsed();
}
function exerciseMuscleIllustration(exercise) {
  // Lightweight inline anatomical-style icon; highlights are visual guides, not medical diagrams.
  const muscles = (exercise.primaryMuscles || []).map(value => value.toLowerCase());
  const muscle = muscles[0] || "general";
  const front = ["abdominals", "chest", "biceps", "forearms", "quadriceps", "adductors", "abductors", "neck", "shoulders", "calves"].includes(muscle);
  const highlights = {
    abdominals: '<path d="M43 48 Q50 45 57 48 L56 72 Q50 77 44 72Z"/>',
    chest: '<path d="M34 31 Q42 27 49 34 L48 45 Q40 47 34 41Z M51 34 Q58 27 66 31 L66 41 Q60 47 52 45Z"/>',
    biceps: '<path d="M25 37 Q30 34 33 40 L29 55 Q25 58 23 52Z M67 40 Q70 34 75 37 L77 52 Q75 58 71 55Z"/>',
    triceps: '<path d="M24 39 Q29 34 33 40 L30 55 Q25 59 22 52Z M67 40 Q71 34 76 39 L78 52 Q75 59 70 55Z"/>',
    forearms: '<path d="M21 54 L28 53 L24 73 L18 72Z M72 53 L79 54 L82 72 L76 73Z"/>',
    shoulders: '<path d="M30 27 Q37 22 42 31 L36 42 Q28 41 27 35Z M58 31 Q63 22 70 27 L73 35 Q72 41 64 42Z"/>',
    lats: '<path d="M35 44 L43 40 L46 62 L39 69 L31 55Z M57 40 L65 44 L69 55 L61 69 L54 62Z"/>',
    "middle back": '<path d="M42 34 L58 34 L61 51 L50 58 L39 51Z"/>',
    "upper back": '<path d="M39 27 Q50 23 61 27 L60 42 L50 47 L40 42Z"/>',
    traps: '<path d="M42 23 L50 28 L58 23 L62 36 L50 43 L38 36Z"/>',
    "lower back": '<path d="M43 53 L57 53 L59 68 L50 73 L41 68Z"/>',
    quadriceps: '<path d="M37 73 L47 73 L45 103 L37 104Z M53 73 L63 73 L63 104 L55 103Z"/>',
    hamstrings: '<path d="M36 72 L46 72 L44 103 L36 104Z M54 72 L64 72 L64 104 L56 103Z"/>',
    glutes: '<path d="M39 60 Q50 56 61 60 L63 73 Q50 80 37 73Z"/>',
    calves: '<path d="M38 88 L46 88 L44 111 L37 111Z M54 88 L62 88 L63 111 L56 111Z"/>',
    adductors: '<path d="M46 73 L50 75 L49 98 L43 89Z M54 73 L50 75 L51 98 L57 89Z"/>',
    abductors: '<path d="M34 66 L42 67 L43 82 L36 87 L31 76Z M58 67 L66 66 L69 76 L64 87 L57 82Z"/>',
    neck: '<path d="M45 16 L55 16 L57 29 L50 33 L43 29Z"/>',
    cardio: '<path d="M42 35 Q50 27 58 35 Q64 43 50 55 Q36 43 42 35Z"/>',
    general: '<path d="M39 34 Q50 29 61 34 L61 70 L56 75 L44 75 L39 70Z"/>'
  };
  const target = highlights[muscle] || highlights.general;
  const silhouette = '<circle cx="50" cy="10" r="7"/><path d="M43 19 Q50 16 57 19 L63 27 L70 31 L80 51 L74 55 L65 39 L63 56 L68 76 L62 79 L58 61 L56 78 L60 111 L53 113 L50 83 L47 113 L40 111 L44 78 L42 61 L38 79 L32 76 L37 56 L35 39 L26 55 L20 51 L30 31 L37 27Z"/>';
  return `<svg class="muscle-illustration" viewBox="0 0 100 120" role="img" aria-label="Illustration highlighting ${escapeHTML(muscle)}" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="body-${escapeHTML(exercise.id)}"><path d="M43 19 Q50 16 57 19 L63 27 L70 31 L80 51 L74 55 L65 39 L63 56 L68 76 L62 79 L58 61 L56 78 L60 111 L53 113 L50 83 L47 113 L40 111 L44 78 L42 61 L38 79 L32 76 L37 56 L35 39 L26 55 L20 51 L30 31 L37 27Z"/></clipPath></defs><g fill="#aeb3b8" stroke="#e2e5e8" stroke-width="1.3" stroke-linejoin="round">${silhouette}</g><g clip-path="url(#body-${escapeHTML(exercise.id)})" fill="var(--muscle-highlight)">${target}</g><path d="M50 19V77" stroke="#717981" stroke-width=".8" opacity=".55"/></svg>`;
}

function renderExerciseLibrary() {
  const search = ($("#library-search")?.value || "").trim().toLowerCase();
  const muscle = $("#library-muscle")?.value || "all";
  const equipment = $("#library-equipment")?.value || "all";
  const type = $("#library-type")?.value || "all";
  const filtered = exerciseLibrary.filter(ex => {
    const text = `${ex.name} ${ex.muscle} ${ex.equipment} ${ex.type} ${ex.secondary}`.toLowerCase();
    const matchesMuscle = muscle === "all" ||
      (muscle === "category:cardio" ? ex.category === "cardio" : ex.primaryMuscles.includes(muscle));
    return (!search || text.includes(search)) && matchesMuscle &&
      (equipment === "all" || ex.equipment === equipment) && (type === "all" || ex.type === type);
  });
  $("#library-count").textContent = `${filtered.length} exercises`;
  $("#library-list").innerHTML = filtered.length ? filtered.map(ex => `
    <article class="library-card exercise-library-tile">
      <button class="library-card-main" type="button" data-action="exercise-details" data-id="${ex.id}" aria-label="View ${escapeHTML(ex.name)} details">
        <span class="library-muscle-art">${exerciseMuscleIllustration(ex)}</span>
        <span class="library-card-copy"><strong>${escapeHTML(ex.name)}</strong><small>${escapeHTML(ex.muscle)}</small><em>${escapeHTML(ex.equipment)}</em></span>
      </button>
      <button class="library-add-icon" type="button" data-action="select-library-exercise" data-id="${ex.id}" aria-label="Add ${escapeHTML(ex.name)}">＋</button>
    </article>`).join("") : empty("No exercises match those filters. Try a different search.");
}
function initializeLibraryFilters() {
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
      values.map(value => `<option value="${escapeHTML(value)}">${escapeHTML(value)}</option>`).join("");
  });
}
function openExerciseLibrary(context = "active") {
  libraryContext = context;
  libraryReturnRoute = context === "routine" ? "workouts" : "active";
  if (context === "active" && !store.state.activeWorkout) {
    showToast("Start a workout before adding exercises."); return;
  }
  navigate("library");
}
function addLibraryExercise(exercise) {
  if (libraryContext === "routine") {
    const textarea = $("#dialog-fields [name=exercises]");
    if (textarea) {
      const line = `${exercise.name} | ${exercise.muscle} | 3 | 10 | 0`;
      textarea.value = textarea.value.trim() ? `${textarea.value.trim()}\\n${line}` : line;
      navigate("workouts");
      $("#entry-dialog").showModal();
      showToast(`${exercise.name} added to your workout draft.`);
    } else {
      navigate("workouts");
      showToast("Open a workout draft first, then add an exercise.");
    }
    return;
  }
  store.update(state => state.activeWorkout.exercises.push({
    id: crypto.randomUUID(), name: exercise.name, muscle: exercise.muscle, expanded: true,
    sets: Array.from({length:3}, () => ({id:crypto.randomUUID(),weight:0,reps:10,completed:false}))
  }));
  navigate("active");
  showToast(`${exercise.name} added to your workout.`);
}
function showExerciseDetails(exercise) {
  const priorSessions = store.state.workouts
    .map(workout => {
      const matching = (workout.exercises || []).filter(item =>
        item.name?.toLowerCase() === exercise.name.toLowerCase()
      );
      if (!matching.length) return null;
      const sets = matching.flatMap(item => item.sets || []).filter(set => set.completed);
      if (!sets.length) return null;
      const best = sets.reduce((value, set) =>
        Number(set.weight || 0) * Number(set.reps || 0) > Number(value.weight || 0) * Number(value.reps || 0) ? set : value
      , sets[0]);
      return { workout, sets, best };
    })
    .filter(Boolean)
    .sort((a,b) => new Date(b.workout.completedAt || b.workout.date || 0) - new Date(a.workout.completedAt || a.workout.date || 0));
  const last = priorSessions[0];
  const bestSet = priorSessions.flatMap(session => session.sets)
    .reduce((best, set) => !best || Number(set.weight || 0) > Number(best.weight || 0) ? set : best, null);
  const muscles = exercise.primaryMuscles?.length ? exercise.primaryMuscles : [exercise.muscle].filter(Boolean);
  const overlay = document.createElement("section");
  overlay.className = "exercise-detail-screen";
  overlay.id = "exercise-detail-screen";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "exercise-detail-title");
  const safeInstructions = (exercise.instructions || "Instructions have not yet been added for this exercise.")
    .split(/\n+/).map(line => line.trim()).filter(Boolean);
  overlay.innerHTML = `
    <header class="exercise-detail-header">
      <button class="icon-button" type="button" data-action="close-exercise-details" aria-label="Back to exercise library">←</button>
      <span class="eyebrow">EXERCISE GUIDE</span>
      <button class="icon-button" type="button" data-action="favorite-exercise" data-id="${escapeHTML(exercise.id)}" aria-label="Favorite exercise">☆</button>
    </header>
    <div class="exercise-detail-scroll">
      <section class="exercise-detail-hero">
        <p class="eyebrow">MOVEMENT REFERENCE</p>
        <h1 id="exercise-detail-title">${escapeHTML(exercise.name)}</h1>
        <div class="exercise-detail-tags"><span>${escapeHTML(muscles[0] || "Exercise")}</span><span>${escapeHTML(exercise.equipment || "Equipment not specified")}</span><span>${escapeHTML(exercise.type || "Strength")}</span></div>
        <div class="exercise-detail-visual" aria-label="Exercise illustration placeholder">
          <div class="exercise-detail-visual-mark">H</div>
          <span>DEMONSTRATION</span>
          <small>Exercise demonstration media can be added when a suitable licensed source is selected.</small>
        </div>
      </section>
      <section class="exercise-detail-section">
        <div class="exercise-detail-section-heading"><div><p class="eyebrow">THE MOVEMENT</p><h2>How to perform</h2></div></div>
        <ol class="exercise-instruction-list">${safeInstructions.map((line,index)=>`<li><span>${index+1}</span><p>${escapeHTML(line)}</p></li>`).join("")}</ol>
      </section>
      <section class="exercise-detail-section">
        <div class="exercise-detail-section-heading"><div><p class="eyebrow">MUSCLE FOCUS</p><h2>Muscles worked</h2></div></div>
        <div class="exercise-muscle-chips">${muscles.map(muscle=>`<span>${escapeHTML(muscle)}</span>`).join("")}</div>
        ${exercise.secondary ? `<p class="exercise-detail-muted">Also involved: ${escapeHTML(exercise.secondary)}</p>` : ""}
      </section>
      <section class="exercise-detail-section">
        <div class="exercise-detail-section-heading"><div><p class="eyebrow">YOUR TRAINING</p><h2>Performance history</h2></div><span class="exercise-detail-count">${priorSessions.length} sessions</span></div>
        <div class="exercise-history-metrics">
          <article><span>LAST PERFORMED</span><strong>${last ? new Date(last.workout.completedAt || last.workout.date).toLocaleDateString(undefined,{month:"short",day:"numeric"}) : "—"}</strong></article>
          <article><span>BEST WEIGHT</span><strong>${bestSet ? `${fmt(bestSet.weight)} ${store.state.settings?.unit || "lb"}` : "—"}</strong></article>
        </div>
        ${priorSessions.length ? `<div class="exercise-history-list">${priorSessions.slice(0,5).map(session=>`<div><span>${new Date(session.workout.completedAt || session.workout.date).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}</span><strong>${session.sets.length} completed sets</strong></div>`).join("")}</div>` : `<p class="exercise-detail-muted">Your completed sets for this exercise will appear here after your first workout.</p>`}
      </section>
      <section class="exercise-detail-section exercise-detail-tips">
        <p class="eyebrow">TRAINING NOTE</p>
        <p>Use a controlled range of motion and choose a load that lets you maintain good technique throughout each set.</p>
      </section>
    </div>
    <footer class="exercise-detail-footer">
      <button class="button button-secondary" type="button" data-action="close-exercise-details">Close</button>
      <button class="button button-primary" type="button" data-action="detail-add-exercise" data-id="${escapeHTML(exercise.id)}">＋ Add to workout</button>
    </footer>`;
  document.body.append(overlay);
  document.body.classList.add("exercise-detail-open");
  overlay.querySelector('[data-action="close-exercise-details"]').focus();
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
  $("#progress-volume").textContent=fmt(workouts.reduce((s,w)=>s+(w.volume||0),0));
  $("#progress-history").innerHTML=workouts.length?workouts.slice().sort((a,b)=>new Date(b.completedAt)-new Date(a.completedAt)).slice(0,10).map(workoutRow).join(""):empty("Complete workouts to start building your training history.");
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
  if(currentRoute==="active") renderActiveWorkout();
  if(currentRoute==="library") renderExerciseLibrary();
  if(currentRoute==="nutrition") renderNutrition();
  if(currentRoute==="progress") renderProgress();
  if(currentRoute==="goals") renderGoals();
  if(currentRoute==="profile") $("#unit-setting").value=store.state.settings.unit;
}

function startWorkout(starter=false, routine=null) {
  if(store.state.activeWorkout){navigate("active");return;}
  const source=routine ? routine.exercises : (starter?starterExercises:[]);
  const workout=createWorkout(routine?.name || (starter?"Strength foundation":"Freestyle workout"),source);
  store.update(s=>{s.activeWorkout=workout;});
  navigate("active"); showToast("Workout started. Your changes save automatically.");
}
function routineExerciseText(routine) {
  return routine.exercises.map(ex=>`${ex.name} | ${ex.muscle||"General"} | ${ex.sets||3} | ${ex.reps||10} | ${ex.weight||0}`).join("\n");
}
function createRoutine(routine=null) {
  editingRoutineId=routine?.id||null;
  openForm(routine?"EDIT SAVED WORKOUT":"WORKOUT BUILDER",routine?"Edit custom workout":"Create custom workout",routine?"Save changes":"Save workout",[
    {name:"name",label:"Workout name",required:true,placeholder:"e.g. Upper body strength"},
    {name:"category",label:"Workout focus",type:"select",options:["Full Body","Upper Body","Lower Body","Push","Pull","Legs","Core","Conditioning","Custom"].map(x=>({value:x,label:x}))},
    {name:"description",label:"Description (optional)",placeholder:"What is this workout designed to train?"},
    {name:"exercises",label:"Exercises — one per line",placeholder:"Bench Press | Chest | 4 | 8 | 135"}
  ],values=>{
    const parsed=values.exercises.split("\n").map(line=>line.trim()).filter(Boolean).map(line=>{
      const [name,muscle="General",sets="3",reps="10",weight="0"]=line.split("|").map(x=>x.trim());
      return {name,muscle,sets:Math.max(1,Math.min(30,Number(sets)||3)),reps:Math.max(1,Number(reps)||10),weight:Math.max(0,Number(weight)||0)};
    });
    if(!values.name.trim()){showToast("Give your workout a name.");return false;}
    if(!parsed.length||parsed.some(ex=>!ex.name)){showToast("Add at least one valid exercise.");return false;}
    const record={id:editingRoutineId||crypto.randomUUID(),name:values.name.trim(),category:values.category,description:values.description.trim(),exercises:parsed,updatedAt:new Date().toISOString()};
    store.update(s=>{const index=s.routines.findIndex(r=>r.id===editingRoutineId);if(index>=0)s.routines[index]=record;else s.routines.unshift(record);});
    renderWorkoutLanding();showToast(editingRoutineId?"Workout updated.":"Custom workout saved.");editingRoutineId=null;return true;
  });
  const fields=$("#dialog-fields");
  const name=fields.querySelector('[name="name"]'),cat=fields.querySelector('[name="category"]'),desc=fields.querySelector('[name="description"]'),exercise=fields.querySelector('[name="exercises"]');
  if(routine){name.value=routine.name;cat.value=routine.category||"Custom";desc.value=routine.description||"";}
  exercise.outerHTML=`<textarea class="field-input routine-exercise-editor" name="exercises" rows="7" required placeholder="Bench Press | Chest | 4 | 8 | 135&#10;Lat Pulldown | Back | 3 | 10 | 100">${routine?escapeHTML(routineExerciseText(routine)):""}</textarea>`;
  const browse=document.createElement("button");browse.type="button";browse.className="button button-secondary full-width";browse.textContent="＋ Choose from exercise library";browse.addEventListener("click",()=>{libraryContext="routine";libraryReturnRoute="workouts";$("#entry-dialog").close();navigate("library");});fields.append(browse);
  const hint=document.createElement("p");hint.className="fine-print";hint.textContent="Format: Exercise name | Muscle group | Sets | Reps | Starting weight. One exercise per line.";fields.append(hint);
}
function addExercise() {
  openForm("ADD EXERCISE","Add an exercise","Add to workout",[
    {name:"name",label:"Exercise name",required:true,placeholder:"e.g. Dumbbell Shoulder Press"},
    {name:"muscle",label:"Primary muscle group",placeholder:"e.g. Shoulders"},
    {name:"sets",label:"Planned sets",type:"number",min:1}
  ],values=>{
    if(!values.name.trim()) return false;
    store.update(s=>{s.activeWorkout.exercises.push({id:crypto.randomUUID(),name:values.name.trim(),muscle:values.muscle.trim()||"General",expanded:true,sets:Array.from({length:Math.max(1,Math.min(30,+values.sets||3))},()=>({id:crypto.randomUUID(),weight:0,reps:10,completed:false}))});});
    renderActiveWorkout();showToast("Exercise added.");return true;
  });
}
function openForm(eyebrow,title,submitLabel,fields,onSubmit) {
  $("#dialog-eyebrow").textContent=eyebrow;$("#dialog-title").textContent=title;$("#dialog-submit").textContent=submitLabel;
  $("#dialog-fields").innerHTML=fields.map(field=>`<label class="field-label">${escapeHTML(field.label)}${field.type==="select"?`<select class="field-select" name="${field.name}">${field.options.map(o=>`<option value="${escapeHTML(o.value)}">${escapeHTML(o.label)}</option>`).join("")}</select>`:`<input class="field-input" name="${field.name}" type="${field.type||"text"}" ${field.required?"required":""} ${field.min!==undefined?`min="${field.min}"`:""} placeholder="${escapeHTML(field.placeholder||"")}">`}</label>`).join("");
  dialogSubmit=onSubmit;$("#entry-dialog").showModal();
}
$("#entry-form").addEventListener("submit",event=>{
  event.preventDefault();const values=Object.fromEntries(new FormData(event.currentTarget).entries());
  if(dialogSubmit?.(values)!==false) $("#entry-dialog").close();
});
function addFood() {
  openForm("FOOD JOURNAL","Add food","Save food",[
    {name:"name",label:"Food / meal item",required:true,placeholder:"e.g. Grilled chicken and rice"},
    {name:"meal",label:"Meal",type:"select",options:[{value:"Breakfast",label:"Breakfast"},{value:"Lunch",label:"Lunch"},{value:"Dinner",label:"Dinner"},{value:"Snack",label:"Snack"}]},
    {name:"calories",label:"Calories (kcal)",type:"number",min:0,required:true},
    {name:"protein",label:"Protein (g)",type:"number",min:0},{name:"carbs",label:"Carbs (g)",type:"number",min:0},{name:"fat",label:"Fat (g)",type:"number",min:0}
  ],v=>{if(!v.name.trim())return false;store.update(s=>s.foods.push({id:crypto.randomUUID(),name:v.name.trim(),meal:v.meal,date:todayKey(),calories:+v.calories||0,protein:+v.protein||0,carbs:+v.carbs||0,fat:+v.fat||0}));renderNutrition();showToast("Food entry saved.");return true;});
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
  ],v=>{
    if(!v.name.trim()||+v.target<=0||+v.current<0){showToast("Check the goal name and target values.");return false;}
    const record={id:existing?.id||crypto.randomUUID(),name:v.name.trim(),category:v.category,description:v.description.trim(),current:+v.current||0,target:+v.target,unit:v.unit.trim(),deadline:v.deadline||"",updatedAt:new Date().toISOString()};
    store.update(s=>{const index=s.goals.findIndex(g=>g.id===record.id);if(index>=0)s.goals[index]=record;else s.goals.unshift(record);});
    renderGoals();showToast(existing?"Goal updated.":"Goal created.");return true;
  });
  if(existing){const form=$("#dialog-fields");for(const [key,value] of Object.entries(existing)){const input=form.querySelector(`[name="${key}"]`);if(input)input.value=value??"";}}
}
function finishWorkout() {
  const w=store.state.activeWorkout;if(!w)return;
  if(totalCompletedSets(w)===0&&!confirm("No sets are marked complete. Finish this workout anyway?"))return;
  if(totalCompletedSets(w)<totalSets(w)&&!confirm("Some sets are incomplete. Finish this workout anyway? Incomplete sets will remain incomplete."))return;
  const completed=completeWorkout(w);
  store.update(s=>{s.workouts.push(completed);s.activeWorkout=null;});
  navigate("workouts");showToast("Workout saved to history.");
}

document.addEventListener("click",event=>{
  const route=event.target.closest("[data-route]");if(route){navigate(route.dataset.route);return;}
  const goalTab=event.target.closest("[data-goal-filter]");if(goalTab){goalFilter=goalTab.dataset.goalFilter;renderGoals();return;}
  const action=event.target.closest("[data-action]");if(!action)return;
  const {action:kind,id,exerciseId,setId}=action.dataset;
  if(kind==="start-workout")startWorkout(false);
  if(kind==="start-starter")startWorkout(true);
  if(kind==="create-routine")createRoutine();
  if(kind==="edit-routine"){const routine=store.state.routines.find(r=>r.id===id);if(routine)createRoutine(routine);}
  if(kind==="start-routine"){const routine=store.state.routines.find(r=>r.id===id);if(routine)startWorkout(false,routine);}
  if(kind==="delete-routine"&&confirm("Delete this saved custom workout?")){store.update(s=>s.routines=s.routines.filter(r=>r.id!==id));renderWorkoutLanding();showToast("Custom workout deleted.");}
  if(kind==="resume-workout")navigate("active");
  if(kind==="show-history")$("#history-list").scrollIntoView({behavior:"smooth",block:"center"});
  if(kind==="add-exercise")openExerciseLibrary("active");
  if(kind==="exercise-details"){const exercise=exerciseLibrary.find(item=>item.id===id);if(exercise)showExerciseDetails(exercise);}
  if(kind==="close-exercise-details"){const screen=$("#exercise-detail-screen");if(screen)screen.remove();document.body.classList.remove("exercise-detail-open");}
  if(kind==="detail-add-exercise"){const exercise=exerciseLibrary.find(item=>item.id===id);if(exercise){if(store.state.activeWorkout){addLibraryExercise(exercise);}else{libraryContext="active";navigate("workouts");showToast("Start a workout to add this exercise.");}const screen=$("#exercise-detail-screen");if(screen)screen.remove();document.body.classList.remove("exercise-detail-open");}}
  if(kind==="favorite-exercise"){showToast("Exercise favorites are coming in a future update.");}
  if(kind==="select-library-exercise"){const exercise=exerciseLibrary.find(item=>item.id===id);if(exercise)addLibraryExercise(exercise);}
  if(kind==="reset-library-filters"){
    ["library-muscle","library-equipment","library-type"].forEach(filterId=>{$("#"+filterId).value="all";});
    renderExerciseLibrary();
    showToast("Filters reset to all exercises.");
  }
  if(kind==="add-food")addFood();
  if(kind==="add-goal")addGoal();
  if(kind==="edit-goal"){const goal=store.state.goals.find(g=>g.id===id);if(goal)addGoal(goal);}
  if(kind==="finish-workout")finishWorkout();
  if(kind==="discard-workout"&&confirm("Are you sure you want to discard this workout?")){store.update(s=>s.activeWorkout=null);navigate("workouts");showToast("Workout discarded.");}
  if(kind==="toggle-exercise"){store.update(s=>s.activeWorkout.exercises.forEach(ex=>ex.expanded=ex.id===id?!ex.expanded:false));renderActiveWorkout();}
  if(kind==="add-set"){store.update(s=>{const ex=s.activeWorkout.exercises.find(e=>e.id===exerciseId);ex.sets.push({id:crypto.randomUUID(),weight:ex.sets.at(-1)?.weight||0,reps:ex.sets.at(-1)?.reps||10,completed:false});});renderActiveWorkout();}
  if(kind==="remove-set"){store.update(s=>{const ex=s.activeWorkout.exercises.find(e=>e.id===exerciseId);ex.sets=ex.sets.filter(set=>set.id!==setId);});renderActiveWorkout();}
  if(kind==="toggle-set"){store.update(s=>{const set=s.activeWorkout.exercises.find(e=>e.id===exerciseId).sets.find(x=>x.id===setId);set.completed=!set.completed;});renderActiveWorkout();}
  if(kind==="remove-exercise"){if(confirm("Remove this exercise from the active workout?")){store.update(s=>s.activeWorkout.exercises=s.activeWorkout.exercises.filter(ex=>ex.id!==id));renderActiveWorkout();}}
  if(kind==="update-goal"){const goal=store.state.goals.find(g=>g.id===id);openForm("GOAL CHECK-IN",`Update ${goal.name}`,"Save progress",[{name:"current",label:`Current progress (${goal.unit})`,type:"number",min:0,required:true}],v=>{if(!Number.isFinite(+v.current)||+v.current<0)return false;store.update(s=>s.goals.find(g=>g.id===id).current=+v.current);renderGoals();showToast("Goal progress updated.");return true;});$("#dialog-fields [name=current]").value=goal.current;}
  if(kind==="delete-goal"&&confirm("Delete this goal?")){store.update(s=>s.goals=s.goals.filter(g=>g.id!==id));renderGoals();}
  if(kind==="reset-data"&&confirm("This permanently clears all locally saved Hustle Fitness data on this browser. Continue?")){store.reset();navigate("home");showToast("Local data reset.");}
});
document.addEventListener("change",event=>{
  const field=event.target.dataset.field;if(field){
    const {exerciseId,setId}=event.target.dataset;
    const number=Number(event.target.value);if(!Number.isFinite(number)||number<0){showToast("Enter a valid non-negative number.");renderActiveWorkout();return;}
    store.update(s=>{const set=s.activeWorkout?.exercises.find(ex=>ex.id===exerciseId)?.sets.find(x=>x.id===setId);if(set)set[field]=number;});
    $("#session-meta").textContent=`${store.state.activeWorkout.exercises.length} exercises · ${totalCompletedSets(store.state.activeWorkout)}/${totalSets(store.state.activeWorkout)} sets complete`;
  }
  if(event.target.id==="unit-setting"){store.update(s=>s.settings.unit=event.target.value);}
});
window.addEventListener("hashchange",()=>navigate(location.hash.slice(1)||"home"));
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")store.save();});
window.addEventListener("beforeunload",()=>store.save());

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

function activateAvailableUpdate() {
  const waitingWorker = appWorkerRegistration?.waiting;
  if (!waitingWorker) return false;
  setUpdateStatus("A new version is ready. Applying it now…", "success");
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
      if (navigator.serviceWorker.controller) activateAvailableUpdate();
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
        activateAvailableUpdate();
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
      activateAvailableUpdate();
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
        activateAvailableUpdate();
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
initializeLibraryFilters();
["library-search","library-muscle","library-equipment","library-type"].forEach(id => {
  const control = $("#"+id);
  control.addEventListener(id === "library-search" ? "input" : "change", renderExerciseLibrary);
});
navigate(location.hash.slice(1)||"home");

$("#dialog-cancel").addEventListener("click",()=>$("#entry-dialog").close());
