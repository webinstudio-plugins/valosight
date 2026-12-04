// Official Cloud9 GRID VALORANT Event Feed (.jsonl) + Ability Supplement (.jsonl) Parser
// Supports:
//  1) Official Cloud9 GRID events_<seriesId>_grid.jsonl + optional val-ability-supplements/<seriesId>.jsonl
//  2) Compact ValoSight JSON match/dossier packs (for instant coach imports & testing)

import { resolveNearestCallout, worldToMapNormalized } from "./val-maps.js";

const ABILITY_META = {
  trapwire: { name: "Trapwire", category: "placeable" },
  alarmbot: { name: "Alarmbot", category: "placeable" },
  turret: { name: "Turret", category: "placeable" },
  trademark: { name: "Trademark", category: "placeable" },
  shear: { name: "Shear Wall", category: "placeable" },
  "arc-rose": { name: "Arc Rose", category: "flashes" },
  "recon-bolt": { name: "Recon Bolt", category: "recon" },
  haunt: { name: "Haunt", category: "recon" },
  dizzy: { name: "Dizzy", category: "recon" },
  "dark-cover": { name: "Dark Cover", category: "smokes" },
  "cyber-cage": { name: "Cyber Cage", category: "smokes" },
  ruse: { name: "Ruse", category: "smokes" },
  nanoswarm: { name: "Nanoswarm", category: "stall" },
  razorvine: { name: "Razorvine", category: "stall" },
  "slow-orb": { name: "Slow Orb", category: "stall" },
  "flash-drive": { name: "FLASH/drive", category: "flashes" },
  paranoia: { name: "Paranoia", category: "flashes" },
  flashpoint: { name: "Flashpoint", category: "flashes" },
};

function classifyAbility(rawAbility) {
  const key = String(rawAbility || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (ABILITY_META[key]) return ABILITY_META[key];
  if (/wire|bot|turret|wall|trip|trap|trademark/.test(key)) return { name: rawAbility, category: "placeable" };
  if (/recon|haunt|eye|drone|dizzy|prowler/.test(key)) return { name: rawAbility, category: "recon" };
  if (/smoke|cover|cage|cloud|ruse|nebula/.test(key)) return { name: rawAbility, category: "smokes" };
  if (/swarm|molly|orb|bite|vine|paint|mosh/.test(key)) return { name: rawAbility, category: "stall" };
  return { name: rawAbility || "Ability", category: "flashes" };
}

function classifyPhase(roundClockSec) {
  const sec = Number(roundClockSec);
  if (!Number.isFinite(sec) || sec <= 20) return "0-20s";
  if (sec <= 40) return "20-40s";
  return "40s+";
}

/**
 * Parses either:
 * - ValoSight JSON dossier / match array
 * - Official Cloud9 GRID VALORANT .jsonl event feed (+ optional ability supplement .jsonl joined on grid_event_id)
 */
export function parseValGridOrMatchJson(rawText, supplementText = "", targetTeam = "") {
  const text = typeof rawText === "string" ? rawText.trim() : JSON.stringify(rawText);
  if (!text) throw new Error("Empty input. Upload or paste GRID JSON / JSONL data.");

  // Case 1: Pre-structured ValoSight JSON pack
  try {
    const parsed = JSON.parse(text);
    if (parsed && Array.isArray(parsed.utilityEvents)) {
      return {
        id: parsed.id || `imported_val_${Date.now().toString(36)}`,
        teamName: parsed.teamName || targetTeam || "Imported Team",
        shortName: parsed.shortName || (parsed.teamName || "IMP").slice(0, 4).toUpperCase(),
        league: parsed.league || "Imported GRID Match Pack",
        isSelfScout: false,
        matchesAnalyzed: Number(parsed.matchesAnalyzed || 1),
        roundsAnalyzed: Number(parsed.roundsAnalyzed || 24),
        sourceLabel: `Live Imported GRID Match Pack (${parsed.roundsAnalyzed || 24} rounds)`,
        utilityEvents: parsed.utilityEvents,
        sniperEvents: Array.isArray(parsed.sniperEvents) ? parsed.sniperEvents : [],
      };
    }
  } catch {
    // Fall through to JSONL stream parsing
  }

  // Build supplement lookup by grid_event_id (from official Cloud9 val-ability-supplements/*.jsonl)
  const supplements = new Map();
  if (supplementText && typeof supplementText === "string") {
    for (const line of supplementText.split(/\r?\n/)) {
      const t = line.trim();
      if (!t) continue;
      try {
        const s = JSON.parse(t);
        if (s.grid_event_id) supplements.set(String(s.grid_event_id), s);
      } catch {
        // skip malformed supplement line
      }
    }
  }

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rawUtility = [];
  const rawSnipers = [];
  const teamCounts = new Map();
  let currentMap = "ascent";
  let roundCounter = 0;

  for (const line of lines) {
    let env;
    try {
      env = JSON.parse(line);
    } catch {
      continue;
    }
    const events = Array.isArray(env.events) ? env.events : [env];
    for (const ev of events) {
      const type = String(ev.type || "");
      const mapCandidate = ev.seriesState?.games?.[0]?.map?.name || ev.map || env.map;
      if (mapCandidate) currentMap = String(mapCandidate).toLowerCase();
      if (type.includes("started-round")) roundCounter += 1;

      if (type === "player-used-ability" || ev.ability || ev.target?.type === "ability") {
        const team = ev.actor?.state?.teamName || ev.team || "Imported Team";
        teamCounts.set(team, (teamCounts.get(team) || 0) + 1);
        const supp = supplements.get(String(ev.id || ev.grid_event_id || ""));
        const pos = supp?.position || ev.position || ev.actor?.state?.position || { x: 1800, y: -5200 };
        const norm = pos.normalized ? { x: pos.x, y: pos.y } : worldToMapNormalized(currentMap, pos.x, pos.y);
        const callout = ev.callout || resolveNearestCallout(currentMap, norm.x, norm.y).name;
        const abilityInfo = classifyAbility(ev.target?.state?.name || ev.ability || supp?.ability);
        rawUtility.push({
          team,
          map: currentMap,
          side: String(ev.actor?.state?.side || ev.side || "defense").toLowerCase() === "attack" ? "attack" : "defense",
          roundPhase: classifyPhase(ev.roundClockSec ?? supp?.round_clock_sec ?? 12),
          agent: ev.actor?.state?.character?.name || ev.agent || "Cypher",
          player: ev.actor?.state?.name || ev.player || "Player",
          ability: abilityInfo.name,
          category: abilityInfo.category,
          x: norm.x,
          y: norm.y,
          callout,
        });
      }

      if (type === "player-held-sniper" || ev.weapon === "Operator" || ev.weapon === "Outlaw") {
        const team = ev.actor?.state?.teamName || ev.team || "Imported Team";
        teamCounts.set(team, (teamCounts.get(team) || 0) + 1);
        const pos = ev.position || { x: 810, y: 430, normalized: true };
        const norm = pos.normalized ? { x: pos.x, y: pos.y } : worldToMapNormalized(currentMap, pos.x, pos.y);
        const callout = ev.callout || resolveNearestCallout(currentMap, norm.x, norm.y).name;
        const phase = classifyPhase(ev.roundClockSec ?? 10);
        rawSnipers.push({
          team,
          map: currentMap,
          side: String(ev.side || "defense").toLowerCase() === "attack" ? "attack" : "defense",
          roundPhase: phase,
          weapon: ev.weapon || "Operator",
          agent: ev.agent || "Jett",
          player: ev.player || "Duelist",
          x: norm.x,
          y: norm.y,
          dx: Number(ev.dx ?? 10),
          dy: Number(ev.dy ?? 115),
          callout,
          angleStyle: ev.angleStyle || (phase === "0-20s" ? "aggressive" : "passive"),
        });
      }
    }
  }

  if (!rawUtility.length && !rawSnipers.length) {
    throw new Error("No valid VALORANT ability or sniper events found in JSON/JSONL.");
  }

  const focusTeam =
    targetTeam.trim() ||
    [...teamCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ||
    "Imported Team";

  const totalRounds = Math.max(roundCounter, 12);

  // Cluster utility events by map + side + phase + agent + ability + callout
  const utilClusters = new Map();
  for (const e of rawUtility.filter((r) => r.team.toLowerCase() === focusTeam.toLowerCase())) {
    const k = `${e.map}|${e.side}|${e.roundPhase}|${e.agent}|${e.ability}|${e.callout}`;
    const prev = utilClusters.get(k) || { ...e, count: 0, rounds: totalRounds };
    prev.count += 1;
    utilClusters.set(k, prev);
  }

  const sniperClusters = new Map();
  for (const s of rawSnipers.filter((r) => r.team.toLowerCase() === focusTeam.toLowerCase())) {
    const k = `${s.map}|${s.side}|${s.roundPhase}|${s.weapon}|${s.player}|${s.callout}`;
    const prev = sniperClusters.get(k) || { ...s, count: 0, rounds: totalRounds, buyRatePct: 45.0 };
    prev.count += 1;
    sniperClusters.set(k, prev);
  }

  const shortName = focusTeam
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 4);

  return {
    id: `grid_val_${Date.now().toString(36)}`,
    teamName: focusTeam,
    shortName: shortName || "GRID",
    league: "Imported GRID VALORANT Telemetry",
    isSelfScout: false,
    matchesAnalyzed: 1,
    roundsAnalyzed: totalRounds,
    sourceLabel: `Parsed GRID .jsonl (${rawUtility.length} ability casts, ${rawSnipers.length} sniper holds)`,
    utilityEvents: [...utilClusters.values()],
    sniperEvents: [...sniperClusters.values()],
  };
}

// 1-click realistic GRID + Ability Supplement sample (100 Thieves vs Cloud9 on Ascent)
export const SAMPLE_VAL_GRID_PACK = {
  id: "100t-grid-sample",
  teamName: "100 Thieves",
  shortName: "100T",
  league: "Imported GRID VCT Americas Sample",
  matchesAnalyzed: 4,
  roundsAnalyzed: 88,
  utilityEvents: [
    { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Killjoy", player: "Boostio", ability: "Alarmbot", category: "placeable", x: 198, y: 508, callout: "B Main Choke", count: 34, rounds: 46 },
    { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Killjoy", player: "Boostio", ability: "Turret", category: "placeable", x: 382, y: 298, callout: "Mid Market Door", count: 31, rounds: 46 },
    { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Sova", player: "eeiu", ability: "Recon Bolt", category: "recon", x: 820, y: 525, callout: "A Main Choke", count: 37, rounds: 46 },
    { map: "ascent", side: "defense", roundPhase: "20-40s", agent: "Omen", player: "zander", ability: "Dark Cover", category: "smokes", x: 565, y: 445, callout: "Mid Catwalk", count: 32, rounds: 46 },
    { map: "ascent", side: "defense", roundPhase: "20-40s", agent: "Killjoy", player: "Boostio", ability: "Nanoswarm", category: "stall", x: 245, y: 345, callout: "B Lane / Switch", count: 27, rounds: 46 },
    { map: "ascent", side: "attack", roundPhase: "20-40s", agent: "Sova", player: "eeiu", ability: "Recon Bolt", category: "recon", x: 785, y: 300, callout: "A Site Generator", count: 29, rounds: 42 },
  ],
  sniperEvents: [
    { map: "ascent", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Jett", player: "Cryocells", x: 816, y: 432, dx: 8, dy: 122, callout: "A Main Choke", angleStyle: "aggressive", count: 21, rounds: 25, buyRatePct: 56.5 },
    { map: "ascent", side: "defense", roundPhase: "20-40s", weapon: "Operator", agent: "Jett", player: "Cryocells", x: 705, y: 196, dx: 65, dy: 96, callout: "A Heaven", angleStyle: "passive", count: 16, rounds: 25, buyRatePct: 56.5 },
    { map: "ascent", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Chamber", player: "Cryocells", x: 560, y: 395, dx: -40, dy: 120, callout: "Mid Catwalk", angleStyle: "aggressive", count: 13, rounds: 25, buyRatePct: 56.5 },
  ],
};
