import { esc, name, source, sideName, ciText, trendClass, empty } from "./ui.js";
import { icon, logo } from "./icons.js";
import { delta, percent, phaseName, detectAdaptations } from "./val-analytics.js";
import { filterControls } from "./workspace.js";

export const noteKey = (team,f) => JSON.stringify([team,f.map,f.side]);
const title = ({d,map,f}) => `${name(d)} · ${map.name} · ${sideName(f.side)}`;
const context = ({d,sample,f}) => [`${sample} scoped rounds`,`${d.matchesAnalyzed} games / ${d.roundsAnalyzed} rounds in dossier`,
  ...["category","agent","sniperAgent","weapon","roundPhase","style","buy"].filter(k=>f[k]!=="all").map(k=>phaseName(f[k]))].join(" · ");
const md = text => String(text).replaceAll("<","&lt;").replaceAll(">","&gt;").replace(/([\\*_\x60\[\]])/g,"\\$1");
const stepText = c => c.steps.map(s=>`${s.clock} ${s.label}`).join("  →  ");

function content(model) {
  const {d,utility,sniper,solutions,f} = model;
  const placements = [...new Set([utility.topHotspot,utility.events.find(e=>e.category==="recon"),...utility.events].filter(Boolean))].slice(0,3);
  const angles = sniper.angles.slice(0,3);
  const watch = detectAdaptations(d,{map:f.map,side:f.side,buy:f.buy}).flatMap(row=>["half","series"].map(mode=>{
    const t=row.trend[mode];
    if (!t.alert) return "";
    return `${row.label} · ${mode==="half"?"early to late half":"earlier to recent games"} ${percent(t.baseline.pct)} → ${percent(t.recent.pct)} (${delta(t.delta)})`;
  })).filter(Boolean).slice(0,2);
  const holders = sniper.holders.slice(0,3).map(h=>`${h.player} / ${h.weapon} · ${percent(h.sharePct)}`);
  const flags = [sniper.forceOutlaw && `Outlaw in ${sniper.forceOutlaw} half-buy / force rounds`,sniper.hasPossessionShift && "Holder shift observed"].filter(Boolean);
  return { placements,angles,solutions,watch,holders,flags };
}

export function markdown(model,notes) {
  const {d} = model, data = content(model);
  const line = row => `${row.callout} · ${row.ability||row.weapon} / ${row.agent} / ${row.player} · ${phaseName(row.roundPhase)} · ${row.evidenceText} · 95% Wilson CI ${ciText(row)} · ${row.reliability} · WR lift ${delta(row.lift)}${row.basis?" · "+row.basis:""}`;
  const sections = [
    ["Placement evidence",data.placements.map(line)],
    ["Sniper sightlines and possession",[...data.angles.map(line),...data.holders,...data.flags]],
    ["Map adaptation watch",data.watch],
    [d.isSelfScout?"Self-scout variations":"Cloud9 anti-strat",data.solutions.map(c=>`${c.title} — ${c.detail}`)],
  ];
  return [
    "# ValoSight · Coach match brief",md(title(model)),md(context(model)),`**${d.sourceLabel}**`,`Dataset SHA-256 \x60${d.datasetDigest}\x60`,
    ...sections.flatMap(([heading,lines])=>["## "+heading,lines.map(l=>"- "+md(l)).join("\n")||"No matching evidence."]),
    "## Coach VOD and prep notes",notes||"—",
    "Angle rates use equipped rounds. Lift compares observed win rates. Timed cues are suggestions for VOD review.",
  ].join("\n\n");
}

function importer(model) {
  const {d} = model;
  const diag = d.diagnostics;
  return `<section class="card import-card" aria-label="GRID import">
    <div class="card-head"><h2>${icon("db",18)}GRID telemetry import</h2><span class="local">${icon("lock",13)}Local only</span></div>
    <form id="parse-form">
      <div id="dropzone">
        <span class="drop-icon">${icon("upload",26)}</span>
        <strong>Drop match files here</strong>
        <p>GRID event feed + optional ability supplement</p>
        <label class="btn" for="raw-file">Browse files</label>
        <input id="raw-file" class="file-input" type="file" multiple accept=".json,.jsonl,application/json" aria-label="GRID match and optional supplement">
      </div>
      <div class="file-list">
        <label for="raw-file">${icon("file")}<span id="raw-name">events_&lt;seriesId&gt;_grid.jsonl</span>${icon("upload",14)}</label>
        <label for="supp-file">${icon("layers")}<span id="supp-name">Ability supplement · optional</span>${icon("upload",14)}
          <input class="file-input" id="supp-file" type="file" accept=".json,.jsonl" aria-label="Ability supplement">
        </label>
      </div>
      <details><summary>Paste JSON / JSONL</summary>
        <label>Match events or ValoSight dossier<textarea id="raw-paste" rows="4" spellcheck="false"></textarea></label>
        <label>Ability supplement<textarea id="supp-paste" rows="2" spellcheck="false"></textarea></label>
      </details>
      <label for="target-team">Target team <small>Optional</small><input id="target-team" type="text" placeholder="Detect from observations" maxlength="160"></label>
      <button type="submit" class="btn primary">${icon("layers")}Parse telemetry</button>
      <p id="feedback" role="status"></p>
      <p class="privacy">Joins <code>val-ability-supplements</code> by <code>grid_event_id</code>. Only derived dossiers and notes are stored in this browser. Clear an import to remove its local copy.</p>
      <button class="btn sample" data-action="sample" type="button">${icon("flask")}Load 100 Thieves · Synthetic sample</button>
    </form>
    ${d.sourceKind!=="synthetic" ? `<section class="receipt"><div class="subheading"><h3>${esc(name(d))}</h3><button data-action="remove" class="map-link">Clear import</button></div>
      ${d.sourceKind==="grid" ? `<p>${diag.joined||0} of ${diag.supplements||0} joined · ${diag.malformed||0} malformed · ${diag.invalid||0} invalid · ${diag.outOfBounds||0} outside map · ${diag.unknown||0} unknown events · ${diag.unsupportedMaps||0} unsupported · ${diag.duplicates||0} duplicates · ${diag.conflicts||0} join conflicts · ${diag.untimed||0} untimed.</p>`:""}
      <button class="btn" data-view="${d.utilityEvents.length?"utility":"sniper"}">Inspect on map ${icon("arrow",13)}</button>
    </section>`:""}
  </section>`;
}

function rowsTable(rows,section) {
  return `<section class="sheet-evidence"><h3>${section}</h3>${rows.length ? rows.map(row=>`<div class="brief-row">
      <div><strong>${esc(row.callout)}</strong><small>${esc(row.ability||row.weapon)} · ${esc(row.player)} · ${phaseName(row.roundPhase)}</small></div>
      <div><strong>${percent(row.pct)}</strong><small>${row.count}/${row.rounds} rounds</small></div>
      <div><strong>${ciText(row)}</strong><small>95% CI · ${row.reliability}</small></div>
      <div><strong class="${trendClass(row.lift)}">${delta(row.lift)}</strong><small>WR lift</small></div>
    </div>`).join(""):empty()}</section>`;
}

export function sheet(model,notes="") {
  const {d} = model;
  const {placements,angles,watch,holders,flags,solutions} = content(model);
  return `<article id="sheet">
    <div class="sheet-brand">${logo}<strong>ValoSight</strong>${source(d)}</div>
    <h2>${esc(title(model))}</h2><p>${esc(context(model))}</p>
    ${rowsTable(placements,"Utility placements")}
    ${rowsTable(angles,"Operator & Outlaw · equipped rounds")}
    <p>${esc([...holders,...flags].join(" · "))}</p>
    ${watch.length?`<section><h3>Map adaptation watch</h3>${watch.map(w=>`<p>${esc(w)}</p>`).join("")}</section>`:""}
    <section><h3>${d.isSelfScout?"Self-scout variations":"Cloud9 anti-strat"} · Proposed cues</h3>
      ${solutions.map(c=>`<p><b>${esc(c.title)}</b> · ${esc(stepText(c))}</p>`).join("")||empty()}</section>
    <section><h3><label for="notes">Coach VOD & match prep notes</label></h3>
      <textarea id="notes" rows="3" placeholder="VOD timestamps, round calls, prep notes…">${esc(notes)}</textarea>
      <p class="print-notes">${esc(notes)||"—"}</p>
    </section>
    <footer>Wilson intervals · Lift compares known outcomes. Verify cast origins and planned timings in VOD.
      <code>Dataset SHA-256 · ${d.datasetDigest}</code></footer>
  </article>`;
}

export function brief(model,notes) {
  return `<div class="brief-page">
    <div class="page-heading"><h1>Coach match brief</h1><div class="brief-actions">
      <button class="btn" data-action="copy">${icon("copy")}Copy Markdown</button>
      <button class="btn" data-action="export">${icon("down")}Export JSON</button>
      <button class="btn primary" data-action="print">${icon("print")}Print / PDF</button>
    </div></div>
    <div class="brief-grid">${importer(model)}<div class="brief-col">
      <div class="brief-filters">${filterControls(model,true)}<button data-action="reset" class="icon-btn" title="Clear all filters" aria-label="Clear all filters">${icon("reset")}</button></div>
      ${sheet(model,notes)}
    </div></div></div>`;
}
