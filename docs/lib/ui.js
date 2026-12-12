import { icon, teamMark } from "./icons.js";
import { percent } from "./val-analytics.js";

export const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;",
})[ch]);
export const $ = selector => document.querySelector(selector);
export const $$ = selector => [...document.querySelectorAll(selector)];
// Attribute keys and button content come from the UI modules. Interpolated
// attribute values, including imported labels, always go through esc().
export function button(attrs, content) {
  const properties = Object.entries(attrs).map(([key,value])=>{
    if (key==="disabled") return value ? " disabled" : "";
    return ` ${key}="${esc(value)}"`;
  }).join("");
  return "<button"+properties+">"+content+"</button>";
}
export const sideName = side => ({ defense:"Defense", attack:"Attack", all:"Both sides", unknown:"Unknown side" })[side];
export const name = d => d.teamName.replace(" (Self-Scout)","");
export const pinIcon = row => row.weapon ? "cross" : row.category === "placeable" ? "trap" : row.category === "other" ? "layers" : row.category;
export const dot = color => `<i class="dot" style="--dot:${color}"></i>`;
export const ciText = row => row.ci ? row.ci.map(percent).join(" – ") : "—";
export const pText = p => p == null ? "p unavailable" : p < .001 ? "p < .001" : `p = ${p.toFixed(3)}`;
export const trendClass = value => value == null || value === 0 ? "" : value > 0 ? "positive" : "negative";
export const empty = (msg = "No observations match these filters.") => `<p class="empty">${esc(msg)}</p>`;
export const abilityIcon = row => `<span class="ability" style="--tint:${row.color}">${icon(pinIcon(row),23)}</span>`;
export const option = (id,label,selected) => selected===id
  ? `<option value="${esc(id)}" selected>${esc(label)}</option>`
  : `<option value="${esc(id)}">${esc(label)}</option>`;
export const source = d => `<span class="source ${d.sourceKind}">${icon(d.sourceKind === "synthetic" ? "flask" : "db",13)}${esc(d.sourceLabel)}</span>`;
export function teamPicker(d, teams, key = "team") {
  return `<div class="team-choice">
    <label class="team-picker">${teamMark(d.id)}<span>${esc(name(d))}</span>${icon("chevron",17)}
      <select data-select="${key}" aria-label="${key === "team" ? "Team dossier" : "Comparison team"}">${teams.map(t=>option(t.id,`${name(t)} · ${t.sourceKind === "synthetic" ? t.league : t.sourceLabel}`,d.id)).join("")}</select>
    </label>${source(d)}</div>`;
}
export function select(key, value, title, options, glyph="") {
  const label = options.find(pair=>pair[0]===value)?.[1] || options[0][1];
  return `<label class="select ${value !== "all" ? "changed" : ""}">${glyph?icon(glyph,15):""}<span>${esc(label)}</span>${icon("chevron",13)}
    <select aria-label="${title}" data-select="${key}">${options.map(pair=>option(...pair,value)).join("")}</select>
  </label>`;
}
export function pager(index, count, kind="index") {
  const arrow=(i,dir,glyph)=>button({"aria-label":dir+" "+kind,"data-page":i,"data-type":kind,disabled:count<2},icon(glyph,14));
  return `<div class="pager">${arrow(-1,"Previous","back")}
    <span>${count ? index+1 : 0}<b> / ${count}</b></span>
    ${arrow(1,"Next","arrow")}</div>`;
}
export function segmented(key, value, options, title) {
  const choices=options.map(([id,label,glyph])=>button({"data-filter":key,"data-value":id,"aria-pressed":id===value},
    (glyph?icon(glyph,16):"")+esc(label)));
  return `<div class="segmented ${key}" role="group" aria-label="${esc(title)}">${choices.join("")}</div>`;
}
