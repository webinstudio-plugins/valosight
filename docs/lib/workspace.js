import { MAP_LIST, ROUND_PHASES } from "./val-maps.js";
import { auditLeaks, detectAdaptations, mapMetrics, coachPlan, percent, delta, phaseName, generateAntiStratBrief } from "./val-analytics.js";
import { BUY_STATES } from "./statistics.js";
import { planSymbol } from "./blueprints.js";
import { icon, logo } from "./icons.js";
import { button, esc, name, teamPicker, abilityIcon, segmented, select, pager, dot, ciText, pText, trendClass, empty } from "./ui.js";
import { mapPanel } from "./tactical-map.js";

export const views = {
  utility:["Utility Heatmap","layers"],
  sniper:["Operator Profiler","cross"],
  self:["Self-Scout","shield"],
  veto:["Map Veto","compare"],
  brief:["Match Brief","file"],
};
export function header(view) {
  const nav = id => button({"data-view":id,"aria-current":id===view?"page":"false"},`${icon(views[id][1],17)}<span>${views[id][0]}</span>`);
  return `<div class="header-inner">
    <a class="brand" href="#utility" data-view="utility" aria-label="ValoSight home">${logo}<strong>Valo<span>Sight</span></strong><small>2.0</small></a>
    <nav aria-label="Scouting tools">${["utility","sniper","self","veto"].map(nav).join("")}</nav>
    <div class="head-actions">${nav("brief")}<button data-action="import" class="btn primary">${icon("upload",16)}<span>Import GRID</span></button></div>
  </div>`;
}

function mapButton(m,current,className="",symbol=true) {
  return button({class:className,"data-filter":"map","data-value":m.id,"aria-pressed":m.id===current},(symbol?planSymbol(m.id):"")+m.name);
}

export function toolbar(model,state) {
  const {d,f,teams} = model;
  const available = state.view==="self" ? teams.filter(t=>t.isSelfScout) : teams;
  const sideOptions = [["defense","Defense","shield"],["attack","Attack","attack"],["all","Both"]];
  if (d.roundData.some(r=>r.side==="unknown") || d.utilityEvents.some(e=>e.side==="unknown") || d.sniperEvents.some(e=>e.side==="unknown")) sideOptions.push(["unknown","Unknown"]);
  return `<section class="toolbar" aria-label="Team, map and side">
    ${teamPicker(d,available)}
    <div class="maps" role="group" aria-label="Map">${MAP_LIST.map(m=>mapButton(m,f.map)).join("")}</div>
    ${segmented("side",f.side,sideOptions,"Side")}
  </section>`;
}

export function filterControls(model, all=false) {
  const {d,f,isSniper} = model;
  const agents = (list,key,title) => {
    const values = [...new Set(list.filter(e=>e.map===f.map).map(e=>e.agent))].sort();
    return select(key,f[key],title,[["all",all ? title : "All agents"], ...values.map(a=>[a,a])],"user");
  };
  const slots = [];
  if (!isSniper || all) slots.push(agents(d.utilityEvents,"agent","Utility agent"));
  if (isSniper || all) {
    slots.push(agents(d.sniperEvents,"sniperAgent","Sniper agent"));
    const weapons = [...new Set(["Operator","Outlaw",...d.sniperEvents.map(e=>e.weapon)])];
    slots.push(select("weapon",f.weapon,"Weapon",[["all","All snipers"],...weapons.map(w=>[w,w])]));
  }
  slots.push(select("roundPhase",f.roundPhase,"Round phase",ROUND_PHASES.filter(p=>p.id!=="unknown" || [...d.utilityEvents,...d.sniperEvents].some(e=>e.roundPhase==="unknown"))
    .map(p=>[p.id,p.id==="all" ? "All phases" : p.label.replace(" / Post","")]),"time"));
  slots.push(select("buy",f.buy,"Buy state",[["all","All buys"],...BUY_STATES.filter(b=>b!=="Unknown" || d.roundData.some(r=>r.buy===b)).map(b=>[b,b])],"coins"));
  return slots.join("");
}

function intensity(n,color="#0095ff") {
  const style=`width:${Math.max(0,Math.min(100,n||0))}%;background:${color}`;
  return `<span class="meter"><i style="${style}"></i></span>`;
}
const confidence = row => `<span class="tier ${row.reliability.toLowerCase().split(" ")[0]}">${dot("currentColor")}${row.reliability}</span>`;

function economy(row) {
  const states = row.economy.filter(e=>e.buy!=="Unknown" || e.rounds);
  return `<section class="economy">
    <div class="subheading"><h3>${icon("coins",16)}Buy-state breakdown</h3><small>${row.weapon ? "Equipped rounds" : "Rounds"}</small></div>
    <div class="economy-list">${states.map(e=>`<div class="econ-row" title="${esc(`${e.buy} · Wilson 95% ${ciText(e)} · ${e.reliability} · WR lift ${delta(e.lift)}`)}">
      <span>${e.buy}</span>${intensity(e.pct,row.weapon && row.weapon==="Outlaw" && e.buy===BUY_STATES[2]?"#ffab50":"#249fff")}
      <small>${e.rounds ? `${e.count}/${e.rounds}` : "—"}</small><b>${percent(e.pct)}</b>
    </div>`).join("")}</div></section>`;
}
function trendControls(mode) {
  const option=(key,label)=>button({"data-window":key,"aria-pressed":mode===key},label);
  return `<div class="switch" role="group" aria-label="Drift window">${option("half","Halves")}${option("series","Games")}</div>`;
}
function trendPanel(row,mode) {
  const t = row.trend[mode];
  const labels = mode === "half" ? ["Early half","Late half"] : ["Baseline","Recent"];
  return `<section class="trend">
    <div class="subheading"><h3>${icon("rise",16)}Tendency drift</h3>${trendControls(mode)}</div>
    ${t.delta==null ? empty("Two observed windows are needed for a comparison.") : `<div class="drift-line">
      ${[t.baseline,t.recent].map((stat,i)=>`${i?icon("arrow",15):""}<div title="${stat.count}/${stat.rounds} rounds · 95% CI ${ciText(stat)}"><small>${labels[i]}</small><b>${percent(stat.pct)}</b></div>`).join("")}
      <div class="drift-flag ${t.alert?"detected":""}" title="Two-sided Fisher exact test"><b>${t.alert?icon("rise",14):""}${delta(t.delta)}</b><small>${t.alert?"Shift · ":""}${pText(t.p)}</small></div>
    </div>`}
  </section>`;
}
function planPanel(model,row,layers) {
  const steps = coachPlan(row,model.d.isSelfScout);
  const self = model.d.isSelfScout;
  return `<section class="plan card">
    <div class="subheading"><h3>${icon("bolt",17)}${self?"Variation playbook":"Cloud9 anti-strat"}</h3>
      ${button({class:"map-link","data-layer":"counters","aria-pressed":layers.counters},(layers.counters?"Hide arcs":"Show on map")+icon("route",14))}
    </div>
    <div class="cues">${steps.map(step=>button({"data-cue":step.second ?? -1,disabled:step.second==null || step.second>100,title:step.detail},
      `<time>${step.clock}</time><span>${esc(step.detail)}</span>`)).join("")}</div>
  </section>`;
}

function possessionCard(s) {
  const shifts = new Map();
  for (const r of s.rotations) {
    const key=`${r.fromRole} → ${r.toRole}`;
    shifts.set(key,(shifts.get(key)||0)+r.count);
  }
  const summary=[...shifts].map(([label,n])=>`${label} · ${n}`);
  if (s.multiHolderRounds) summary.push(`Multi-holder · ${s.multiHolderRounds}`);
  const detail=s.rotations.map(r=>`${r.from} → ${r.to} · ${r.count}`).join("\n");
  return `<section class="card possession"><div class="subheading"><h3>${icon("swap",17)}Sniper possession</h3>
    ${s.forceOutlaw?`<span class="force">${icon("warning",13)}Force-buy Outlaw · ${s.forceOutlaw}</span>`:""}</div>
    <div class="holder-list">${s.holders.map((h,i)=>`<div class="holder"><b>${esc(h.player)}</b><small>${esc(h.agent)} · ${esc(h.weapon)}</small>${intensity(h.sharePct,i?"#7f9bc0":"#0095ff")}<b>${percent(h.sharePct)}</b></div>`).join("")||empty("No equipped rounds.")}</div>
    ${summary.length?`<div class="rotation" title="${esc(detail)}">${icon("swap",14)}${summary.map(line=>`<span>${esc(line)}</span>`).join("")}</div>`:""}
  </section>`;
}

export function inspector(model,state,row) {
  const {isSniper,sniper,primary} = model;
  const inPrimary = primary.includes(row);
  const choices = inPrimary ? primary : model.rows.filter(r=>!!r.weapon===!!row?.weapon);
  const kind = row?.weapon || (!row && isSniper) ? "Sightline" : "Placement";
  const head = `<div class="card-head"><h2>${icon("target",18)}${kind} inspector</h2>${pager(choices.indexOf(row),choices.length,"observation")}</div>`;
  if (!row) return `<section class="card inspector">${head}${empty("No matching evidence. Try both sides or reset the filters.")}<button class="btn" data-action="reset">Reset filters</button></section>${isSniper?possessionCard(sniper):""}`;
  return `<section class="card inspector" aria-label="Selected ${kind.toLowerCase()}">
      ${head}
      <div class="subject">
        ${abilityIcon(row)}
        <div><h3>${esc(row.callout)}</h3><p><b>${esc(row.ability || row.weapon)}</b> · ${esc(row.agent)} · ${esc(row.player)}</p></div>
        <span class="phase">${icon("time",13)}${phaseName(row.roundPhase)}</span>
      </div>
      ${row.weapon ? `<div class="sight-meta"><b style="--tint:${row.color}">${dot(row.color)}${{aggressive:"Aggressive forward",passive:"Passive pixel",unclassified:"Unclassified"}[row.angleStyle]}</b>
        <span title="Holder’s weapon share of known freeze inventories">${esc(row.weapon)} buy · ${percent(row.buyRatePct)}</span>
        ${isSniper?button({class:"map-link","data-layer":"counters","aria-pressed":state.layers.counters},
          state.layers.counters?"Holders "+icon("swap",14):"Cues "+icon("route",14)):""}</div>` : ""}
      <div class="metrics">
        <div class="freq"><small>Frequency</small><b>${percent(row.pct)}</b>${row.hits?`<button class="round-link" data-action="round-log" title="Review individual rounds">${row.count}/${row.rounds} rounds ${icon("arrow",11)}</button>`:`<span>${row.count}/${row.rounds} rounds</span>`}</div>
        <div class="wilson"><small>Wilson 95% CI</small><b>${row.ci ? row.ci.map(n=>n.toFixed(1)).join("–")+"%" : "—"}</b>${confidence(row)}</div>
        <div class="lift"><small>WR lift</small><b class="${trendClass(row.lift)}">${row.lift==null?"—":delta(row.lift)}</b>
          <span title="Win rate in rounds with this observation versus rounds without it">${row.lift==null?"No comparison":`${Math.round(row.withEvent.pct)}% vs ${Math.round(row.without.pct)}%`}</span></div>
      </div>
      ${economy(row)}
      ${trendPanel(row,state.window)}
    </section>
    ${row.weapon && isSniper && !state.layers.counters ? possessionCard(sniper) : planPanel(model,row,state.layers)}`;
}

function evidence(model) {
  const {isSniper,primary} = model;
  return `<section class="card evidence"><div class="card-head"><h2>${icon("table",18)}${isSniper?"Tracked sightlines":"Placement evidence"}</h2><span class="small-text">${primary.length} ${isSniper?"angles":"clusters"}</span></div>
    <div class="table-wrap"><table><thead><tr><th>${isSniper?"Holder / weapon":"Ability / agent"}</th><th>Callout / phase</th><th>Frequency</th><th>95% Wilson CI</th><th>WR lift</th></tr></thead>
      <tbody>${primary.map(row=>`<tr data-index="${row.index}" tabindex="0" aria-label="Inspect ${esc(row.callout)} ${esc(row.ability||row.weapon)}">
        <td><div>${abilityIcon(row)}<span><b>${esc(row.ability||row.player)}</b><small>${esc(row.agent)} · ${esc(row.weapon || row.player)}</small></span></div></td>
        <td><b>${esc(row.callout)}</b><small>${phaseName(row.roundPhase)} · ${esc(row.side)} ${row.angleStyle? "· "+esc(row.angleStyle):""}</small></td>
        <td><b>${percent(row.pct)}</b><small>${row.count}/${row.rounds} rounds</small></td>
        <td>${ciText(row)}<small>${row.reliability}</small></td>
        <td class="${trendClass(row.lift)}">${delta(row.lift)}</td>
      </tr>`).join("")}</tbody>
    </table>${primary.length?"":empty()}</div>
  </section>`;
}

export function intelligence(model,state) {
  const { insights, d, f, isSniper, sniper } = model;
  const i = state.insight % Math.max(insights.length,1), info = insights[i];
  const shifts = detectAdaptations(d,{map:f.map,side:f.side,buy:f.buy});
  return `<aside id="intelligence">
    <section class="card insights"><div class="card-head"><h2>${icon("intel",17)}Coach intelligence</h2>${pager(i,insights.length,"insight")}</div>
      ${info ? `<article><small class="micro">${esc(info.kind)}</small><p>${esc(info.statement)}</p></article>`:empty()}
    </section>
    <section class="card adaptations"><div class="card-head"><h2>${icon("rise",17)}Adaptation watch</h2>${trendControls(state.window)}</div>
      <p>Map, side and economy · ${state.window==="half"?"First vs last six per half":"Earlier vs recent games"}</p>
      ${shifts.map(p=>{
        const t=p.trend[state.window];
        return `<div class="adapt-row ${t.alert?"detected":""}"><strong>${esc(p.label)}</strong><span>${t.delta==null?"Insufficient data":delta(t.delta)}</span><small>${pText(t.p)}</small></div>`;
      }).join("") || empty("No round-level comparison.")}</section>
    ${isSniper?`<section class="card split"><div class="card-head"><h2>${icon("cross",18)}Sniper timing split</h2></div>
      ${[["Freeze-time buy rate",sniper.buyRate],["0–20s aggressive",sniper.early],["20–40s passive",sniper.mid]].map(([label,r])=>`<div><span>${label}</span><b>${percent(r.pct)}</b><small>${r.count}/${r.rounds}</small></div>`).join("")}
      <p>Buy rate uses equipped inventory at freeze end. Timing splits use classified observations in each phase.</p></section>`:""}
  </aside>`;
}

export function playbook(model) {
  return `<section class="playbook"><h2>${icon("book",18)}${model.d.isSelfScout?"Self-scout variations":"Cloud9 anti-strat playbook"}</h2>
    <div>${model.solutions.map(c=>`<article class="card"><div class="subheading"><span class="micro">${esc(c.tag)}</span><span class="small-text">${percent(c.row.pct)}</span></div>
      <h3>${esc(c.title)}</h3><p>${esc(c.detail)}</p>
      <button class="map-link" data-strat="${model.indexOf(c.row)}">View cues on map ${icon("route",14)}</button></article>`).join("")||empty()}</div>
  </section>`;
}

export function arena(model,state,focus,compact) {
  return `<div class="arena ${model.isSniper?"sniper":"utility"}">
    ${mapPanel(model,state,focus,compact,filterControls(model))}
    <aside id="inspector">${inspector(model,state,focus)}</aside>
    </div>
    <div class="evidence-grid">${evidence(model)}${intelligence(model,state)}</div>${playbook(model)}
    <details class="methods card"><summary>How to read this analysis</summary>
      <p>Each placement counts once per round, callout, agent, player and phase. Sniper angles use rounds with that weapon. The shaded map shows cluster frequency. The schematic follows normalized coordinates and nearest callouts. Interpolated positions describe cast origins. Verify landing spots and planned cues in VOD.</p>
      <p>Playback is a composite of median first observations, from 0 to 100 seconds. The overview includes untimed and later observations. Counter arcs are proposed timings. Inventory shows possession, and kill vectors show observed hits. Unclassified holds do not establish aggression.</p>
      <p>Wilson 95% intervals use the observed denominator. High means at least 30 rounds, Moderate 12–29, Small Sample under 12. WR lift compares known round outcomes with and without the observation, in percentage points. It measures association only.</p>
      <p>Shifts require six rounds per window, at least 15 percentage points and a two-sided Fisher test below .05. Half windows exclude overtime. Game windows split the ordered sample in two. These exploratory alerts need VOD review.</p>
      <p>${esc(model.d.league)} · ${model.d.matchesAnalyzed} games · ${model.d.roundsAnalyzed} total rounds · Source SHA-256 <code>${model.d.datasetDigest}</code></p>
    </details>`;
}

function pageHeading(model,title,category,controls="") {
  return `<div class="page-heading"><div><span class="micro">${category} / ${model.map.name} · ${esc(model.f.side)}</span><h1>${title}</h1></div>${controls}</div>`;
}

export function selfScout(model) {
  const {d,map,f} = model;
  const matrix = MAP_LIST.map(m=>({ m, rows:auditLeaks(d,{map:m.id,side:f.side}) }));
  const current = matrix.find(r=>r.m.id===map.id);
  const total = matrix.flatMap(r=>r.rows).filter(r=>r.alert).length;
  const drill = (m,r) => ({"data-audit":m.id,"data-leak":r.label,disabled:!r.row});
  const cell = (m,r) => button({...drill(m,r),class:"risk"+(r.alert?" alert":""),title:`${r.name} · ${r.reliability} · Wilson 95% ${ciText(r)}`},
    `<b>${percent(r.pct)}</b><small>${r.rounds?`${r.count}/${r.rounds}${r.small?" *":""}`:"No data"}</small>`);
  return `<div class="audit-page">
    ${pageHeading(model,"Self-scout audit","Cloud9 / VAL + GC",`<button class="btn primary" data-view="veto">${icon("compare")}Compare teams</button>`)}
    <div class="audit-grid">
      <section class="card matrix">
        <div class="card-head"><h2>${icon("grid",17)}Leak matrix</h2><span class="force">${total} above 65%</span></div>
        <div class="matrix-grid"><span>Map</span>${current.rows.map(r=>`<span>${r.label}</span>`).join("")}
          ${matrix.map(({m,rows})=>mapButton(m,map.id,"matrix-map")+rows.map(r=>cell(m,r)).join("")).join("")}
        </div>
        <p>Coral marks a repeated callout above 65%. Early Operator uses equipped rounds. Eco uses save rounds. * Fewer than 12 rounds.</p>
      </section>
      <aside class="audit-cards">${current.rows.map(r=>`<section class="card"><div class="subheading"><h3>${icon(r.alert?"warning":"shield")}${r.label}</h3>
        <strong class="${r.alert?"negative":""}">${percent(r.pct)}</strong></div>
        <h2>${esc(r.name)}</h2><p>${r.alert?r.action:r.row?"Below the repeat threshold. Keep the variation in rotation.":"No matching setup on this side."}</p>
        <div class="subheading"><small>${r.rounds?`${r.count}/${r.rounds} · ${r.reliability}`:"—"}</small>${button({...drill(map,r),class:"map-link"},"Inspect "+icon("arrow",14))}</div></section>`).join("")}</aside>
    </div>
  </div>`;
}

function compareStat(label,desc,a,b) {
  return `<div class="compare-row">
    <div><strong>${percent(a)}</strong>${intensity(a)}</div>
    <div><b>${label}</b><small>${desc}</small></div>
    <div>${intensity(b,"#ff626d")}<strong>${percent(b)}</strong></div>
  </div>`;
}
export function veto(model,opponent) {
  const {d,map,f,teams} = model;
  const grid = MAP_LIST.map(m=>{
    const scope = {map:m.id,side:f.side};
    return { m, a:mapMetrics(d,scope), b:mapMetrics(opponent,scope) };
  });
  const {a,b} = grid.find(pair=>pair.m.id===map.id);
  const play = (team,second) => {
    const cards = generateAntiStratBrief(team,{map:map.id,side:f.side});
    return `<section class="card veto-plan"><div class="card-head"><h2>${icon("book")}${esc(name(team))} · ${team.isSelfScout?"Variations":"Anti-strat"}</h2></div>
      ${cards.map((c,i)=>`<button data-veto="${second?"right":"left"}" data-plan="${i}"><strong>${esc(c.title)}</strong><small>${c.metric}</small>${icon("arrow",14)}</button>`).join("")||empty()}</section>`;
  };
  return `<div class="veto-page">
    ${pageHeading(model,"Map veto comparator","Head to head",`<button class="btn" data-action="swap">${icon("swap")}Swap teams</button>`)}
    <section class="card versus">
      <div class="versus-teams"><div>${teamPicker(d,teams.filter(t=>t.id!==opponent.id),"leftTeam")}<small>${a.rounds} rounds · ${a.locations} locations</small></div>
        <div>${planSymbol(map.id)}<h2>${map.name}</h2></div>
        <div>${teamPicker(opponent,teams.filter(t=>t.id!==d.id),"opponent")}<small>${b.rounds} rounds · ${b.locations} locations</small></div></div>
      ${compareStat("Utility entropy","Spread across named locations",a.entropy,b.entropy)}
      ${compareStat("Sniper aggression","Forward openings / equipped rounds",a.aggression,b.aggression)}
      ${compareStat("Site-hold concentration",`Top zone · ${a.site||"—"} vs ${b.site||"—"}`,a.concentration,b.concentration)}
    </section>
    <div class="veto-grid">${play(d,false)}${play(opponent,true)}</div>
    <section class="card veto-slate"><div class="card-head"><h2>${icon("map")}Five-map comparison</h2></div>
      <table><thead><tr><th>Map</th><th>Entropy</th><th>Aggression</th><th>Top zone</th></tr></thead>
      <tbody>${grid.map(({m,a:left,b:right})=>`<tr><td>${mapButton(m,f.map,"",false)}</td>
        ${["entropy","aggression","concentration"].map(key=>`<td><b>${percent(left[key])}</b> / <b>${percent(right[key])}</b></td>`).join("")}</tr>`).join("")}</tbody></table>
      <p>Blue shows ${esc(name(d))}, coral shows ${esc(name(opponent))}. Entropy is normalized to the map’s callout count. Site share counts distinct round and zone pairs with placeables. These metrics describe patterns and do not predict a win.</p>
    </section>
  </div>`;
}
