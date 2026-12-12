import { UTILITY_CATEGORIES } from "./val-maps.js";
import { plans, floorplan } from "./blueprints.js";
import { coachPlan, phaseName, timeLabel } from "./val-analytics.js";
import { button, esc, dot, option } from "./ui.js";
import { icon } from "./icons.js";

const W = 1380, H = 988;
const project = (x,y) => ({ x:Math.round(x*1.32+30), y:Math.round(y*.96+14) });
const collide = (p,q,margin=0) => Math.abs(p.x-q.x)*2 < (p.w+q.w)+margin*2 && Math.abs(p.y-q.y)*2 < (p.h+q.h)+margin*2;
const inside = p => p.x-p.w/2 > 3 && p.x+p.w/2 < W-3 && p.y-p.h/2 > 3 && p.y+p.h/2 < H-3;
const visible = (row,layers) => row.weapon ? layers.lines : layers.pins;
const active = (row,layers) => visible(row,layers) || (!row.weapon && layers.heat);
export const displayedRows = (model, layers) => model.rows.filter(r => active(r,layers));
const siteOffsets=[[0,0]];
const bearings=24;
for (let radius=12;radius<=108;radius+=12) for (let n=0;n<bearings;n++) {
  const angle=n*2*Math.PI/bearings;
  siteOffsets.push([Math.cos(angle)*radius,Math.sin(angle)*radius]);
}
// Keep the largest type within the first six rings of the site center.
const centralOffsets=siteOffsets.slice(0,1+6*bearings);

// A frame is a projection of the active cohort. Its labels and inspector keep
// the cohort denominator even when the map is showing one round.
export function frameAt(model,index) {
  if (index == null) return model;
  const rows=[];
  for (const row of model.rows) {
    const hit=row.hits?.find(([id])=>id===index);
    if (!hit) continue;
    const [,clockSec,x=row.x,y=row.y,dx=row.dx,dy=row.dy]=hit;
    rows.push({ ...row,clockSec,x,y,dx,dy });
  }
  return { ...model,rows,primary:rows.filter(row=>!!row.weapon===model.isSniper) };
}

function roundPicker(rounds) {
  if (!rounds.length) return "";
  const games = [...new Set(rounds.map(r=>r.game))];
  return `<label class="round-picker">${icon("layers",13)}<span>Composite round</span>${icon("chevron",12)}
    <select id="round-picker" aria-label="Replay round"><option value="all">Composite round · median times</option>
    ${rounds.map((r,i)=>{
      const label=`G${games.indexOf(r.game)+1} · R${r.number||i+1} · ${r.buy}`;
      return option(r.index,label+(r.won===null?"":r.won?" · Win":" · Loss"),null);
    }).join("")}</select>
  </label>`;
}

// Reserve the visible FOV, including the arrowhead. Sampling both edges
// leaves text room on diagonal sightlines without reserving a huge rectangle.
function coneBoxes(row) {
  const a=project(row.x,row.y);
  const dx=row.dx*1.32, dy=row.dy*.96, length=Math.hypot(dx,dy);
  if (!length) return [];
  const width=Math.min(length*.37,115);
  const boxes=[], steps=Math.ceil(length/20);
  for (let i=0;i<=steps;i++) {
    const t=i/steps;
    boxes.push({x:a.x+dx*t,y:a.y+dy*t,
      w:22+Math.abs(dy/length)*width*t*2,h:22+Math.abs(dx/length)*width*t*2});
  }
  return boxes;
}

// Reserve site names, true coordinates, and previously placed boxes first.
// Leaders terminate at the actual point. Optional room text yields to evidence.
export function arrange(map, rows, focus, layers, compact = false, self = false) {
  const boxes = [], labels = [], pins = [], cues = [];
  const scale = compact ? 1.36 : 1;
  const anchors = rows.filter(r=>active(r,layers)).map(row=>({ ...project(row.x,row.y), w:row.weapon?41:22, h:row.weapon?41:22 }));
  const cones = layers.lines ? rows.filter(r=>r.weapon).flatMap(coneBoxes) : [];
  const corners = compact ? [] : [
    {x:0,y:200,w:270,h:500},{x:W,y:20,w:175,h:190},
    {x:0,y:H,w:850,h:164},{x:W,y:H,w:520,h:196},
  ];
  const free = (pos,avoidCones=true) => inside(pos) && !corners.some(c=>collide(c,pos)) &&
    !boxes.some(b=>collide(b,pos,8)) && !anchors.some(a=>collide(a,pos,6)) &&
    (!avoidCones || !cones.some(c=>collide(c,pos,3)));
  const place = (target,w,h,offsets,required=false) => {
    for (const [dx,dy] of offsets) {
      const pos = { x:Math.round(target.x+dx), y:Math.round(target.y+dy), w, h };
      if (free(pos)) { boxes.push(pos); return pos; }
    }
    if (!required) return null;
    let best=null, bestDistance=Infinity;
    for (let x=Math.ceil(w/2)+6;x<W-w/2;x+=18) {
      for (let y=Math.ceil(h/2)+6;y<H-h/2;y+=15) {
        const distance=(target.x-x)**2+(target.y-y)**2;
        if (distance>=bestDistance || !free({x,y,w,h},false)) continue;
        bestDistance=distance;
        best={x,y,w,h};
      }
    }
    if (best) boxes.push(best);
    return best;
  };
  function label([x,y,text]) {
    const site = text.length===1;
    const target = project(x,y);
    for (const base of site?[48,40,32]:[21]) {
      const size = Math.round(base * scale);
      const pos = place(target,size*(site ? 1.1 : .68*text.length),size*1.1,
        site ? (base===48 ? centralOffsets : siteOffsets) : [[0,0],[0,24],[0,-22],[28,0],[-28,0]]);
      if (pos) { labels.push({ ...pos, text, size, site }); break; }
    }
  }
  const rooms = plans[map].labels;
  if (layers.labels) rooms.filter(c=>c[2].length===1).forEach(label);
  const ordered = rows.filter(r=>visible(r,layers));
  if (focus && ordered.includes(focus)) ordered.unshift(...ordered.splice(ordered.indexOf(focus),1));
  for (const row of ordered.slice(0,32)) {
    const a = project(row.x,row.y);
    const w = Math.round((row.weapon ? 145 : 99)*scale);
    const h = Math.round((row.weapon ? 72 : 50)*scale);
    const offsets = [[0,-h],[0,h],[w*.8,0],[-w*.8,0]];
    for (let radius=1;radius<=5;radius++) {
      for (const i of [1,-1,0]) for (const j of [-1,1,0]) {
        offsets.push([i*radius*(w*.75+12),j*radius*(h+12)]);
      }
    }
    const pos = place(a,w,h,offsets,true);
    if (pos) pins.push({ ...pos, a, row, scale });
  }
  if (layers.counters && focus) {
    const a = project(focus.x,focus.y);
    const steps = coachPlan(focus,self).filter(step=>step.second != null && step.second <= 100);
    const signX = a.x < W/2 ? 1 : -1, signY = a.y < H/2 ? 1 : -1;
    const w = compact ? 250 : 209, h=compact?58:46;
    // A single ordered column makes the read from first cue to last clear.
    // On very dense maps fall back to individually fitted cue labels.
    const columns=[];
    for (const gap of [h+23,h+10]) for (const sign of [signX,-signX]) {
      for (let x=w+16;x<620;x+=32) for (let shift=-300;shift<=300;shift+=25) {
        const score=x+1.3*Math.abs(shift)+(sign===signX?0:55)+(gap===h+23?0:30);
        const column=steps.map((step,i)=>({x:a.x+sign*x,y:a.y+shift+(i-1)*gap,w,h,step,a,i}));
        if (column.every(p=>free(p))) columns.push({score,column});
      }
    }
    if (columns.length) {
      const group=columns.sort((p,q)=>p.score-q.score)[0].column;
      boxes.push(...group);
      cues.push(...group);
    } else {
      steps.forEach((step,i)=>{
        const offsets = [[signX*(235+i*45),signY*(248-i*142)]];
        for (let r=1;r<=6;r++) for (const y of [1,-1,2,-2,0]) offsets.push([signX*(130+r*70),signY*(143*y+i*62)]);
        const pos = place(a,w,h,offsets,true);
        if (pos) cues.push({ ...pos, a, step, i });
      });
    }
  }
  if (layers.labels) rooms.filter(c=>c[2].length>1).forEach(label);
  // Keep the true coordinate. Nearby anchors shrink and coincident markers
  // share a single dot, while their independently selectable tags stay apart.
  const points = new Set();
  for (const pin of pins) {
    const key = pin.a.x + "|" + pin.a.y;
    const spacing = Math.min(32,...pins.filter(other=>other!==pin).map(other=>Math.hypot(pin.a.x-other.a.x,pin.a.y-other.a.y)).filter(n=>n>0));
    pin.radius = points.has(key) ? 0 : spacing*.34;
    points.add(key);
  }
  return { pins, labels, cues, boxes };
}

function definitions() {
  const gradients = UTILITY_CATEGORIES.map(({color,id})=>`<radialGradient id="heat-${id}">
    <stop stop-color="#fff9cb"/><stop offset=".09" stop-color="${id==="placeable"?"#ffbf54":"#befaff"}" stop-opacity=".97"/>
    <stop offset=".26" stop-color="${color}" stop-opacity=".91"/><stop offset=".54" stop-color="${color}" stop-opacity=".48"/>
    <stop offset=".8" stop-color="${color}" stop-opacity=".17"/><stop offset="1" stop-color="${color}" stop-opacity="0"/>
  </radialGradient>`).join("");
  return `<defs>${gradients}
    <marker id="counter-tip" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto" viewBox="0 0 5 5"><path d="M0 0 5 2.5 0 5Z" fill="#55f7ce"/></marker>
  </defs>`;
}

const accessibleName = row => esc(`${row.callout}, ${row.ability || row.weapon}, ${row.evidenceText}, ${phaseName(row.roundPhase)}`);

function bloom(row) {
  const a = project(row.x,row.y);
  return `<g data-at="${row.clockSec ?? -1}" transform="translate(${a.x} ${a.y})" class="bloom" data-index="${row.index}">
    <circle r="${76+row.intensity*98}" fill="url(#heat-${row.category})" opacity="${.62+row.intensity*.38}"/>
    <circle r="28" stroke="${row.color}" class="ripple" fill="none" stroke-width="3"/>
  </g>`;
}

function sightline(row) {
  const a=project(row.x,row.y);
  const deg = Math.atan2(row.dy*.96,row.dx*1.32) * 180 / Math.PI;
  const len = Math.hypot(row.dx*1.32,row.dy*.96);
  const width = Math.min(len*.37,115);
  const c = row.color;
  return `<g class="sightline" data-at="${row.clockSec ?? -1}" data-index="${row.index}" tabindex="0" role="button"
    aria-label="${accessibleName(row)}" transform="translate(${a.x} ${a.y})">
    <g transform="rotate(${deg})">
    ${len ? `<path class="cone" d="M0 0L${len} -${width}Q${len*1.14} 0 ${len} ${width}Z" fill="${c}" fill-opacity=".38" stroke="${c}" stroke-width="2.5"/>
      <path class="vector" d="M0 0H${len}" stroke="${c}" stroke-width="6"/>
      <path d="M0 0H${len}" stroke="transparent" stroke-width="38"/>
      <path d="M${len} 0l-23-13 5 13-5 13Z" fill="#edf9ff"/>` : ""}
    </g><circle r="18" fill="#101d2c" stroke="${c}" stroke-width="5"/><circle r="7" fill="white"/>
  </g>`;
}

function pin({x,y,w,h,a,row,scale,radius}) {
  const label = `${Math.round(row.pct)}%`;
  const c = row.color;
  return `<g class="pin" data-at="${row.clockSec ?? -1}" data-index="${row.index}" tabindex="0" role="button"
    aria-label="${accessibleName(row)}" style="--tint:${c}">
    <path d="M${a.x} ${a.y}L${x} ${y}" stroke="${c}" stroke-width="3" fill="none"/>
    ${radius?`<circle class="anchor" cx="${a.x}" cy="${a.y}" r="${radius}" fill="${c}" stroke="#fff" stroke-width="${Math.min(3,radius*.4)}"/>`:""}
    <g transform="translate(${x} ${y})">
      <rect x="-${w/2}" y="-${h/2}" width="${w}" height="${h}" rx="9" stroke="${c}" stroke-width="3" fill="#0a1421" class="pin-box"/>
      ${row.weapon ? `<g transform="translate(${-w*.3} ${-scale*11}) scale(${scale})" fill="none" stroke="currentColor" stroke-width="2.6"><circle r="10"/><path d="M-16 0h11M16 0H5M0 16V5M0-16V-5"/></g>
        <text y="${scale*23}" font-size="${18*scale}">${esc(row.weapon==="Operator"?"OPERATOR":row.weapon==="Outlaw"?"OUTLAW":"CHAMBER")}</text>` : ""}
      <text x="${row.weapon ? 16*scale : 0}" y="${row.weapon ? 0 : scale*10}" font-size="${28*scale}">${label}</text>
    </g>
  </g>`;
}

function counter({x,y,w,h,a,step,i}) {
  const start=x+Math.sign(a.x-x)*w/2;
  const mid = `${(start+a.x)/2} ${(y+a.y)/2+(i-1)*65-14}`;
  return `<g class="counter" data-cue="${step.second}" role="button" tabindex="0" aria-label="Seek to ${step.clock} ${step.label}">
    <path d="M${start} ${y}Q${mid} ${a.x} ${a.y}" stroke="#55f7ce" stroke-width="5" fill="none" stroke-dasharray="12 8" marker-end="url(#counter-tip)"/>
    <rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="7" stroke="#55f7ce" stroke-width="2" fill="#0a302e"/>
    <text x="${x}" y="${y+h*.16}" font-size="${h*.44}">${step.clock} ${step.label}</text>
  </g>`;
}

export function overlay(model, layers, focus, compact) {
  const { rows, map, d } = model;
  const { pins, labels, cues } = arrange(map.id,rows,focus,layers,compact,d.isSelfScout);
  const roomText = labels.map(t=>`<text x="${t.x}" y="${t.y+t.size*.35}" font-size="${t.size}" class="room ${t.site?"site":""}">${t.text}</text>`);
  const heat = layers.heat ? rows.filter(r=>!r.weapon).map(bloom) : [];
  const lines = layers.lines ? rows.filter(r=>r.weapon).map(sightline) : [];
  return `<g class="heats">${heat.join("")}</g>${lines.join("")}${roomText.join("")}${cues.map(counter).join("")}${pins.reverse().map(pin).join("")}`;
}

export const layerOptions = [
  ["heat","flame","Heatmap","Utility heatmap"],
  ["pins","pin","Pins","Trap placement pins"],
  ["lines","route","Sightlines","Operator / Outlaw sightline vectors"],
  ["counters","bolt","Counters","Counter-utility overlays"],
  ["labels","label","Labels","Map callout labels"],
];
export function legend(model, layers) {
  const {isSniper,f} = model;
  const items = isSniper ? [
    ["aggressive","Aggressive forward","#ff4655"],["passive","Passive pixel","#0095ff"],["unclassified","Unclassified","#a4b4c9"],
  ].filter(([id])=>id!=="unclassified" || model.d.sniperEvents.some(r=>r.angleStyle===id))
    : UTILITY_CATEGORIES.filter(c=>c.id!=="other" || model.d.utilityEvents.some(r=>r.category==="other")).map(c=>[c.id,c.id==="stall"?"Stall":c.label,c.color]);
  const key = isSniper ? "style" : "category";
  const toggle=(id,content)=>button({"data-filter":key,"data-value":id,"aria-pressed":f[key]===id},content);
  return `<div class="legend" role="group" aria-label="${isSniper?"Angle style":"Utility category"}">
    ${toggle("all","All")}${items.map(([id,label,c])=>toggle(id,dot(c)+label)).join("")}
  </div><span id="overlay-key">${layers.counters ? dot("#55f7ce") + "Planned counters" : ""}</span>`;
}

export function timingMarkers(model,layers) {
  const markers=[];
  for (const row of displayedRows(model,layers)) {
    if (row.clockSec==null || row.clockSec>100) continue;
    const style=`--at:${row.clockSec}%;--tint:${row.color}`;
    markers.push(`<i style="${style}" title="${esc(timeLabel(row.clockSec) + " · " + row.callout)}"></i>`);
  }
  return markers.join("");
}

function timeline(model, layers, speed) {
  return `<div class="timeline">
    <div class="controls">
      <button data-action="play" aria-label="Play" title="Play composite round">${icon("play",18)}</button>
      <button data-action="overview" aria-label="Reset to all observations" title="Show all observations">${icon("reset",17)}</button>
      <span class="readout"><b id="clock">0:00</b> / 1:40</span>
    </div>
    <div class="track">
      <div class="markers">${timingMarkers(model,layers)}</div>
      <input id="scrub" aria-label="Round clock in seconds" type="range" min="0" max="100" value="0" step="1">
      <div class="ticks">${[0,20,40,60,80,100].map(s=>`<span>${s}s</span>`).join("")}</div>
    </div>
    <div class="speed" role="group" aria-label="Playback speed">${[1,2].map(n=>button({"data-speed":n,"aria-pressed":n===speed},n+"x")).join("")}</div>
  </div>`;
}

// Concentric contours are background decoration, separate from the data plate.
function terrain() {
  const loops = [];
  for (let n=0;n<15;n++) {
    const points = [];
    for (let a=0;a<100;a++) {
      const phi = a*2*Math.PI/100;
      const r = 38+n*14+24*Math.sin(phi*3+n*.1)+12*Math.cos(phi*5-n*.13)+8*Math.sin(phi*9+n*.07);
      points.push(`${Math.round(Math.cos(phi)*r)} ${Math.round(Math.sin(phi)*r*1.26)}`);
    }
    loops.push(`M${points.join("L")}Z`);
  }
  return `<svg class="contours" aria-hidden="true" viewBox="0 0 900 510" preserveAspectRatio="none"><defs><path id="ridge" d="${loops.join("")}"/></defs><g fill="none" stroke="currentColor" stroke-width=".8"><use href="#ridge" transform="translate(34 465)"/><use href="#ridge" transform="translate(850 60) rotate(-40)"/></g></svg>`;
}

export function mapPanel(model,state,focus,compact,filters) {
  const {map,f,isSniper} = model, {layers,speed} = state;
  return `<section class="card map-card" aria-label="Interactive tactical minimap">
    <div class="map-head"><div class="map-name">${icon("map",19)}<h2>${map.name}</h2><span>${model.sample} rounds</span></div>
      <div class="map-controls">${filters}
        <button class="icon-btn" data-action="reset" title="Reset filters" aria-label="Reset filters">${icon("reset")}</button>
        <button class="icon-btn" data-action="expand" title="Expand map" aria-label="Expand or restore map">${icon("expand")}</button>
      </div>
    </div>
    <div class="plot">
      ${terrain()}
      <div class="layers" role="group" aria-label="Map layers">${layerOptions.map(([id,glyph,label,title])=>button(
        {"aria-pressed":layers[id],"data-layer":id,title,"aria-label":title},`${icon(glyph,16)}<span>${label}</span>`)).join("")}</div>
      <div class="north" aria-hidden="true"><b>N</b><svg viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="17" stroke="#465c75" stroke-dasharray="1 4.34" stroke-width="4" fill="none"/>
        <path d="m20 3-8 28 8-5 8 5z" fill="#748da7"/><path d="m20 3-8 28 8-5z" fill="#dae7f3"/>
      </svg></div>
      <div class="replay-info"><span id="replay-status" class="micro"></span>${roundPicker(model.rounds)}</div>
      <svg class="floorplan" viewBox="0 0 ${W} ${H}" aria-label="${map.name} ${f.side} ${isSniper?"sniper sightlines":"utility placement heatmap"}">
        ${definitions()}<g transform="translate(30 14) scale(1.32 .96)">${floorplan(map.id)}</g>
        <g id="overlay">${overlay(model,layers,focus,compact)}</g>
      </svg>
      <div class="map-empty" hidden></div>
      <div class="coord" id="map-hud"></div>
    </div>
    <div class="map-legend">${legend(model,layers)}</div>
    ${timeline(model,layers,speed)}
  </section>`;
}
