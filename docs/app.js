import { MAP_LIST, ROUND_PHASES, UTILITY_CATEGORIES, classifyPhase } from "./lib/val-maps.js";
import { BENCHMARK_VAL_DOSSIERS, SAMPLE_VAL_GRID_PACK } from "./lib/calibration.js";
import { filterUtilityEvents, analyzeOperatorProfile, generateTacticalInsights, generateAntiStratBrief, auditLeaks, timeLabel } from "./lib/val-analytics.js";
import { exportDossier, readDossier, roundScope, WEAPONS, STYLES } from "./lib/dossier.js";
import { BUY_STATES } from "./lib/statistics.js";
import { canonical, seal } from "./lib/integrity.js";
import { overlay, displayedRows, legend, frameAt, timingMarkers } from "./lib/tactical-map.js";
import { header, views, toolbar, arena, inspector, selfScout, veto, intelligence } from "./lib/workspace.js";
import { noteKey, markdown, brief } from "./lib/brief.js";
import { showRoundLog } from "./lib/round-log.js";
import { icon } from "./lib/icons.js";
import { $, $$, name } from "./lib/ui.js";

const packs = [...BENCHMARK_VAL_DOSSIERS, SAMPLE_VAL_GRID_PACK];
const storageKey = "valosight_state_v1";
const defaults = { map:"ascent", side:"defense", category:"all", roundPhase:"all", agent:"all", sniperAgent:"all", weapon:"all", style:"all", buy:"all" };
const options = {
  map:MAP_LIST.map(m=>m.id), side:["defense","attack","all","unknown"], category:["all",...UTILITY_CATEGORIES.map(c=>c.id)],
  roundPhase:ROUND_PHASES.map(p=>p.id), weapon:["all",...WEAPONS], style:["all",...STYLES], buy:["all",...BUY_STATES],
};
const layerDefaults = view => ({ heat:view!=="sniper", pins:view!=="sniper", lines:view==="sniper", counters:false, labels:true });
const compact = () => matchMedia("(max-width: 700px)").matches;
const isView = id => Object.hasOwn(views,id);
const route = () => location.hash.slice(1);
const isArena = () => state.view==="utility" || state.view==="sniper";
const sameEvent = (a,b) => a && b && ["map","side","player","agent","weapon","angleStyle","ability","callout","roundPhase","x","y","dx","dy","basis"].every(k=>a[k]===b[k]);

function restore() {
  let saved;
  try { saved=JSON.parse(localStorage.getItem(storageKey)); } catch { /* Storage is optional. */ }
  const imports = [], ids = new Set(packs.map(t=>t.id));
  const aliases = new Map();
  for (const raw of Array.isArray(saved?.imports)?saved.imports:[]) {
    try {
      const item = readDossier(raw);
      if (typeof raw.id==="string" && !ids.has(raw.id) && item.id!==raw.id) aliases.set(raw.id,item.id);
      if (item.sourceKind==="synthetic" || ids.has(item.id)) continue;
      ids.add(item.id);
      imports.push(item);
    } catch { /* Skip a damaged legacy pack, preserving the others. */ }
  }
  const filters = { ...defaults };
  for (const [k,values] of Object.entries(options)) if (values.includes(saved?.filters?.[k])) filters[k]=saved.filters[k];
  for (const k of ["agent","sniperAgent"]) if (typeof saved?.filters?.[k]==="string") filters[k]=saved.filters[k];
  const notes = Object.create(null);
  if (saved?.notes && typeof saved.notes==="object") {
    for (const [k,v] of Object.entries(saved.notes)) {
      if (typeof v!=="string") continue;
      let key=k;
      try {
        const parts=JSON.parse(k);
        if (Array.isArray(parts) && aliases.has(parts[0])) {
          parts[0]=aliases.get(parts[0]);
          key=JSON.stringify(parts);
        }
      } catch { /* Keep unrecognized note keys intact. */ }
      notes[key]=v;
    }
  }
  const team = aliases.get(saved?.team) || saved?.team;
  const opponent = aliases.get(saved?.opponent) || saved?.opponent;
  const view = isView(route()) ? route() : isView(saved?.view) ? saved.view : "utility";
  return {
    imports, filters, notes, team:ids.has(team)?team:packs[0].id, view,
    opponent:ids.has(opponent)?opponent:"cloud9-self",
    layers:layerDefaults(view), speed:1, window:"half", insight:0,
  };
}

const state = restore();
const roundLog = $("#round-log");
const teams = () => [...packs,...state.imports];
const teamById = id => teams().find(t=>t.id===id);
const currentNote = () => noteKey(state.team,state.filters);
const notes = () => state.notes[currentNote()] || "";
let model, baseModel, selected, noticeTimer, importing, savedImports;
let filePair = {};
let elapsed=0, playing=false, replay=false, frame, then=0;
function notify(message) {
  const el = $("#notice");
  el.textContent=message;
  el.classList.add("show");
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>el.classList.remove("show"),3800);
}
function save() {
  try {
    savedImports ??= state.imports.map(seal);
    const { team,opponent,filters,view,notes } = state;
    localStorage.setItem(storageKey,JSON.stringify({ team,opponent,filters,view,notes,imports:savedImports }));
    return true;
  } catch {
    notify("Storage unavailable or full. This session still works. Export a local copy.");
    return false;
  }
}

function buildModel() {
  if (state.view==="self" && !teamById(state.team)?.isSelfScout) state.team="cloud9-self";
  if (state.team===state.opponent) state.opponent=teams().find(t=>t.id!==state.team).id;
  const d=teamById(state.team), f=state.filters, map=MAP_LIST.find(m=>m.id===f.map);
  const isSniper=state.view==="sniper";
  for (const [field,rows] of [["agent",d.utilityEvents],["sniperAgent",d.sniperEvents]]) {
    if (!rows.some(e=>e.map===f.map && e.agent===f[field])) f[field]="all";
  }
  const utility=filterUtilityEvents(d,f), sniper=analyzeOperatorProfile(d,f);
  const primary=isSniper?sniper.angles:utility.events;
  const rows=[...primary,...(isSniper?utility.events:sniper.angles)];
  rows.forEach((r,i)=>{ r.index=i; });
  const sample=utility.sampleRounds || sniper.angles.reduce((max,r)=>Math.max(max,r.rounds),0);
  const insights=generateTacticalInsights(d,f),solutions=generateAntiStratBrief(d,f);
  return {d,f,map,teams:teams(),isSniper,utility,sniper,primary,rows,sample,rounds:roundScope(d,f),insights,solutions,indexOf:row=>rows.findIndex(r=>sameEvent(row,r))};
}

function keyFor(el) {
  if (!el) return null;
  const keys = ["view","action","select","filter","value","layer","speed","window","page","type","index","cue","team"];
  const attrs = keys.filter(k=>el.dataset?.[k]!==undefined).map(k=>`[data-${k}="${CSS.escape(el.dataset[k])}"]`);
  return attrs.join("") || null;
}
function render(focus=null) {
  roundLog.close();
  stop();
  replay=false; elapsed=0;
  state.insight=0;
  importing?.terminate();
  importing=null;
  filePair={};
  const restoreKey=keyFor(document.activeElement);
  baseModel=buildModel();
  model=baseModel;
  selected=model.rows.find(r=>sameEvent(r,focus)) || model.primary[0] || null;
  $("#topbar").innerHTML=header(state.view);
  const content = state.view==="brief" ? brief(model,notes()) : state.view==="self" ? selfScout(model)
    : state.view==="veto" ? veto(model,teamById(state.opponent)) : arena(model,state,selected,compact());
  $("#workspace").innerHTML=`<h1 class="sr-only">${views[state.view][0]}</h1>`+toolbar(model,state)+content;
  if (isArena()) { highlight(selected); clock(); }
  if (restoreKey) $(restoreKey)?.focus({preventScroll:true});
}

function highlight(row,preview=false) {
  $$("[data-index]").forEach(el=>{
    el.classList.toggle("chosen",!!selected && Number(el.dataset.index)===selected.index);
    el.classList.toggle("hovered",preview && Number(el.dataset.index)===row?.index);
  });
  const hud=$("#map-hud");
  if (!hud) return;
  if (!row) { hud.textContent=""; return; }
  hud.textContent=`${row.callout}  /  ${row.ability||row.weapon}  ·  ${timeLabel(row.clockSec)}`;
  const detail=document.createElement("span");
  detail.textContent=`${row.basis||"Aggregate"}  ·  X ${Math.round(row.x)}  Y ${Math.round(row.y)}`;
  hud.append(detail);
}
function refreshOverlay() {
  const canvas=$("#overlay");
  if (!canvas) return;
  const restoreKey=keyFor(document.activeElement);
  canvas.innerHTML=overlay(model,state.layers,selected,compact());
  $(".map-legend").innerHTML=legend(model,state.layers);
  $("#inspector").innerHTML=inspector(model,state,selected);
  $$("[data-layer]").forEach(el=>el.setAttribute("aria-pressed",state.layers[el.dataset.layer]));
  $(".markers").innerHTML=timingMarkers(model,state.layers);
  highlight(selected);
  clock();
  if (restoreKey) $(restoreKey)?.focus({preventScroll:true});
}
function choose(row, reveal=false) {
  if (!row) return;
  if (reveal && baseModel!==model) setRound("all");
  selected=row;
  if (row.weapon) state.layers.lines=true;
  else if (!state.layers.heat && !state.layers.pins) state.layers.pins=true;
  if (replay && (row.clockSec==null || row.clockSec>elapsed)) overview();
  refreshOverlay();
  const tr=$(`tr[data-index="${row.index}"]`),box=$(".table-wrap");
  if (tr && box && !reveal) {
    const bounds=box.getBoundingClientRect(),cell=tr.getBoundingClientRect();
    const h=box.querySelector("thead").offsetHeight;
    if (cell.top<bounds.top+h) box.scrollTop+=cell.top-bounds.top-h;
    else if (cell.bottom>bounds.bottom) box.scrollTop+=cell.bottom-bounds.bottom;
  }
  if (reveal) $(".arena")?.scrollIntoView({block:"start"});
  else if (compact() && !document.fullscreenElement) $("#inspector")?.scrollIntoView({block:"nearest"});
}

function clock() {
  const slider=$("#scrub");
  if (!slider) return;
  const t=Math.floor(elapsed);
  slider.value=String(t);
  slider.style.setProperty("--progress",`${elapsed}%`);
  slider.setAttribute("aria-valuetext",replay?timeLabel(t):"Overview · all observations");
  $("#clock").textContent=timeLabel(t);
  const status=$("#replay-status");
  status.textContent=replay ? `${playing?"Playing":"Paused"} · ${({"0-20s":"Opening","20-40s":"Mid-round","40s+":"Execute"})[classifyPhase(t)]}` : "";
  const plot=$(".plot");
  plot.classList.toggle("playing",playing);
  plot.classList.toggle("replay",replay);
  let visible=false;
  for (const el of $$("[data-at]")) {
    const at=Number(el.dataset.at), show=!replay || (at>=0 && at<=elapsed);
    el.classList.toggle("off",!show);
    el.classList.toggle("recent",replay && show && elapsed-at<4);
    visible ||= show;
  }
  for (const el of $$("[data-cue]")) {
    const at=Number(el.dataset.cue);
    el.classList.toggle("due",replay && at>=0 && Math.abs(elapsed-at)<1.5);
    el.classList.toggle("future",replay && at>elapsed);
  }
  const msg=$(".map-empty");
  msg.hidden=visible || (state.layers.counters && selected && !!$(".counter"));
  if (!msg.hidden) msg.textContent=!model.rows.length ? model===baseModel?"No evidence for these filters":"No matching events in this round" :
    !displayedRows(model,state.layers).length ? "Enable a layer or change filters" :
      replay ? "No timed observations yet" : "No matching evidence";
}
function syncPlay() {
  const button=$('[data-action="play"]');
  if (!button) return;
  button.innerHTML=icon(playing?"pause":"play",18);
  button.setAttribute("aria-label",playing?"Pause":"Play");
  button.title=playing?"Pause playback":"Play composite round";
}
function stop() {
  playing=false;
  cancelAnimationFrame(frame);
  syncPlay();
}
function tick(now) {
  if (!playing) return;
  const prior=elapsed;
  elapsed=Math.min(100,elapsed+Math.max(0,now-then)*state.speed/1000);
  then=now;
  if (elapsed===100) stop();
  if (Math.floor(elapsed*10)!==Math.floor(prior*10)) clock();
  if (playing) frame=requestAnimationFrame(tick);
}
function play() {
  if (playing) { stop(); clock(); return; }
  if (elapsed>=100) elapsed=0;
  replay=true; playing=true; then=performance.now();
  syncPlay(); clock();
  frame=requestAnimationFrame(tick);
}
function seek(t,cues=false) {
  if (!Number.isFinite(t) || t<0 || t>100) return;
  stop(); replay=true; elapsed=t;
  if (cues && !state.layers.counters) { state.layers.counters=true; refreshOverlay(); }
  else clock();
}
function overview() {
  stop(); replay=false; elapsed=0;
  clock();
}

function setRound(value) {
  const picker=$("#round-picker");
  overview();
  picker.value=value;
  $(".round-picker span").textContent=value==="all"?"Composite round":picker.selectedOptions[0].text.split(" · ").slice(0,2).join(" · ");
  model=frameAt(baseModel,value==="all"?null:Number(value));
  selected=model.rows.find(r=>r.index===selected?.index) || model.primary[0] || displayedRows(model,state.layers)[0] || null;
  refreshOverlay();
}

function setRoute(view) {
  state.view=view;
  state.layers=layerDefaults(view);
  if (route()!==view) history.pushState(null,"","#"+view);
}
function navigate(view) {
  if (!isView(view)) return;
  if (view==="self" && !model.d.isSelfScout) {
    state.team="cloud9-self";
    state.filters={...defaults,map:model.f.map,side:model.f.side==="unknown"?"defense":model.f.side};
  }
  setRoute(view);
  render(); save();
  window.scrollTo(0,0);
}
function switchTeam(id,auto=false) {
  const d=teamById(id);
  if (!d) return;
  state.team=id;
  const first=d.utilityEvents[0] || d.sniperEvents[0] || d.roundData[0];
  const {map,side}=state.filters;
  state.filters={ ...defaults,map:auto?first.map:map,side:auto?first.side:side };
}
function drill(row,team,filters,counters) {
  if (!row) return;
  state.team=team.id;
  state.filters={ ...defaults, ...filters, map:row.map };
  setRoute(row.weapon?"sniper":"utility");
  state.layers.counters=counters;
  render(row); save();
  window.scrollTo(0,0);
}

function importPack(d) {
  if (d.sourceKind==="synthetic") {
    const builtin=packs.find(p=>p.datasetDigest===d.datasetDigest);
    if (!builtin) throw new Error("Unrecognized synthetic pack. Load the bundled calibration pack.");
    d=builtin;
  } else {
    state.imports=state.imports.filter(item=>item.id!==d.id).concat(d);
    savedImports=null;
  }
  switchTeam(d.id,true);
  render();
  const q=d.diagnostics;
  const skipped = ["malformed","invalid","conflicts","unsupportedMaps"].reduce((sum,key)=>sum+(q[key]||0),0);
  if (save()) notify(`${name(d)} · ${d.roundsAnalyzed} rounds · ${d.sourceLabel}${d.sourceKind==="grid"?` · ${q.joined||0} joined, ${skipped} skipped`:""}`);
}
function forget() {
  if (model.d.sourceKind==="synthetic") return;
  state.imports=state.imports.filter(t=>t.id!==state.team);
  for (const k in state.notes) {
    try { if (JSON.parse(k)[0]===state.team) delete state.notes[k]; } catch { /* Unrelated legacy key. */ }
  }
  savedImports=null;
  switchTeam(packs[0].id,true);
  render(); save();
}
function isSupplementFile(head,filename) {
  for (const line of head.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let row;
    try { row=JSON.parse(line); } catch { continue; }
    if (!row || typeof row !== "object") continue;
    if (row.events || row.seriesState || row.utilityEvents || row.actor) return false;
    if (row.grid_event_id!=null && (row.interpolated || row.position || row.game_id!=null)) return true;
    if (row.type) return false;
  }
  return /supplement/i.test(filename) || /"grid_event_id"\s*:/.test(head) && !/"events"\s*:/.test(head);
}
function showFiles() {
  $("#raw-name").textContent=filePair.raw?.name || "events_<seriesId>_grid.jsonl";
  $("#supp-name").textContent=filePair.supp?.name || "Ability supplement · optional";
  $("#dropzone").classList.toggle("ready",!!filePair.raw);
}
async function loadFiles(files,suppOnly=false) {
  const feedback=$("#feedback");
  if (!feedback || !files.length) return;
  feedback.textContent="";
  if (files.length>2 || files.some(f=>!/\.(jsonl|json)$/i.test(f.name))) {
    feedback.textContent="Choose one JSONL feed and an optional supplement, or a JSON pack. Use the CLI for .zst.";
    return;
  }
  const next={};
  for (const file of files) {
    const head=await file.slice(0,65536).text();
    const isSupplement=suppOnly || isSupplementFile(head,file.name);
    const key=isSupplement?"supp":"raw";
    if (next[key]) { feedback.textContent="Select one event feed and one ability supplement."; return; }
    next[key]=file;
  }
  if (!feedback.isConnected) return;
  if (next.raw && filePair.raw) filePair={};
  Object.assign(filePair,next);
  for (const key of Object.keys(next)) $(`#${key}-paste`).value="";
  showFiles();
}

function parseFiles(form) {
  const raw=filePair.raw || $("#raw-paste").value.trim();
  const supp=filePair.supp || $("#supp-paste").value.trim();
  const target=$("#target-team").value.trim();
  const feedback=$("#feedback"),button=form.querySelector('button[type="submit"]');
  if (!raw) { feedback.textContent="Choose or paste a match feed first."; return; }
  button.disabled=true;
  feedback.textContent="Parsing on this device…";
  function done(error) {
    importing?.terminate(); importing=null;
    button.disabled=false;
    feedback.textContent=error || "";
  }
  try {
    importing=new Worker(new URL("./lib/import-worker.js",import.meta.url),{type:"module"});
    importing.onmessage=({data})=>{
      if (!form.isConnected) return;
      if (data.progress) { feedback.textContent=`Reading ${data.supplement?"supplements":"events"} · ${data.progress.toLocaleString("en-US")} lines`; return; }
      done(data.error);
      if (data.pack) {
        try { importPack(data.pack); } catch(error) { feedback.textContent=error.message; }
      }
    };
    importing.onerror=ev=>{ ev.preventDefault(); done("Could not parse this feed. Check the file format and try again."); };
    importing.postMessage({raw,supp,target});
  } catch(error) { done(error.message); }
}

async function copy() {
  const text=markdown(model,notes());
  try { await navigator.clipboard.writeText(text); notify("Markdown brief copied."); }
  catch {
    const modal=$("#manual-copy");
    const area=modal.querySelector("textarea");
    area.value=text;
    modal.showModal();
    area.focus();
    area.select();
    modal.addEventListener("close",()=>{ area.value=""; },{once:true});
  }
}
function download() {
  const blob=new Blob([canonical(exportDossier(model.d))+"\n"],{type:"application/json"});
  const link=document.createElement("a");
  link.href=URL.createObjectURL(blob);
  link.download=`valosight-${model.d.sourceKind}-${model.d.shortName.replace(/[^a-z0-9-]/gi,"-")}.json`;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1500);
}
async function expand() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $(".map-card").requestFullscreen();
  } catch { notify("Full-screen display is unavailable in this browser."); }
}

function changeFilter(key,value) {
  if (!Object.hasOwn(defaults,key)) return;
  if (options[key] && !options[key].includes(value)) return;
  const f=state.filters;
  if ((key==="category" || key==="style") && f[key]===value) value="all";
  f[key]=value;
  if (key==="style") state.layers.lines=true;
  if (key==="category") { state.layers.heat=true; state.layers.pins=true; }
  render(); save();
}

document.addEventListener("click",ev=>{
  const target=ev.target.closest("button,[data-view],[data-index],[data-cue]");
  if (!target || target.disabled) return;
  const data=target.dataset;
  const {view,action,filter,value,page,type,layer,speed,index,cue,strat,audit}=data;
  if (view) { ev.preventDefault(); navigate(view); return; }
  if (data.jump!=null) {
    roundLog.close();
    setRound(data.jump);
    seek(Math.ceil(Number(data.second)));
    $(".map-card").scrollIntoView({block:"nearest"});
    $("#round-picker")?.focus({preventScroll:true});
    return;
  }
  if (filter) { changeFilter(filter,value); return; }
  if (index!=null) {
    const table=target.tagName==="TR";
    choose((table?baseModel:model).rows.find(r=>r.index===Number(index)),table);
    return;
  }
  if (cue!=null) { seek(Number(cue),true); return; }
  if (strat!=null) { drill(baseModel.rows[Number(strat)],model.d,model.f,true); return; }
  if (data.veto) {
    const team=data.veto==="right"?teamById(state.opponent):model.d;
    const f={map:model.f.map,side:model.f.side};
    drill(generateAntiStratBrief(team,f)[Number(data.plan)]?.row,team,f,true);
    return;
  }
  if (audit) {
    const f={map:audit,side:model.f.side};
    const alert=auditLeaks(model.d,f).find(r=>r.label===data.leak);
    if (data.leak==="Eco trap repeat") f.buy="Eco / Save";
    if (data.leak==="Early Operator") { f.weapon="Operator"; f.roundPhase="0-20s"; }
    drill(alert?.row,model.d,f,false);
    return;
  }
  if (page) {
    if (type==="insight") {
      const count=model.insights.length;
      state.insight=(state.insight+Number(page)+count)%count;
      $("#intelligence").outerHTML=intelligence(model,state);
      $(keyFor(target))?.focus({preventScroll:true});
    } else {
      const list=model.primary.includes(selected)?model.primary:model.rows.filter(r=>!!r.weapon===!!selected?.weapon);
      choose(list[(list.indexOf(selected)+Number(page)+list.length)%list.length]);
    }
    return;
  }
  if (layer && Object.hasOwn(state.layers,layer)) {
    state.layers[layer]=!state.layers[layer];
    refreshOverlay();
    return;
  }
  if (data.window) {
    state.window=data.window;
    const key=keyFor(target), panel=target.closest("#intelligence")?"#intelligence":"#inspector";
    $("#inspector").innerHTML=inspector(model,state,selected);
    $("#intelligence").outerHTML=intelligence(model,state);
    $(panel+" "+key)?.focus({preventScroll:true});
    return;
  }
  if (speed) {
    state.speed=Number(speed);
    $$("[data-speed]").forEach(el=>el.setAttribute("aria-pressed",el.dataset.speed===speed));
    return;
  }
  switch (action) {
    case "round-log": stop(); clock(); showRoundLog(baseModel,selected); break;
    case "close-log": roundLog.close(); break;
    case "reset": state.filters={...defaults}; state.layers=layerDefaults(state.view); render(); save(); break;
    case "import":
      if (state.view!=="brief") navigate("brief");
      $("#dropzone").scrollIntoView({block:"nearest"});
      $("#raw-file").focus({preventScroll:true});
      break;
    case "sample": importPack(SAMPLE_VAL_GRID_PACK); break;
    case "remove": forget(); break;
    case "swap": [state.team,state.opponent]=[state.opponent,state.team]; render(); save(); break;
    case "play": play(); break;
    case "overview": overview(); break;
    case "expand": void expand(); break;
    case "print": window.print(); break;
    case "copy": void copy(); break;
    case "export": download(); break;
  }
});
document.addEventListener("change",ev=>{
  const el=ev.target, key=el.dataset.select;
  if (el.id==="round-picker") { setRound(el.value); return; }
  if (el.type==="file") {
    void loadFiles([...el.files],el.id==="supp-file").catch(()=>notify("Could not read this file."));
    el.value="";
    return;
  }
  if (!key) return;
  if (key==="team" || key==="leftTeam" || key==="opponent") {
    if (key==="opponent") state.opponent=el.value;
    else switchTeam(el.value,teamById(el.value)?.sourceKind!=="synthetic");
    render(); save();
  } else changeFilter(key,el.value);
});
document.addEventListener("input",ev=>{
  const el=ev.target;
  if (el.id==="raw-paste" || el.id==="supp-paste") {
    const key=el.id.split("-")[0];
    if (key==="raw" && filePair.raw) filePair={};
    else delete filePair[key];
    showFiles();
  }
  if (el.id==="notes") {
    state.notes[currentNote()]=el.value;
    $(".print-notes").textContent=el.value||"—";
    save();
  }
  if (el.id==="scrub") seek(Number(el.value));
});
document.addEventListener("submit",ev=>{
  if (ev.target.id==="parse-form") { ev.preventDefault(); parseFiles(ev.target); }
});
for (const event of ["dragover","dragenter","dragleave","drop"]) {
  document.addEventListener(event,ev=>{
    if (!ev.dataTransfer?.types.includes("Files") && event!=="dragleave") return;
    ev.preventDefault();
    if (event==="drop" && state.view!=="brief") navigate("brief");
    $("#dropzone")?.classList.toggle("over",event==="dragenter" || event==="dragover");
    if (event==="drop") void loadFiles([...ev.dataTransfer.files]).catch(()=>notify("Could not read these files."));
  });
}
for (const event of ["pointerover","pointerout","focusin","focusout"]) {
  document.addEventListener(event,ev=>{
    const el=ev.target.closest("[data-index]");
    if (!el || el.contains(ev.relatedTarget)) return;
    const enter=event==="pointerover" || event==="focusin";
    highlight(enter ? model.rows.find(r=>r.index===Number(el.dataset.index)) || baseModel.rows[Number(el.dataset.index)] : selected,enter);
  });
}
document.addEventListener("keydown",ev=>{
  const el=ev.target.closest("[data-index],[data-cue]");
  if (el && el.tagName!=="BUTTON" && ["Enter"," "].includes(ev.key)) {
    ev.preventDefault();
    el.dispatchEvent(new MouseEvent("click",{bubbles:true}));
  }
});
window.addEventListener("popstate",()=>{
  if (route()==="workspace") return;
  state.view=isView(route())?route():"utility";
  state.layers=layerDefaults(state.view);
  render(); save();
});
matchMedia("(max-width: 700px)").addEventListener("change",()=>{ if (isArena()) refreshOverlay(); });
document.addEventListener("visibilitychange",()=>{ if (document.hidden && playing) { stop(); clock(); } });
render();
