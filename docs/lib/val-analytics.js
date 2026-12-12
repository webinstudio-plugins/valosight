import { VAL_MAPS, resolveNearestCallout } from "./val-maps.js";
import { matches, roundScope, enrichRow, possessionRate, equipped } from "./dossier.js";
import { rate, entropy, tendencies, BUY_STATES } from "./statistics.js";
export { BENCHMARK_VAL_DOSSIERS } from "./calibration.js";

export const timeLabel = s => s == null ? "Untimed" : `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2, "0")}`;
export const percent = n => n == null ? "—" : `${n.toFixed(1)}%`;
export const delta = n => n == null ? "—" : `${n > 0 ? "+" : ""}${n.toFixed(1)} pp`;
export const phaseName = id => id === "unknown" ? "Untimed" : id.replace("-", "–");
const scopeOf = filters => ({ map: "ascent", side: "defense", ...filters });
const volume = rows => rows.reduce((sum, row) => sum + row.count, 0);
const roundHits = rows => new Set(rows.flatMap(e => e.hits?.map(([id]) => id) || []));
const rank = (a,b) => b.pct - a.pct || b.count - a.count || a.x - b.x;
const role = agent => /^(Jett|Raze|Neon|Reyna|Yoru|Phoenix|Iso|Waylay)$/i.test(agent) ? "Duelist" :
  /^(Cypher|Killjoy|Vyse|Deadlock|Chamber|Sage)$/i.test(agent) ? "Sentinel" : "Flex";

function selectRows(d, filters, sniper) {
  const f = scopeOf(filters);
  const rounds = roundScope(d, f);
  const rows = ((sniper ? d?.sniperEvents : d?.utilityEvents) || [])
    .filter(e => matches(e.map, f.map) && matches(e.side, f.side) && matches(e.roundPhase, f.roundPhase)
      && (sniper ? matches(e.weapon, f.weapon) && matches(e.agent, f.sniperAgent) && matches(e.angleStyle, f.style)
        : matches(e.agent, f.agent) && matches(e.category, f.category)))
    .map(row => enrichRow(row, rounds, f.buy)).filter(Boolean);
  return { rows, rounds, f };
}

export function filterUtilityEvents(d, filters = {}) {
  const { rows, rounds } = selectRows(d, filters, false);
  const events = rows.sort((a,b) => a.priority - b.priority || rank(a,b));
  return {
    events, totalPlacements: volume(events), topHotspot: events[0] || null,
    sampleRounds: rounds.length || events.reduce((max,e) => Math.max(max,e.rounds),0),
  };
}

function possession(rounds, angles, f) {
  const byHolder = new Map(), shifts = new Map();
  const key = h => JSON.stringify([h.player,h.agent,h.weapon]);
  function add(h, count) {
    const id = key(h);
    if (!byHolder.has(id)) byHolder.set(id, { player: h.player, agent: h.agent, weapon: h.weapon, count: 0, role: role(h.agent), buyRatePct: h.buyRatePct });
    byHolder.get(id).count += count;
  }
  let last = [], game, multiHolderRounds = 0;
  const surprise = new Set();
  for (const r of rounds) {
    if (r.game !== game) { last = []; game = r.game; }
    const active = r.holders.filter(h => matches(h.weapon, f.weapon) && matches(h.agent, f.sniperAgent));
    if (!active.length) continue;
    if (new Set(active.map(h=>h.player)).size > 1) multiHolderRounds++;
    for (const h of active) {
      add(h,1);
      if (h.weapon === "Outlaw" && r.buy === BUY_STATES[2]) surprise.add(r.index);
      if (last.length && !last.some(l => l.player === h.player)) {
        const retired = last.filter(l=>!active.some(a=>a.player===l.player));
        const from = retired.find(l => l.weapon === h.weapon) || retired[0] || last.find(l=>l.weapon===h.weapon) || last[0];
        const k = JSON.stringify([from.player,h.player,role(from.agent),role(h.agent)]);
        const shift = shifts.get(k) || { from: from.player, to: h.player, fromRole: role(from.agent), toRole: role(h.agent), count: 0 };
        shift.count++;
        shifts.set(k,shift);
      }
    }
    last = active;
  }
  if (!rounds.length) for (const a of angles) add(a,a.count);
  const total = volume([...byHolder.values()]);
  const holders = [...byHolder.values()].map(h => ({
    ...h, sharePct: total ? h.count / total * 100 : 0,
    buyRatePct: rounds.length ? possessionRate(rounds, h.weapon, h.player).pct : h.buyRatePct,
  })).sort((a,b) => b.count - a.count);
  const rotations = [...shifts.values()].sort((a,b) => b.count - a.count || Number(b.from===holders[0]?.player) - Number(a.from===holders[0]?.player));
  return { holders, rotations, multiHolderRounds, hasPossessionShift: rotations.length > 0,
    multiHolder: new Set(holders.map(h => h.player)).size > 1, forceOutlaw: surprise.size };
}

export function analyzeOperatorProfile(d, filters = {}) {
  const { rows, rounds, f } = selectRows(d, filters, true);
  const angles = rows.sort(rank);
  const split = (phase, style) => {
    const selected = angles.filter(a => a.roundPhase === phase && a.angleStyle !== "unclassified");
    return rate(volume(selected.filter(a => a.angleStyle === style)), volume(selected));
  };
  const early = split("0-20s", "aggressive"), mid = split("20-40s", "passive");
  const control = possession(rounds, angles, f);
  const primaryHolder = control.holders[0] || null;
  const buyRate = possessionRate(rounds, f.weapon);
  return {
    angles, totalObservations: volume(angles), buyRate, primaryHolder, ...control, early, mid,
    avgBuyRatePct: rounds.length ? buyRate.pct : primaryHolder?.buyRatePct ?? null,
    earlyAggressivePct: early.pct, midPassivePct: mid.pct,
  };
}

function groupBy(rows, field) {
  const map = new Map();
  for (const row of rows) {
    const key = field(row);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(row);
  }
  return map;
}
const site = e => resolveNearestCallout(e.map, e.x, e.y).zone;
const forward = e => e.roundPhase === "0-20s" && e.angleStyle === "aggressive";

function evidenceRate(rows, rounds) {
  const present = roundHits(rows);
  const hit = r => present.has(r.index);
  return { ...rate(rounds.filter(hit).length,rounds.length), trend: tendencies(rounds, hit) };
}

// Different abilities or phases can mark a single round. Count each round once
// for the choke audit, site drift and opening aggression.
export function detectAdaptations(d, filters) {
  const f = scopeOf(filters), rounds = roundScope(d, f);
  if (!rounds.length) return [];
  const traps = filterUtilityEvents(d, { ...f, category: "placeable" }).events;
  const op = analyzeOperatorProfile(d, { ...f, weapon: "Operator" }).angles;
  const patterns = [...groupBy(traps, site)].map(([zone,rows]) => ({
    label: zone === "MID" ? "Mid traps" : `${zone} site traps`, ...evidenceRate(rows,rounds),
  }));
  if (op.some(row => row.angleStyle !== "unclassified")) {
    patterns.push({ label: "0–20s forward Operator", ...evidenceRate(op.filter(forward),rounds.filter(r => equipped(r,"Operator"))) });
  }
  return patterns.sort((a,b) => Number(b.trend.half.alert) - Number(a.trend.half.alert) || Math.abs(b.trend.half.delta) - Math.abs(a.trend.half.delta));
}

export function auditLeaks(d, filters = {}) {
  const f = scopeOf(filters);
  const rounds = roundScope(d, f);
  const traps = filterUtilityEvents(d, { ...f, category: "placeable" }).events;
  const angles = analyzeOperatorProfile(d, { ...f, weapon: "Operator" }).angles;
  const maximum = (rows, pool) => {
    const candidates = [...groupBy(rows, e => e.callout)].map(([name, group]) => {
      const stat = evidenceRate(group,pool);
      return { ...stat, name, row: group[0] };
    }).sort(rank);
    return candidates[0] || { name: "No observations", ...rate(0,0) };
  };
  const eco = rounds.filter(r => r.buy === BUY_STATES[1]);
  const metrics = [
    ["Single-choke repeat", maximum(traps,rounds), "Alternate a deep setup with the default choke."],
    ["Early Operator", maximum(angles.filter(forward), rounds.filter(r => equipped(r,"Operator"))), "Vary the opening lane or wait for the second contact."],
    ["Eco trap repeat", maximum(traps,eco), "Change the save-round setup so it does not reveal the buy."],
  ];
  return metrics.map(([label,stat,action]) => ({ label, ...stat, action, alert: stat.pct > 65, small: stat.rounds < 12 }));
}

export function mapMetrics(d, filters = {}) {
  const f = scopeOf(filters), rounds = roundScope(d,f);
  const util = filterUtilityEvents(d,f).events;
  const angles = analyzeOperatorProfile(d,f).angles;
  const spread = [...groupBy(util, e => e.callout).values()].map(volume);
  const sites = [...groupBy(util.filter(e => e.category === "placeable"), site)].map(([zone,rows]) => ({
    zone, count: rounds.length ? roundHits(rows).size : volume(rows),
  })).sort((a,b) => b.count - a.count);
  const equippedRounds = rounds.filter(r => equipped(r, f.weapon));
  const aggression = rounds.length && angles.some(a=>a.angleStyle!=="unclassified") ? evidenceRate(angles.filter(forward),equippedRounds) : rate(0,0);
  const size = Math.max(VAL_MAPS[f.map]?.callouts.length || 0,spread.length);
  const distribution = spread.concat(Array(size - spread.length).fill(0));
  return {
    rounds: rounds.length || Math.max(0,...util.map(e=>e.rounds),...angles.map(e=>e.rounds)),
    entropy: entropy(distribution), aggression: aggression.pct, aggressionRate: aggression,
    site: sites[0]?.zone, concentration: sites[0] ? 100 * sites[0].count / volume(sites) : null,
    locations: spread.length,
  };
}

export function generateTacticalInsights(d, filters = {}) {
  const util = filterUtilityEvents(d,filters), op = analyzeOperatorProfile(d,filters);
  const insights = [];
  const trap = util.topHotspot;
  if (trap) insights.push({ kind: "UTILITY EVIDENCE", badge: trap.evidenceText,
    statement: `${d.teamName} uses ${trap.agent}’s ${trap.ability} at ${trap.callout} in ${trap.evidenceText} on ${VAL_MAPS[trap.map].name} (${phaseName(trap.roundPhase)}).` });
  const opening = op.angles.find(forward) || op.angles[0];
  if (opening) insights.push({ kind: "OPERATOR TIMING", badge: opening.evidenceText,
    statement: `${opening.player} (${opening.agent}) · ${opening.weapon} at ${opening.callout} in ${opening.evidenceText}, ${phaseName(opening.roundPhase)}.${opening.hits ? " Sample includes equipped rounds only." : ""}` });
  const shift = op.rotations[0];
  if (shift) insights.push({ kind: "POSSESSION SHIFT", badge: `${op.holders.length} holder profiles`,
    statement: `${shift.from} (${shift.fromRole}) → ${shift.to} (${shift.toRole}) in ${shift.count} changes between observed sniper rounds.` });
  if (op.forceOutlaw) insights.push({ kind: "FORCE-BUY OUTLAW", badge: `${op.forceOutlaw} rounds`,
    statement: `Outlaw observed in ${op.forceOutlaw} half-buy / force rounds. Verify the holder before treating a light buy as a free opening.` });
  if (util.events[1]) {
    const next = util.events[1];
    insights.push({ kind: "SECONDARY PATTERN", badge: next.evidenceText,
      statement: `${next.player} uses ${next.ability} at ${next.callout} during ${phaseName(next.roundPhase)} in ${next.evidenceText}.` });
  }
  return insights;
}

const tactics = {
  placeable: ["Recon dart", "Check the choke with Sova’s Recon Bolt.", "Shock dart", "Clear the marked setup with Shock Bolt before entry.", "Flash", "Flash the follow-up swing and cross together."],
  recon: ["Decoy", "Show one player to draw the reveal.", "Deny recon", "Break the reveal before the next pulse.", "Split", "Take the second lane while their scan is down."],
  smokes: ["Recon dart", "Check the edge before vision closes.", "Flash", "Pop a flash through the cover.", "Trade", "Send the second player with the entry."],
  stall: ["Bait", "Tap the objective to draw the stall.", "Reposition", "Hold outside the active area.", "Re-hit", "Return with a second player after it expires."],
  flashes: ["Cover", "Set one teammate behind cover.", "Turn", "Turn away from the expected flash.", "Re-flash", "Return a flash for the second swing."],
  other: ["Check", "Verify the cast in the VOD.", "Probe", "Show a single player.", "Regroup", "Regroup after the response."],
  sniper: ["Recon dart", "Reveal the opening line with recon.", "Smoke", "Cut the line with a smoke before crossing.", "Flash", "Flash the re-peek and trade the crossing."],
  self: ["Switch", "Call an alternate setup before the barrier drops.", "Delay", "Stagger first contact on the alternate lane.", "Rotate", "Keep a second option for the next round."],
};

export function coachPlan(row, self = false) {
  const key = self ? "self" : row.weapon ? "sniper" : row.category;
  const labels = tactics[key] || tactics.other;
  const pivot = row.clockSec ?? ({ "0-20s": 8, "20-40s": 28, "40s+": 54 })[row.roundPhase];
  const times = key === "placeable" ? [0,3,6] : key === "sniper" ? [-5,-2,1] : [-3,1,6];
  return times.map((offset,i) => {
    const second = pivot == null ? null : Math.max(0, Math.round(pivot) + offset);
    return { second, clock: timeLabel(second), label: labels[i*2], detail: labels[i*2+1], callout: row.callout };
  });
}

export function generateAntiStratBrief(d, filters = {}) {
  const util = filterUtilityEvents(d,filters).events;
  const angles = analyzeOperatorProfile(d,filters).angles;
  const best = rows => [...rows].sort((a,b) => (b.ci?.[0] ?? 0) - (a.ci?.[0] ?? 0) || rank(a,b))[0];
  const first = best(util.filter(e => e.category === "placeable")) || best(util);
  const sniper = best(angles.filter(forward)) || best(angles);
  const candidates = [first,sniper,best(util.filter(e => e.category === "recon")), ...util, ...angles];
  return [...new Set(candidates.filter(Boolean))].slice(0,3).map(row => {
    const steps = coachPlan(row,d.isSelfScout);
    const tag = d.isSelfScout ? (row.pct > 65 ? "SELF-SCOUT LEAK ALERT" : "SELF-SCOUT REVIEW")
      : row.weapon ? (forward(row) ? "NEUTRALIZE EARLY OP" : "SNIPER TIMING")
      : row.category === "placeable" ? "CLEAR PLACEABLE TRAP" : row.category === "recon" ? "EXPLOIT INFO GAP" : "UTILITY TIMING";
    const verb = d.isSelfScout ? "Vary" : row.weapon ? "Deny" : row.category === "placeable" ? "Clear" : "Read";
    return { tag, row, metric: row.evidenceText, title: `${verb} ${row.ability || row.weapon} · ${row.callout}`, steps,
      detail: steps.map(s => `${s.clock} ${s.detail}`).join(" ") };
  });
}
