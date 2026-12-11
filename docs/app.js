import { MAP_LIST, VAL_MAPS, UTILITY_CATEGORIES, ROUND_PHASES } from "./lib/val-maps.js";
import { BENCHMARK_VAL_DOSSIERS, filterUtilityEvents, analyzeOperatorProfile, generateTacticalInsights, generateAntiStratBrief } from "./lib/val-analytics.js";
import { parseValGridOrMatchJson, SAMPLE_VAL_GRID_PACK } from "./lib/val-grid-parser.js";

const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const num = value => Number(value).toLocaleString("en-US");
const phase = id => id.replace("-", "–");
const sideName = side => ({ all: "Both sides", defense: "Defense", attack: "Attack" })[side];
const sideOptions = [["defense", "Defense"], ["attack", "Attack"], ["all", "Both"]];
const categories = [...UTILITY_CATEGORIES].sort((a,b) => a.priority - b.priority);
const key = "valosight_state_v1";
const defaults = { map: "ascent", side: "defense", category: "all", roundPhase: "all", agent: "all", sniperAgent: "all", weapon: "all" };
const views = {
  utility: ["Utility Heatmap", "layers"],
  sniper: ["Operator & Sniper Profiler", "cross"],
  brief: ["GRID Import & Match Brief", "file"]
};
const glyphs = {
  layers: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  cross: '<circle cx="12" cy="12" r="7"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/><circle cx="12" cy="12" r="1"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
  shield: '<path d="m12 3 8 3v5q0 6-8 10-8-4-8-10V6z"/><path d="m9 12 2 2 4-5"/>',
  db: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 6v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
  intel: '<path d="m13 2-9 12h7l-1 8 10-13h-8z"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 9v11"/>',
  arrow: '<path d="m8 4 8 8-8 8"/>', back: '<path d="m16 4-8 8 8 8"/>',
  reset: '<path d="M4 11a8 8 0 1 1 2 6M4 4v7h7"/>',
  expand: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  check: '<path d="m4 12 5 5L20 6"/>', copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
  print: '<path d="M6 8V3h12v5M6 17H3V9h18v8h-3"/><path d="M6 14h12v7H6z"/>',
  down: '<path d="M12 3v13m-5-5 5 5 5-5M4 18v3h16v-3"/>',
  valorant: '<path fill="currentColor" stroke="none" d="M2 4v10l6 7h8L2 4Zm20 0-9 11h6l3-4z"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M4 21v-2c0-8 16-8 16 0v2"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 1v3m8 8h3"/>'
};
function icon(name, size = 16) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;
}
const logo = `<svg width="35" height="35" viewBox="0 0 40 40" aria-hidden="true"><path fill="#0095ff" d="m1 7 18 25 4-6L11 9zm37 0L22 18l5 5z"/><path fill="#ff4655" d="m22 3 4 6-5 6-4-6z"/></svg>`;
function teamMark(id) {
  const paths = {
    "sentinels-vct": "M2 2h17l-4 4H7v3L2 14zm19 5v15H4l4-4h8v-5l-8 3V9l5-1v3z",
    "g2-vct": "M2 4l8 2 2-5 2 5 8-2-3 7 1 5-8 7-8-7 1-5zm4 5 3 5 3 2 3-2 3-5-6 3z",
    "cloud9-self": "M4 16c-5-5 3-12 8-7-1-8 10-8 10-1 0 3-3 5-6 5 6 5-2 12-7 7l3-2c2 2 5-1 3-3L9 11c-4-4-7 2-3 3 1 1 3 0 4-1l2 2c-3 4-6 4-8 1z"
  };
  const p = paths[id === "cloud9-gc" ? "cloud9-self" : id];
  return p ? `<svg class="team-mark ${id}" aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="${p}"/></svg>` : icon("db", 15);
}
const oneOf = (val, allowed, fallback) => allowed.includes(val) ? val : fallback;
function validatePack(pack) {
  const string = value => typeof value === "string" && !!value.trim();
  const number = value => typeof value === "number" && Number.isFinite(value);
  const integer = value => Number.isSafeInteger(value) && value >= 0;
  if (!pack || ![pack.id, pack.teamName, pack.shortName, pack.league].every(string) ||
      ![pack.matchesAnalyzed, pack.roundsAnalyzed].every(integer) ||
      !Array.isArray(pack.utilityEvents) || !Array.isArray(pack.sniperEvents)) throw Error("Check the dossier metadata and event arrays.");
  if (!pack.utilityEvents.length && !pack.sniperEvents.length) throw Error("No events for this team. Check the target team name and telemetry.");
  function check(e, sniper) {
    const valid = e && Object.hasOwn(VAL_MAPS, e.map) && ["attack","defense"].includes(e.side) &&
      ROUND_PHASES.slice(1).some(p => p.id === e.roundPhase) && [e.callout,e.player,e.agent].every(string) &&
      [e.x,e.y].every(v => number(v) && v >= 0 && v <= 1000) && integer(e.count) && integer(e.rounds) && e.rounds > 0 &&
      (sniper ? ["Operator","Outlaw","Chamber","Tour De Force"].includes(e.weapon) && ["aggressive","passive"].includes(e.angleStyle) &&
        [e.dx,e.dy,e.buyRatePct].every(number) : string(e.ability) && categories.some(c => c.id === e.category));
    if (!valid) throw Error("An event has invalid map, timing, position, player, or frequency data.");
  }
  pack.utilityEvents.forEach(e => check(e,false));
  pack.sniperEvents.forEach(e => check(e,true));
  return pack;
}
function restore() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  const imports = [];
  for (const item of Array.isArray(saved?.imports) ? saved.imports : []) {
    try { validatePack(item); if (!BENCHMARK_VAL_DOSSIERS.some(d => d.id === item.id)) imports.push(item); } catch {}
  }
  const filters = { ...defaults };
  const old = saved?.filters || {};
  for (const [field, choices] of Object.entries({ map: MAP_LIST.map(m=>m.id), side: sideOptions.map(s=>s[0]), roundPhase: ROUND_PHASES.map(p=>p.id), category: ["all", ...categories.map(c=>c.id)], weapon: ["all","Operator","Outlaw"] })) {
    filters[field] = oneOf(old[field], choices, defaults[field]);
  }
  for (const field of ["agent","sniperAgent"]) if (typeof old[field] === "string") filters[field] = old[field];
  return { imports, filters, team: oneOf(saved?.team,[...BENCHMARK_VAL_DOSSIERS,...imports].map(d=>d.id),"sentinels-vct"),
    view: oneOf(saved?.view,Object.keys(views),"utility"), notes: Object.assign(Object.create(null),saved?.notes || {}) };
}
const state = restore();
let selected = -1, insightIndex = 0, angleStyle = "all", model, noticeTimer;
function notify(msg) {
  $("#notice").textContent = msg;
  $("#notice").classList.add("show");
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => $("#notice").classList.remove("show"), 4500);
}
function save() {
  try { localStorage.setItem(key,JSON.stringify(state)); return true; }
  catch { notify("Browser storage is unavailable or full. This session is still active."); return false; }
}
const teams = () => [...BENCHMARK_VAL_DOSSIERS,...state.imports];
const teamName = d => d.id === "cloud9-gc" ? "Cloud9 GC" : d.teamName.replace(" (Self-Scout)","");
function buildModel() {
  const d = teams().find(t => t.id === state.team);
  const f = state.filters, map = VAL_MAPS[f.map];
  const agentsFor = rows => [...new Set(rows.filter(e=>e.map === f.map).map(e=>e.agent))].sort();
  const utilAgents = agentsFor(d.utilityEvents), sniperAgents = agentsFor(d.sniperEvents);
  if (!utilAgents.includes(f.agent)) f.agent = "all";
  if (!sniperAgents.includes(f.sniperAgent)) f.sniperAgent = "all";
  const utilityFilters = state.view === "sniper" ? { map: f.map, side: f.side } : f;
  const sniperFilters = state.view === "utility" ? { map: f.map, side: f.side } : f;
  const utility = filterUtilityEvents(d,utilityFilters);
  const sniperDossier = state.view !== "utility" && f.sniperAgent !== "all" ? {...d, sniperEvents: d.sniperEvents.filter(e=>e.agent === f.sniperAgent)} : d;
  const sniper = analyzeOperatorProfile(sniperDossier,sniperFilters);
  const scoped = { ...d, utilityEvents: utility.events, sniperEvents: sniper.angles };
  const insights = generateTacticalInsights(scoped,{map:f.map,side:f.side});
  const solutions = utility.events.length || sniper.angles.length ? generateAntiStratBrief(scoped,{map:f.map,side:f.side}) : [];
  // Some packs contain only a mid-round hold or a passive opening angle.
  // Keep coach copy tied to the observed phase, style and holder.
  const opening=sniper.angles.find(a=>a.roundPhase==="0-20s") || sniper.angles[0];
  if(opening){
    const timing=insights.find(i=>i.kind==="OPERATOR TIMING");
    if(timing){
      const mid=sniper.angles.find(a=>a.roundPhase==="20-40s" && a!==opening);
      timing.badge=`${opening.weapon} · ${opening.buyRatePct}% buy`;
      timing.statement=`${opening.player} (${opening.agent}) holds a ${opening.angleStyle} ${opening.weapon} angle at ${opening.callout} in ${opening.count}/${opening.rounds} rounds (${opening.pct}%) during ${phase(opening.roundPhase)}.`+
        (mid?` At ${phase(mid.roundPhase)}, ${mid.player} holds ${mid.callout} (${mid.count}/${mid.rounds}, ${mid.pct}%).`:"");
    }
    if(opening.angleStyle!=="aggressive" || opening.roundPhase!=="0-20s"){
      const card=solutions.find(c=>["NEUTRALIZE EARLY OP","OP TIMING VARIATION"].includes(c.tag));
      if(card)Object.assign(card,{tag:"SNIPER TIMING",metric:opening.evidenceText,
        title:`${d.isSelfScout?"Vary":"Deny"} the ${opening.callout} hold`,
        detail:`${opening.player} holds this ${opening.angleStyle} angle with the ${opening.weapon} during ${phase(opening.roundPhase)}. ${d.isSelfScout?"Practice an alternate hold for this timing.":"Reserve a smoke for this timing before crossing the lane."}`});
    }
  }
  return { d, f, map, utility, sniper, insights, solutions, utilAgents, sniperAgents,
    rows: state.view === "sniper" ? sniper.angles.filter(a=>angleStyle === "all" || a.angleStyle === angleStyle) : utility.events };
}
function header() {
  const rounds = teams().reduce((sum,d)=>sum+d.roundsAnalyzed,0);
  return `<div class="brand">${logo}<strong>ValoSight</strong><span class="brand-pill">Cloud9 × VAL / GC</span></div>
    <nav aria-label="Workspaces">${Object.entries(views).map(([id,[name,i]])=>`<button data-view="${id}" aria-current="${state.view===id?"page":"false"}" class="${state.view===id?"on":""}">${icon(i)}<span>${name}</span></button>`).join("")}</nav>
    <div class="head-actions"><span class="dataset" title="${teams().length} datasets · ${num(rounds)} rounds"><i class="status-dot"></i><span>${teams().length} ${state.imports.length?"scouting":"VCT / GC"} packs <b>·</b> ${num(rounds)} rounds</span></span>
    <button class="btn self-button" aria-label="Cloud9 Self-Scout" title="Cloud9 Self-Scout" data-action="self">${icon("shield")}<span>Cloud9 Self-Scout</span></button>
    <button class="btn primary" data-action="sample">${icon("upload")}<span>Load GRID Sample</span></button></div>`;
}
function titleBlock() {
  const { d,map,f } = model;
  return `<section class="title-block"><div><div class="eyebrow"><span class="val-icon">${icon("valorant",15)}</span> VALORANT <i></i> TACTICAL SCOUTING</div>
  <h1>${views[state.view][0]}</h1><p class="context"><strong>${esc(teamName(d))}</strong><span>/</span>${map.name}<span>/</span>${sideName(f.side)} ${d.isSelfScout?'<em class="self-tag">SELF-SCOUT</em>':""}</p></div>
  <div class="dossier-count"><div><b>${num(d.matchesAnalyzed)}</b><span>Matches</span></div><div><b>${num(d.roundsAnalyzed)}</b><span>Rounds studied</span></div></div></section>`;
}
function group(name,keyName,options,value) {
  return `<div class="filter-group"><span class="micro">${name}</span><div class="pills" role="group" aria-label="${name}">${options.map(([id,label,color])=>`<button class="chip" data-filter="${keyName}" data-value="${esc(id)}" aria-pressed="${id===value}">${color?dot(color):""}${esc(label)}</button>`).join("")}</div></div>`;
}
function dot(color) { return `<i class="dot" style="--dot:${color}"></i>`; }
function filters() {
  const {d,f,utilAgents,sniperAgents} = model;
  const s = state.view === "sniper";
  const agentKey = s ? "sniperAgent" : "agent";
  return `<section class="filters" aria-label="Team and tactical filters"><div class="team-line"><span class="micro">TEAM DOSSIER</span><div class="team-list">${teams().map(t=>`<button class="team" data-team="${esc(t.id)}" aria-pressed="${t.id===d.id}" aria-label="${esc(t.teamName)} (${esc(t.shortName)})">${teamMark(t.id)}${esc(teamName(t))}<small>${esc(t.isSelfScout?"Self-Scout":t.shortName)}</small></button>`).join("")}</div><button data-action="reset" class="reset">${icon("reset",13)}Reset filters</button></div>
  <div class="filter-body">${group("MAP","map",MAP_LIST.map(m=>[m.id,m.name]),f.map)}${group("SIDE","side",sideOptions,f.side)}
  ${s?group("WEAPON","weapon",[["all","All Snipers"],["Operator","Operator"],["Outlaw","Outlaw"]],f.weapon):group("ROUND PHASE","roundPhase",ROUND_PHASES.map(p=>[p.id,p.label.replace(" / Post","")]),f.roundPhase)}
  ${!s?group("CATEGORY","category",[["all","All"],...categories.map(c=>[c.id,c.label,c.color])],f.category):""}
  <label class="agent">${icon("user",14)}<select data-select="${agentKey}" aria-label="Agent"><option value="all">All Agents</option>${(s?sniperAgents:utilAgents).map(a=>`<option ${f[agentKey]===a?"selected":""} value="${esc(a)}">${esc(a)}</option>`).join("")}</select></label></div></section>`;
}
function blueprint() {
  const { map } = model;
  // Draw the plan on one continuous wall plate. The inner edge remains
  // the supplied zone boundary, including where adjacent rooms meet.
  const walls=map.zones.map(z=>`<polygon points="${z.points}"/>`).join("");
  const plate=`<g stroke-linejoin="bevel" fill="#172331" stroke="#334253" stroke-width="25">${walls}</g>
    <g stroke-linejoin="bevel" fill="#172331" stroke="url(#hatch)" stroke-width="20">${walls}</g>`;
  return plate+map.zones.map(z=>{
    const pts=z.points.split(" ").map(p=>p.split(",").map(Number));
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
    const site=z.type==="site", spawn=z.type.startsWith("spawn"), tone=site?"#17253a":spawn?(z.type==="spawn-def"?"#142a36":"#292333"):"#131d2d";
    const cut=Math.min(22,w/5,h/5);
    const outline=`M${x+cut} ${y}h${w-cut}v${h-cut}l${-cut} ${cut}h${-w+cut}v${-h+cut}z`;
    const stairX=x+w-21,stairY=y+h/2-18;
    const stairs=Array.from({length:6},(_,n)=>`M${stairX} ${stairY+n*6}h16`).join("");
    const lx=x+w/2,ly=site?y+39:y+h*(spawn ? .55 : .72);
    return `<g><polygon points="${z.points}" fill="${tone}" stroke="#334c6b" stroke-width="2"/>
      <path d="${outline}" fill="none" stroke="${site?"#6986a0":"#40546b"}" stroke-width="3"/>
      <path d="M${x+cut+4} ${y+8}h${w*.32}m${w*.08} 0h${w*.1}M${x+7} ${y+h-7}h${w*.38}M${x+w-7} ${y+8}v${h*.18}" fill="none" stroke="#70849b" opacity=".6" stroke-width="2"/>
      <path d="${stairs}" stroke="#53647b" stroke-width="2"/>
      ${site?`<path d="M${x+10} ${y+h-48}h36v38h-36z M${x+48} ${y+h-30}h21v20h-21z" stroke="#648094" fill="url(#hatch)" stroke-width="2"/>
        <path d="M${x+13} ${y+10}h24v16h-8v16h-16z M${x+w-65} ${y+h-15}h40v-22" fill="none" stroke="#637a90" stroke-width="3"/>
        <path d="M${x+17} ${y+55}v${h*.3}h${w*.29}" fill="none" stroke="#7189a3" stroke-width="2" stroke-dasharray="5 6"/>`:""}
      <text class="zone-label ${site?"site-name":""}" transform="rotate(12 ${lx} ${ly})" x="${lx}" y="${ly}">${esc(z.label)}</text></g>`;
  }).join("");
}
const angleColor=e=>e.angleStyle==="aggressive"?"#FF4655":"#0095FF";
function overlay() {
  const {rows}=model, sniper=state.view==="sniper";
  const projected=[], leaders=[];
  const toScreen=(x,y)=>{
    const a=-Math.PI/15;
    return {x:500+(x-500)*Math.cos(a)-(y-500)*Math.sin(a),y:500+(x-500)*Math.sin(a)+(y-500)*Math.cos(a)};
  };
  const background=rows.map(e=>{
    if (!sniper) return `<circle cx="${e.x}" cy="${e.y}" r="${44+70*e.intensity}" fill="url(#heat-${e.category})" opacity="${.5+.5*e.intensity}"/>`;
    const x=e.x+e.dx,y=e.y+e.dy,c=angleColor(e);
    return `<path d="M${e.x} ${e.y}L${x-e.dy*.17} ${y+e.dx*.17}L${x+e.dy*.17} ${y-e.dx*.17}Z" fill="${c}" opacity=".24"/><line x1="${e.x}" y1="${e.y}" x2="${x}" y2="${y}" stroke="${c}" stroke-width="5" marker-end="url(#arrow-${e.angleStyle})"/>`;
  }).join("");
  const pins=rows.map((e,i)=>{
    const c=sniper?angleColor(e):e.color;
    const point=toScreen(e.x,e.y), width=sniper?216:85,height=sniper?74:43;
    let px=point.x,py=point.y-27;
    for(let n=0;n<projected.length+1 && projected.some(p=>Math.abs(p.x-px)<width+6&&Math.abs(p.y-py)<height+5);n++) {
      py+=height+6;
      if(py>950){py=50;px=Math.min(925,px+width+8);}
    }
    px=Math.min(1000-width/2-3,Math.max(width/2+3,px));
    projected.push({x:px,y:py});
    const label=sniper?`${e.pct}% (${e.count}/${e.rounds})`:`${e.pct}%`;
    leaders.push(`<line x1="${point.x}" y1="${point.y}" x2="${px}" y2="${py}" stroke="${c}" stroke-width="2"/>
      <circle cx="${point.x}" cy="${point.y}" r="11" fill="${c}" fill-opacity=".2" stroke="${c}" stroke-width="2"/><circle cx="${point.x}" cy="${point.y}" r="4" fill="${c}"/>`);
    return `<g class="pin" data-index="${i}" tabindex="0" role="button" aria-label="${esc(`${e.callout}, ${e.ability||e.weapon}, ${e.evidenceText}`)}" style="--pin:${c}">
      <g transform="translate(${px} ${py})"><rect class="pin-box" x="${-width/2}" y="${-height/2}" width="${width}" height="${height}" rx="7" fill="#121c2b" stroke="${c}" stroke-width="2.5"/>
      ${sniper?`<text y="-10" font-size="19" fill="${c}">${e.angleStyle==="aggressive"?"AGGRO":"PASSIVE"} ${phase(e.roundPhase)}</text>`:""}
      <text y="${sniper?20:10}" font-size="${sniper?26:29}" fill="#fff">${label}</text></g></g>`;
  }).join("");
  return {background,pins:leaders.join("")+pins};
}
function arenaMap() {
  const {map,utility,sniper,rows,f}=model,isSniper=state.view==="sniper";
  const {background,pins}=overlay();
  return `<section class="map-card" aria-label="Interactive tactical minimap"><header class="map-head"><div class="map-heading"><span class="map-icon">${icon("map",20)}</span><div><span class="micro">TACTICAL MINIMAP</span><h2>${map.name}</h2></div></div>
    <div class="map-tools"><span class="live">${dot("#51d4a3")}${isSniper?"SIGHTLINES":"HEATMAP"}</span><button class="dark-icon" data-action="expand" aria-label="Expand or restore map">${icon("expand")}</button></div></header>
    <div class="plot"><div class="plot-coords">X / Y <span>0 — 1000</span></div><div class="north">N<svg aria-hidden="true" viewBox="0 0 20 24"><path fill="#a9bace" d="m10 2 7 18-7-4z"/><path fill="#45566e" d="M10 2 3 20l7-4z"/></svg></div>
    <svg class="floorplan" viewBox="0 0 1000 1000" aria-label="${map.name} ${isSniper?"sniper sightlines":"utility placement heatmap"}"><defs>
    <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#24354a"/><path d="M0 0v8" stroke="#5d7087" stroke-width="3"/></pattern>
    ${categories.map(c=>`<radialGradient id="heat-${c.id}"><stop stop-color="${c.color}" stop-opacity=".95"/><stop offset=".31" stop-color="${c.color}" stop-opacity=".62"/><stop offset=".69" stop-color="${c.color}" stop-opacity=".21"/><stop offset="1" stop-color="${c.color}" stop-opacity="0"/></radialGradient>`).join("")}
    ${["aggressive","passive"].map(v=>`<marker id="arrow-${v}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="m0 0 10 5-10 5z" fill="${angleColor({angleStyle:v})}"/></marker>`).join("")}</defs>
    <g transform="rotate(-12 500 500)">${blueprint()}${background}</g>${pins}</svg>
    ${!rows.length?'<div class="map-empty">No observations for these filters</div>':""}</div>
    <div class="hud" id="map-hud"></div>
    <footer class="map-foot"><div class="legend">${isSniper?["aggressive","passive"].map(a=>`<button data-style="${a}" aria-pressed="${angleStyle===a}">${dot(angleColor({angleStyle:a}))}${a==="aggressive"?"Aggressive forward · 0–20s":"Passive pixel · 20–40s"}</button>`).join(""):categories.map(c=>`<span>${dot(c.color)}${c.label}</span>`).join("")}</div>
    <span class="map-total">${isSniper?`${num(sniper.totalObservations)} observations`:`${num(utility.totalPlacements)} placements · ${num(utility.sampleRounds)} sample rounds`} · ${sideName(f.side)}</span></footer></section>`;
}
function highlight(index) {
  const e=model.rows[index];
  document.querySelectorAll("[data-index]").forEach(el=>el.classList.toggle("chosen",e && Number(el.dataset.index)===index));
  const hud=$("#map-hud");
  if (!hud) return;
  hud.innerHTML=e?`<span class="hud-target" style="--pin:${e.color||angleColor(e)}">${icon("cross",18)}</span><div><div class="micro">SELECTED ${state.view==="sniper"?"SIGHTLINE":"HOTSPOT"}</div><strong>${esc(e.callout)}</strong><span> ${esc(e.agent)} · ${esc(e.ability||e.weapon)}</span></div><div class="hud-metric"><b>${esc(e.evidenceText)}</b><small>${phase(e.roundPhase)} · (${e.x}, ${e.y})</small></div>`:
    `<span class="micro">NO SELECTION</span><span>Adjust filters to inspect a hotspot.</span>`;
}
function revealEvidence(index) {
  const row=$(`tr[data-index="${index}"]`),box=$(".table-scroll");
  if(!row || !box)return;
  const bounds=box.getBoundingClientRect(),cell=row.getBoundingClientRect();
  const headerHeight=box.querySelector("thead").offsetHeight;
  if(cell.top<bounds.top+headerHeight)box.scrollTop+=cell.top-bounds.top-headerHeight;
  else if(cell.bottom>bounds.bottom)box.scrollTop+=cell.bottom-bounds.bottom;
}
function intelCard() {
  const insights=model.insights,insight=insights[insightIndex%Math.max(1,insights.length)];
  const match=insight?.badge.match(/(\d+(?:\.\d+)?)%/);
  return `<section class="intel-card"><div class="radar-art" aria-hidden="true"><i></i><b></b></div><div class="intel-top"><span>${icon("intel",16)} COACH INTELLIGENCE</span><div class="pager"><button data-page="-1" aria-label="Previous insight" ${insights.length<2?"disabled":""}>${icon("back",12)}</button><small>${insight?insightIndex+1:0} / ${insights.length}</small><button data-page="1" aria-label="Next insight" ${insights.length<2?"disabled":""}>${icon("arrow",12)}</button></div></div>
    ${insight?`<div class="intel-stat"><b>${match?match[1]+"%":esc(insight.badge.split(" ")[0])}</b><div><strong>${esc(insight.kind.toLowerCase())}</strong><small>${esc(insight.badge)}</small></div></div><p>${esc(insight.statement)}</p>`:"<p>No evidence for the current selection.</p>"}</section>`;
}
function evidence(sniper=false) {
  const {rows}=model;
  return `<section class="card evidence"><header class="card-head"><span class="sq-icon">${icon(sniper?"cross":"table")}</span><h2>${sniper?"Tracked sightlines":"Placement evidence"}</h2><span class="count">${rows.length} ${sniper?"angles":"clusters"}</span></header>
    <div class="table-scroll" tabindex="0" aria-label="Ranked evidence"><table><thead><tr><th>${sniper?"Weapon / Holder":"Ability / Agent"}</th><th>Callout / Phase</th><th>Frequency</th></tr></thead><tbody>
    ${rows.map((e,i)=>`<tr data-index="${i}" tabindex="0" aria-label="Select ${esc(e.callout)} ${esc(e.ability||e.weapon)}"><td><div class="cell-lead">${dot(e.color||angleColor(e))}<b>${esc(e.ability||e.weapon)}</b></div><small>${esc(e.agent)} · ${esc(e.player)}</small>${sniper?`<em class="angle-tag">${esc(e.angleStyle)}</em>`:""}</td>
      <td>${esc(e.callout)}<small>${phase(e.roundPhase)}${model.f.side==="all"?" · "+sideName(e.side):""}</small></td>
      <td><div class="frequency"><small>${e.count}/${e.rounds}</small><b>${e.pct}%</b></div><div class="bar"><i style="width:${Math.min(e.pct,100)}%;background:${e.color||angleColor(e)}"></i></div></td></tr>`).join("")}
    </tbody></table>${rows.length?"":'<p class="empty">No matching observations.</p>'}</div></section>`;
}
function solutions() {
  return `<section class="solutions"><div class="section-heading">${icon("shield",19)}<h2>${model.d.isSelfScout?"Self-Scout Leak Alerts":"Cloud9 Anti-Strat Solutions"}</h2></div><div class="solutions-grid">${model.solutions.map(c=>`<article class="solution"><div class="solution-top"><span class="micro">${esc(c.tag)}</span><b>${esc(c.metric)}</b></div><h3>${esc(c.title)}</h3><p>${esc(c.detail)}</p></article>`).join("")||'<p class="empty">No matching evidence for a counter solution.</p>'}</div></section>`;
}
function kpis() {
  const s=model.sniper, holder=s.primaryHolder;
  const opBuy=analyzeOperatorProfile({...model.d,sniperEvents:s.angles},{...model.f,weapon:"Operator"});
  const tiles=[
    ["Operator buy rate",opBuy.primaryHolder?opBuy.avgBuyRatePct+"%":"—","Primary Operator holder"],
    ["Aggressive forward angles",s.angles.some(e=>e.roundPhase==="0-20s")?s.earlyAggressivePct+"%":"—","0–20s · Early round"],
    ["Passive pixel angles",s.angles.some(e=>e.roundPhase==="20-40s")?s.midPassivePct+"%":"—","20–40s · Mid-round"],
    ["Primary sniper",holder?.player||"—",holder?(s.hasPossessionShift?"Possession shift detected":"Stable possession"):"No observations"]
  ];
  return `<div class="kpis">${tiles.map(([label,n,sub])=>`<div class="card kpi"><span class="micro">${label}</span><b>${esc(n)}</b><small>${sub}</small></div>`).join("")}</div>`;
}
function profileBars() {
  const s=model.sniper;
  function bar(label,value,color) { return `<div class="profile-bar"><span>${esc(label)}</span><b>${value}%</b><div class="bar"><i style="width:${value}%;background:${color}"></i></div></div>`; }
  return `<section class="card profile"><header class="card-head"><span class="sq-icon">${icon("cross")}</span><h2>Sniper timing split</h2></header>
    ${["0-20s","20-40s"].map((p,i)=>s.angles.some(e=>e.roundPhase===p)?bar(i?"20–40s · Passive pixel":"0–20s · Aggressive forward",i?s.midPassivePct:s.earlyAggressivePct,i?"#0095ff":"#ff4655"):`<p class="empty">${phase(p)} · No observations</p>`).join("")}</section>
    <section class="card profile"><header class="card-head"><span class="sq-icon">${icon("user")}</span><h2>Sniper possession</h2>${s.hasPossessionShift?'<span class="self-tag">POSSESSION SHIFT DETECTED</span>':""}</header>${s.holders.map((h,i)=>bar(`${h.player} · ${h.agent} · ${h.weapon}`,h.sharePct,i?"#71849a":"#0095ff")).join("")||'<p class="empty">No tracked holders.</p>'}</section>`;
}
const noteKey = () => JSON.stringify([state.team,state.filters.map,state.filters.side]);
function briefSections() {
  const { utility,sniper,insights,solutions,d }=model;
  const hotspots=["placeable","recon"].map(cat=>utility.events.find(e=>e.category===cat)).filter(Boolean);
  const angles=sniper.angles.slice(0,3);
  return [
    ["Key evidence",insights.map(i=>i.statement)],
    ["Placeable & recon hotspots",hotspots.map(e=>`${e.callout} · ${e.ability} (${e.agent}) · ${phase(e.roundPhase)} · ${e.evidenceText}`)],
    ["Operator sightlines & possession",[...angles.map(e=>`${e.callout} · ${e.player} (${e.agent}, ${e.weapon}) · ${phase(e.roundPhase)} ${e.angleStyle} · ${e.evidenceText}`),...sniper.holders.map(h=>`${h.player} · ${h.agent} · ${h.weapon} · ${h.sharePct}% possession`),...(sniper.hasPossessionShift?["Possession shift detected."]:[])]],
    [d.isSelfScout?"Self-Scout Leak Alerts":"Cloud9 Anti-Strat Solutions",solutions.map(c=>`${c.title} — ${c.metric}. ${c.detail}`)]
  ];
}
function briefTitle() {
  const {d,map,f}=model;
  return `${teamName(d)} · ${map.name} · ${sideName(f.side)} · ${d.matchesAnalyzed} matches / ${d.roundsAnalyzed} rounds`;
}
function briefScope() {
  const f=state.filters;
  return [f.category!=="all" && categories.find(c=>c.id===f.category)?.label,f.roundPhase!=="all" && phase(f.roundPhase),f.agent!=="all" && `Utility agent ${f.agent}`,f.sniperAgent!=="all" && `Sniper agent ${f.sniperAgent}`,f.weapon!=="all" && f.weapon].filter(Boolean).join(" · ");
}
function importer() {
  return `<section class="card import-card"><header class="card-head"><span class="sq-icon">${icon("db")}</span><h2>GRID telemetry import</h2></header><div class="import-body"><p>Load <code>events_&lt;seriesId&gt;_grid.jsonl</code> and optionally pair it with <code>val-ability-supplements/&lt;seriesId&gt;.jsonl</code>. The parser joins ability positions and timing by <code>grid_event_id</code>.</p>
    <p>Raw GRID files stay in your browser. Only the scouting dossier is saved and exported.</p>
    <button class="btn primary" data-action="sample">${icon("upload")}Load Sample GRID Match Pack (100 Thieves · Ascent)</button>
    <form id="parse-form"><label>Upload GRID .json / .jsonl<input id="raw-file" type="file" accept=".json,.jsonl,application/json"></label><label>Upload supplement .jsonl <small>Optional</small><input id="supp-file" type="file" accept=".jsonl,.json"></label>
    <details><summary>Paste JSON / JSONL</summary><label>GRID telemetry<textarea id="raw-paste" rows="4" spellcheck="false" placeholder="Paste match JSON or event JSONL"></textarea></label><label>Ability supplement <small>Optional</small><textarea id="supp-paste" rows="2" spellcheck="false"></textarea></label></details>
    <label>Target team name <small>Optional</small><input type="text" id="target-team" placeholder="Automatic team detection"></label><button type="submit" class="btn ink">${icon("layers")}Parse Telemetry</button><p id="feedback" role="status"></p></form></div></section>`;
}
function brief() {
  const notes=state.notes[noteKey()]||"",scope=briefScope();
  return `<div class="brief-grid">${importer()}<div class="brief-col"><div class="brief-actions"><button class="btn" data-action="copy">${icon("copy")}Copy Markdown Brief</button><button class="btn" data-action="export">${icon("down")}Export Dossier JSON</button><button class="btn ink" data-action="print">${icon("print")}Print / Export PDF</button></div>
    <article id="sheet" class="card"><div class="sheet-mast">${logo}<strong>ValoSight</strong><span class="micro">VAL / GC</span></div><h2>Matchday Tactical Brief</h2><p class="sheet-context">${esc(briefTitle())}</p>${scope?`<p>${esc(scope)}</p>`:""}
    ${briefSections().map(([title,lines])=>`<section><h3>${esc(title)}</h3>${lines.length?`<ul>${lines.map(l=>`<li>${esc(l)}</li>`).join("")}</ul>`:'<p>No matching observations.</p>'}</section>`).join("")}
    <section><label for="notes"><h3>Coach VOD & Match Prep Notes</h3></label><textarea id="notes" rows="4" placeholder="Add VOD timestamps, round calls, or prep notes…">${esc(notes)}</textarea><p class="print-notes">${esc(notes)||"—"}</p></section></article></div></div>`;
}
function render(resetSelection=true) {
  if (resetSelection) { selected=-1; insightIndex=0; }
  model=buildModel();
  if (selected<0 || selected>=model.rows.length) {
    const first=model.rows.findIndex(e=>e.category==="placeable");
    selected=model.rows.length?Math.max(0,first):-1;
  }
  const focused=document.activeElement;
  const focusKey=focused && Object.keys(focused.dataset).find(k=>["view","team","filter","select","style","action"].includes(k));
  const focusSelector=focusKey?`[data-${focusKey}="${CSS.escape(focused.dataset[focusKey])}"]`+
    (focusKey==="filter"?`[data-value="${CSS.escape(focused.dataset.value)}"]`:""):null;
  $("#topbar").innerHTML=header();
  $("#workspace").innerHTML=titleBlock()+filters()+(state.view==="brief"?brief():
    `${state.view==="sniper"?kpis():""}<div class="arena ${state.view}">${arenaMap()}<aside>${state.view==="sniper"?profileBars():intelCard()}${evidence(state.view==="sniper")}</aside></div>${solutions()}`);
  highlight(selected);
  if(focusSelector)$(focusSelector)?.focus({preventScroll:true});
}
function switchTeam(id) {
  state.team=id;
  state.filters.agent="all"; state.filters.sniperAgent="all"; angleStyle="all";
}
function importPack(pack) {
  validatePack(pack);
  // Compact JSON packs may carry extra source fields. Keep only the data
  // needed for the derived dossier, including in subsequent JSON exports.
  const common=["map","side","roundPhase","agent","player","callout","x","y","count","rounds"];
  const selectFields=(row,names)=>Object.fromEntries(names.map(name=>[name,row[name]]));
  pack={...pack,utilityEvents:pack.utilityEvents.map(e=>selectFields(e,[...common,"ability","category"])),
    sniperEvents:pack.sniperEvents.map(e=>selectFields(e,[...common,"weapon","angleStyle","dx","dy","buyRatePct"]))};
  if(BENCHMARK_VAL_DOSSIERS.some(d=>d.id===pack.id)) pack={...pack,id:"import-"+pack.id};
  state.imports=state.imports.filter(d=>d.id!==pack.id).concat(pack);
  switchTeam(pack.id);
  const first=pack.utilityEvents[0]||pack.sniperEvents[0];
  state.filters={...defaults,map:first.map,side:first.side};
  if(state.view!=="brief") state.view=pack.utilityEvents.length?"utility":"sniper";
  render();
  if(save()) notify(`${pack.teamName} loaded · ${num(pack.roundsAnalyzed)} rounds`);
}
function resetView() { angleStyle="all"; render(); save(); }
document.addEventListener("click", async ev=>{
  const target=ev.target.closest("button,[data-index]");
  if(!target) return;
  if(target.hasAttribute("data-index")) {
    selected=Number(target.dataset.index); highlight(selected);
    if(target.classList.contains("pin"))revealEvidence(selected);
    return;
  }
  const {view,filter,value,team,action,page,style}=target.dataset;
  if(view){state.view=view;resetView();window.scrollTo(0,0);return;}
  if(team){switchTeam(team);resetView();return;}
  if(filter){state.filters[filter]=value;resetView();return;}
  if(page){insightIndex=(insightIndex+Number(page)+model.insights.length)%model.insights.length;$(".intel-card").outerHTML=intelCard();$(`[data-page="${page}"]`).focus({preventScroll:true});return;}
  if(style){angleStyle=angleStyle===style?"all":style;render();return;}
  if(action==="reset"){state.filters={...defaults};resetView();}
  if(action==="self"){switchTeam(state.team==="cloud9-self"?"cloud9-gc":"cloud9-self");state.view="utility";state.filters={...defaults};resetView();}
  if(action==="sample") importPack(parseValGridOrMatchJson(SAMPLE_VAL_GRID_PACK));
  if(action==="print") window.print();
  if(action==="expand"){
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await $(".map-card").requestFullscreen();
    } catch { notify("Full-screen display is unavailable in this browser."); }
  }
  if(action==="copy"){
    const text=["# ValoSight / Matchday Tactical Brief",briefTitle(),briefScope(),...briefSections().flatMap(([t,items])=>[`## ${t}`,items.map(l=>`- ${l}`).join("\n")||"No matching observations."]),"## Coach VOD & Match Prep Notes",state.notes[noteKey()]||"—"].filter(Boolean).join("\n\n");
    try { await navigator.clipboard.writeText(text);notify("Markdown brief copied."); }
    catch {
      const area=document.createElement("textarea");area.value=text;document.body.append(area);area.select();
      const copied=document.execCommand("copy");area.remove();notify(copied?"Markdown brief copied.":"Clipboard unavailable. Use Print / Export PDF to save the brief.");
    }
  }
  if(action==="export"){
    const blob=new Blob([JSON.stringify(model.d,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),link=document.createElement("a");
    link.href=url;link.download=`valosight-${model.d.shortName.replace(/[^a-z0-9-]/gi,"-")}.json`;
    link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
});
document.addEventListener("change",ev=>{
  if(ev.target.dataset.select){state.filters[ev.target.dataset.select]=ev.target.value;resetView();}
});
document.addEventListener("input",ev=>{
  if(ev.target.id==="notes"){state.notes[noteKey()]=ev.target.value;$(".print-notes").textContent=ev.target.value||"—";save();}
});
document.addEventListener("submit",async ev=>{
  if(ev.target.id!=="parse-form") return;
  ev.preventDefault();
  const form=ev.target,submit=form.querySelector("[type=submit]"),feedback=$("#feedback");
  const rawFile=$("#raw-file").files[0],suppFile=$("#supp-file").files[0];
  const rawText=$("#raw-paste").value,suppText=$("#supp-paste").value,target=$("#target-team").value.trim();
  submit.disabled=true;
  try {
    const [raw,supp]=await Promise.all([rawFile?rawFile.text():rawText,suppFile?suppFile.text():suppText]);
    if(raw.trim()){
      try{JSON.parse(raw);}catch{
        for(const [index,line] of raw.split(/\r?\n/).entries()){
          if(!line.trim())continue;
          try{JSON.parse(line);}catch{throw Error(`Invalid GRID JSON on line ${index+1}.`);}
        }
      }
    }
    if(supp.trim()) for(const [i,line] of supp.split(/\r?\n/).entries()){
      if(!line.trim())continue;
      let event;try{event=JSON.parse(line);}catch{}
      if(!event?.grid_event_id) throw Error(`Supplement line ${i+1} needs valid JSON and a grid_event_id.`);
    }
    const pack=parseValGridOrMatchJson(raw,supp,target);
    if(form.isConnected) importPack(pack);
  } catch(err){feedback.textContent=err.message||"Unable to read the telemetry.";}
  finally{submit.disabled=false;}
});
for(const [enter,leave] of [["pointerover","pointerout"],["focusin","focusout"]]){
  document.addEventListener(enter,ev=>{
    const el=ev.target.closest("[data-index]");
    if(!el)return;
    const index=Number(el.dataset.index);
    highlight(index);
    if(el.classList.contains("pin"))revealEvidence(index);
  });
  document.addEventListener(leave,ev=>{const el=ev.target.closest("[data-index]");if(el&&!el.contains(ev.relatedTarget))highlight(selected);});
}
document.addEventListener("keydown",ev=>{
  const el=ev.target.closest("[data-index]");
  if(el&&["Enter"," "].includes(ev.key)){ev.preventDefault();el.dispatchEvent(new MouseEvent("click",{bubbles:true}));}
});
render();
