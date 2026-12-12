import { equipped } from "./dossier.js";
import { delta, percent, timeLabel } from "./val-analytics.js";
import { esc, source, trendClass, ciText, empty } from "./ui.js";
import { icon } from "./icons.js";

// Rebuild the same opportunity set used in the inspector. Missing outcomes
// count toward frequency, never toward either win-rate denominator.
export function roundLog(model,row) {
  const times=new Map(row.hits?.map(([index,seconds])=>[index,seconds]));
  const games=[...new Set(model.rounds.map(r=>r.game))];
  return model.rounds.filter(r=>r.map===row.map && r.side===row.side && (!row.weapon || equipped(r,row.weapon)))
    .map(r=>({
      ...r, observed:times.has(r.index), second:times.get(r.index),
      label:`G${games.indexOf(r.game)+1} · R${r.number||"?"}`,
    }));
}

function evidenceLines(rounds) {
  return rounds.map(r=>{
    const outcome = r.won===null ? "Unknown" : r.won ? "Win" : "Loss";
    const link = r.observed && r.second!=null && r.second<=100;
    const evidence = r.observed ? timeLabel(r.second) : "Omitted";
    return `<div class="log-record"><b>${r.label}</b><span>${esc(r.buy)}</span>
      <span class="${r.won===null?"":r.won?"positive":"negative"}">${outcome}</span>
      ${link ? `<button data-jump="${r.index}" data-second="${r.second}" aria-label="Review ${r.label} at ${evidence}">${icon("play",11)} ${evidence}</button>` : `<small>${evidence}</small>`}</div>`;
  }).join("") || empty("No rounds in this group.");
}
export function showRoundLog(model,row) {
  const dialog=document.getElementById("round-log");
  const log=roundLog(model,row);
  const group=(title,stat)=>`<div><small>${title}</small><strong>${percent(stat.pct)}</strong><span>${stat.count}/${stat.rounds} wins</span></div>`;
  dialog.innerHTML=`<div class="log-head">
      <div class="subheading">${source(model.d)}<button class="icon-btn" data-action="close-log" aria-label="Close round evidence">${icon("close",19)}</button></div>
      <h2 id="log-heading">${esc(row.callout)} · ${esc(row.ability||row.weapon)}</h2>
      <p>${esc(model.d.teamName)} · ${model.map.name} · ${row.side} · ${esc(row.player)}</p>
      <p>${esc(row.basis)} · ${row.evidenceText} · 95% CI ${ciText(row)}</p>
      <div class="log-metrics">${group("With observation",row.withEvent)}${group("Without",row.without)}
        <div><small>Win-rate lift</small><strong class="${trendClass(row.lift)}">${delta(row.lift)}</strong>
        <span>${log.length-row.withEvent.rounds-row.without.rounds} unresolved</span></div></div>
      <div class="log-tabs" role="group" aria-label="Round inclusion">
        <button data-group="all" aria-pressed="true">All ${log.length}</button>
        <button data-group="yes" aria-pressed="false">Observed ${row.count}</button>
        <button data-group="no" aria-pressed="false">Omitted ${log.length-row.count}</button>
      </div>
      <div class="log-record headings"><span>Game</span><span>Buy</span><span>Result</span><span>Replay</span></div>
    </div>
    <div class="log-scroll" tabindex="0">${evidenceLines(log)}</div>
    <p class="log-foot">Select a timestamp to replay the observation. “Omitted” means no matching event in the available feed. Lift is descriptive. Unknown results are excluded.</p>`;
  const tabs=dialog.querySelectorAll("[data-group]");
  const list=dialog.querySelector(".log-scroll");
  for (const tab of tabs) tab.addEventListener("click",()=>{
    const group=tab.dataset.group;
    for (const other of tabs) other.setAttribute("aria-pressed",String(tab===other));
    list.innerHTML=evidenceLines(log.filter(r=>group==="all" || r.observed===(group==="yes")));
    list.scrollTop=0;
  });
  dialog.showModal();
}
