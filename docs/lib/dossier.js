import { digest, seal, verify } from "./integrity.js";
import { BUY_STATES, correlations, rate } from "./statistics.js";
import { CATEGORY_MAP, VAL_MAPS, ROUND_PHASES, classifyPhase } from "./val-maps.js";

export const SOURCES = {
  synthetic: "Synthetic VCT Calibration Pack",
  grid: "Imported GRID Feed",
  pack: "Imported Match Pack",
};
export const WEAPONS = ["Operator", "Outlaw", "Chamber", "Tour De Force"];
export const STYLES = ["aggressive", "passive", "unclassified"];
const text = value => typeof value === "string" && value.trim().length > 0 && value.length <= 160;
const natural = v => Number.isSafeInteger(v) && v >= 0;
const validScope = row => row && Object.hasOwn(VAL_MAPS, row.map) && ["defense","attack","unknown"].includes(row.side);
const validHolder = h => text(h?.player) && text(h.agent) && WEAPONS.includes(h.weapon);
const pick = (obj, keys) => Object.fromEntries(keys.filter(k => obj[k] !== undefined).map(k => [k, obj[k]]));
const common = ["map","side","roundPhase","agent","player","callout","x","y","count","rounds","basis","hits"];
const fields = ["map","side","number","game","won","buy","inventory"];
export const diagnosticsKeys = ["malformed","invalid","unknown","duplicates","outOfBounds","unsupportedMaps","joined","supplements","conflicts","untimed","unmatched"];

export const matches = (value, filter) => !filter || filter === "all" || filter === value;
export const inScope = (r, f) => matches(r.map, f.map) && matches(r.side, f.side) && matches(r.buy, f.buy);
export const equipped = (r, weapon) => r.holders.some(h => matches(h.weapon, weapon));

export function roundScope(dossier, filters = {}) {
  return (dossier?.roundData || []).map((r, index) => ({ ...r, index })).filter(r => inScope(r, filters));
}

// Freeze inventory is the only denominator for reported buy rates. A kill can
// prove possession later in a round, but it doesn't prove a start-of-round buy.
export function possessionRate(rounds, weapon, player) {
  const known = rounds.filter(r => r.inventory);
  return rate(known.filter(r => r.holders.some(h => h.start && matches(h.weapon, weapon) && matches(h.player, player))).length, known.length);
}

export function enrichRow(row, scope, buy = "all") {
  const rounds = scope.filter(r => r.map === row.map && r.side === row.side && (!row.weapon || equipped(r, row.weapon)));
  const ids = new Set(rounds.map(r => r.index));
  const hits = row.hits?.filter(([i]) => ids.has(i));
  if (hits ? !hits.length : buy !== "all") return null;
  const present = new Set(hits?.map(([i]) => i));
  const seconds = (hits || []).map(([,s]) => s).filter(Number.isFinite).sort((a,b) => a - b);
  const clockSec = seconds.length ? seconds[Math.floor((seconds.length - 1) / 2)] : null;
  const stats = hits ? rate(hits.length, rounds.length) : rate(row.count, row.rounds);
  const extra = correlations(hits ? rounds : [], r => present.has(r.index));
  const buyRate = row.weapon ? possessionRate(scope.filter(r => r.map === row.map && r.side === row.side), row.weapon, row.player) : null;
  const category = CATEGORY_MAP.get(row.category);
  return {
    ...row, ...stats, ...extra, clockSec,
    ...(hits ? { hits } : {}),
    ...(row.weapon ? { buyRate, buyRatePct: row.hits ? buyRate.pct : row.buyRatePct } : {}),
    color: category?.color || ({ aggressive: "#FF4655", passive: "#0095FF", unclassified: "#a4b4c9" })[row.angleStyle],
    priority: category?.priority ?? 0,
    categoryLabel: category?.label,
    intensity: Math.min(1, Math.max(0.2, stats.pct / 85)),
    evidenceText: `${stats.count}/${stats.rounds} rounds (${stats.pct.toFixed(1)}%)`,
  };
}

function sanitizeRound(r) {
  if (!validScope(r) || !natural(r.game) || !natural(r.number) || !BUY_STATES.includes(r.buy)
    || ![null, true, false].includes(r.won) || typeof r.inventory !== "boolean" || !Array.isArray(r.holders)
    || !r.holders.every(h => validHolder(h) && typeof h.start === "boolean")) {
    throw new Error("Invalid round, inventory or outcome in dossier.");
  }
  return { ...pick(r, fields), holders: r.holders.map(h => pick(h, ["player","agent","weapon","start"])) };
}

function sanitizeRow(row, sniper, rounds) {
  const shape = validScope(row) && [row.player,row.agent,row.callout].every(text)
    && [row.x,row.y].every(v => Number.isFinite(v) && v >= 0 && v <= 1000)
    && ROUND_PHASES.slice(1).some(p => p.id === row.roundPhase)
    && (row.basis == null || text(row.basis));
  if (!shape) throw new Error("Invalid event map, side, timing, coordinates or callout.");
  const clean = pick(row, common);
  if (sniper) {
    if (!validHolder(row) || !STYLES.includes(row.angleStyle) ||
      ![row.dx, row.dy].every(v => Number.isFinite(v) && Math.abs(v) <= 1000) ||
      (row.buyRatePct != null && !(Number.isFinite(row.buyRatePct) && row.buyRatePct >= 0 && row.buyRatePct <= 100))) {
      throw new Error("Invalid sniper holder, style, vector or buy rate.");
    }
    Object.assign(clean, pick(row, ["weapon","angleStyle","dx","dy","buyRatePct"]));
  } else {
    if (!CATEGORY_MAP.has(row.category) || !text(row.ability)) throw new Error("Invalid ability or utility category.");
    Object.assign(clean, pick(row, ["ability","category"]));
  }
  if (rounds.length) {
    const cohort = rounds.filter(r => r.map === row.map && r.side === row.side);
    const valid = new Set(cohort.filter(r => !sniper || equipped(r, row.weapon)).map(r => r.index));
    const seen = new Set();
    if (!Array.isArray(row.hits) || !row.hits.length) throw new Error("Missing round evidence.");
    clean.hits = row.hits.map(hit => {
      if (!Array.isArray(hit) || ![2,sniper?6:4].includes(hit.length) || !valid.has(hit[0]) || seen.has(hit[0]) ||
        !hit.slice(2,4).every(v=>Number.isFinite(v) && v>=0 && v<=1000) ||
        !hit.slice(4).every(v=>Number.isFinite(v) && Math.abs(v)<=1000) ||
        !(hit[1] === null || (Number.isFinite(hit[1]) && hit[1] >= 0 && hit[1] <= 3600)) ||
        classifyPhase(hit[1]) !== row.roundPhase) throw new Error("Invalid, duplicate or out-of-phase round reference.");
      seen.add(hit[0]);
      return [...hit];
    });
    clean.count = seen.size;
    clean.rounds = valid.size;
    if (sniper) clean.buyRatePct = possessionRate(cohort, row.weapon, row.player).pct;
  } else {
    if (row.hits != null || !natural(row.count) || !natural(row.rounds) || !row.rounds || row.count > row.rounds) {
      throw new Error("Invalid aggregate frequency. Count must be between zero and total rounds.");
    }
    delete clean.hits;
  }
  return clean;
}

// Only allowlisted derived fields survive a compact import. IDs, original
// envelopes, source paths, timestamps, chat, credentials and raw world data stay out.
export function makeDossier(input, sourceKind) {
  if (!input || !Array.isArray(input.utilityEvents) || !Array.isArray(input.sniperEvents ?? [])
      || !Array.isArray(input.roundData ?? []) || !text(input.teamName)) throw new Error("Invalid dossier metadata or event arrays.");
  const roundData = (input.roundData || []).map(sanitizeRound);
  const indexed = roundData.map((r,index) => ({ ...r, index }));
  const utilityEvents = input.utilityEvents.map(r => sanitizeRow(r, false, indexed));
  const sniperEvents = (input.sniperEvents || []).map(r => sanitizeRow(r, true, indexed));
  if (!utilityEvents.length && !sniperEvents.length && !roundData.some(r => r.holders.length)) {
    throw new Error("No valid VALORANT ability or sniper events for this team. Check the map, team and coordinates.");
  }
  const teamName = input.teamName.trim();
  const shortName = text(input.shortName) ? input.shortName : teamName.split(/\s+/).map(w => w[0]).join("").toUpperCase().slice(0,5);
  const matchesAnalyzed = roundData.length ? new Set(roundData.map(r => r.game)).size : input.matchesAnalyzed ?? 1;
  const roundsAnalyzed = roundData.length || (input.roundsAnalyzed ?? [...utilityEvents,...sniperEvents].reduce((n,r) => Math.max(n, r.rounds),0));
  if (!natural(matchesAnalyzed) || !natural(roundsAnalyzed) || [...utilityEvents,...sniperEvents].some(e => e.rounds > roundsAnalyzed)) {
    throw new Error("Invalid dossier sample size.");
  }
  const data = { teamName, sourceKind, matchesAnalyzed, roundsAnalyzed, roundData, utilityEvents, sniperEvents };
  const datasetDigest = digest(data);
  const id = sourceKind === "synthetic" && text(input.id) ? input.id : `${sourceKind}_val_${datasetDigest.slice(0,16)}`;
  const diagnostics = Object.fromEntries(diagnosticsKeys.filter(key => natural(input.diagnostics?.[key])).map(key => [key, input.diagnostics[key]]));
  return {
    schemaVersion: 2, id, ...data, shortName, sourceLabel: SOURCES[sourceKind], datasetDigest, diagnostics,
    league: sourceKind === "synthetic" && text(input.league) ? input.league : "VALORANT / Game Changers",
    isSelfScout: input.isSelfScout === true || /\b(cloud9|c9|c9gc)\b/i.test(teamName),
  };
}

export function readDossier(input, targetTeam = "") {
  const checked = input.checksum != null;
  if (checked && !verify(input)) throw new Error("SHA-256 checksum mismatch. Re-export the original dossier.");
  const synthetic = input.sourceKind === "synthetic" || input.id === "100t-grid-sample";
  const kind = synthetic ? "synthetic" : checked && input.sourceKind === "grid" && input.roundData?.length ? "grid" : "pack";
  const d = makeDossier({ ...input, teamName: input.teamName || targetTeam || "Imported Team" }, kind);
  if (checked && input.datasetDigest !== d.datasetDigest) throw new Error("Dataset digest does not match the round evidence.");
  return d;
}

export function exportDossier(d) {
  const scope = roundScope(d);
  const metrics = row => pick(enrichRow(row, scope), [
    "pct","ci","reliability","clockSec","economy","withEvent","without","lift","trend","buyRate",
  ]);
  const analysis = { utility: d.utilityEvents.map(metrics), sniper: d.sniperEvents.map(metrics) };
  return seal({ ...d, analysis });
}
