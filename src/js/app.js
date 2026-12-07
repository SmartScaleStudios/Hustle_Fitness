import { AppStore } from "./store.js";
import { createWorkout, starterExercises, elapsedSeconds, totalCompletedSets, totalSets, trainingVolume, completeWorkout } from "./workouts.js";

const store = new AppStore();
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
let currentRoute = "home";
let elapsedInterval = null;
let toastTimer = null;
let dialogSubmit = null;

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
  const valid = ["home","workouts","active","nutrition","progress","goals","profile"];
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
  $("#goal-list").innerHTML=goals.length?goals.map(g=>{
    const pct=Math.min(100,Math.max(0,Number(g.current)/Math.max(1,Number(g.target))*100));
    return `<article class="list-row goal-row"><div class="goal-row-top"><div><strong>${escapeHTML(g.name)}</strong><small>${fmt(g.current)} / ${fmt(g.target)} ${escapeHTML(g.unit)}</small></div><span class="tag">${Math.round(pct)}%</span></div><div class="progress-track"><span style="width:${pct}%"></span></div><button class="link-button" data-action="update-goal" data-id="${g.id}">Update progress</button> <button class="link-button" data-action="delete-goal" data-id="${g.id}">Delete</button></article>`;
  }).join(""):empty("No goals yet. Create a target that matters to you.");
}
function render() {
  if(currentRoute==="home") renderHome();
  if(currentRoute==="workouts") renderWorkoutLanding();
  if(currentRoute==="active") renderActiveWorkout();
  if(currentRoute==="nutrition") renderNutrition();
  if(currentRoute==="progress") renderProgress();
  if(currentRoute==="goals") renderGoals();
  if(currentRoute==="profile") $("#unit-setting").value=store.state.settings.unit;
}

function startWorkout(starter=false) {
  if(store.state.activeWorkout){navigate("active");return;}
  store.update(s=>{s.activeWorkout=createWorkout(starter?"Strength foundation":"Freestyle workout",starter?starterExercises:[]);});
  navigate("active"); showToast("Workout started. Your changes save automatically.");
}
function addExercise() {
  openForm("ADD EXERCISE","Exercise library","Add to workout",[
    {name:"name",label:"Exercise name",required:true,placeholder:"e.g. Dumbbell Shoulder Press"},
    {name:"muscle",label:"Primary muscle group",placeholder:"e.g. Shoulders"}
  ],values=>{
    if(!values.name.trim()) return false;
    store.update(s=>{s.activeWorkout.exercises.push({id:crypto.randomUUID(),name:values.name.trim(),muscle:values.muscle.trim()||"General",expanded:true,sets:[{id:crypto.randomUUID(),weight:0,reps:10,completed:false}]});});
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
function addGoal() {
  openForm("GOAL TRACKING","Create a goal","Create goal",[
    {name:"name",label:"Goal name",required:true,placeholder:"e.g. Complete 4 workouts per week"},
    {name:"target",label:"Target value",type:"number",min:1,required:true},
    {name:"unit",label:"Unit",placeholder:"workouts, lb, days..."}
  ],v=>{if(!v.name.trim()||+v.target<=0)return false;store.update(s=>s.goals.push({id:crypto.randomUUID(),name:v.name.trim(),target:+v.target,current:0,unit:v.unit.trim()||"total"}));renderGoals();showToast("Goal created.");return true;});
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
  const action=event.target.closest("[data-action]");if(!action)return;
  const {action:kind,id,exerciseId,setId}=action.dataset;
  if(kind==="start-workout")startWorkout(false);
  if(kind==="start-starter")startWorkout(true);
  if(kind==="resume-workout")navigate("active");
  if(kind==="show-history")$("#history-list").scrollIntoView({behavior:"smooth",block:"center"});
  if(kind==="add-exercise")addExercise();
  if(kind==="add-food")addFood();
  if(kind==="add-goal")addGoal();
  if(kind==="finish-workout")finishWorkout();
  if(kind==="discard-workout"&&confirm("Are you sure you want to discard this workout?")){store.update(s=>s.activeWorkout=null);navigate("workouts");showToast("Workout discarded.");}
  if(kind==="toggle-exercise"){store.update(s=>s.activeWorkout.exercises.forEach(ex=>ex.expanded=ex.id===id?!ex.expanded:false));renderActiveWorkout();}
  if(kind==="add-set"){store.update(s=>{const ex=s.activeWorkout.exercises.find(e=>e.id===exerciseId);ex.sets.push({id:crypto.randomUUID(),weight:ex.sets.at(-1)?.weight||0,reps:ex.sets.at(-1)?.reps||10,completed:false});});renderActiveWorkout();}
  if(kind==="remove-set"){store.update(s=>{const ex=s.activeWorkout.exercises.find(e=>e.id===exerciseId);ex.sets=ex.sets.filter(set=>set.id!==setId);});renderActiveWorkout();}
  if(kind==="toggle-set"){store.update(s=>{const set=s.activeWorkout.exercises.find(e=>e.id===exerciseId).sets.find(x=>x.id===setId);set.completed=!set.completed;});renderActiveWorkout();}
  if(kind==="remove-exercise"){if(confirm("Remove this exercise from the active workout?")){store.update(s=>s.activeWorkout.exercises=s.activeWorkout.exercises.filter(ex=>ex.id!==id));renderActiveWorkout();}}
  if(kind==="update-goal"){const goal=store.state.goals.find(g=>g.id===id);const next=prompt(`Current progress for ${goal.name}:`,goal.current);if(next!==null&&Number.isFinite(+next)&&+next>=0){store.update(s=>s.goals.find(g=>g.id===id).current=+next);renderGoals();}}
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

if("serviceWorker" in navigator && location.protocol!=="file:") {
  window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(err=>console.warn("PWA offline worker could not register.",err)));
}
let installPrompt=null;
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installPrompt=event;$("#install-button").hidden=false;});
$("#install-button").addEventListener("click",async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$("#install-button").hidden=true;});
navigate(location.hash.slice(1)||"home");

$("#dialog-cancel").addEventListener("click",()=>$("#entry-dialog").close());
