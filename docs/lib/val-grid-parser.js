// Official Cloud9 GRID VALORANT Event Feed (.jsonl / .jsonl.zst stream) + Ability Supplement Parser
// Supports:
//  1) Official Cloud9 GRID events_<seriesId>_grid.jsonl + val-ability-supplements/<seriesId>.jsonl
//     (exact grid_event_id join with interpolated.position / interpolated.view, map.bounds, teamId/playerId lookup,
//      defender/attacker side normalization, freeze-time elapsed round clock, and Operator/Outlaw buy & kill vectors)
//  2) Compact ValoSight JSON match/dossier packs (for instant coach imports & testing)

import { VAL_MAPS, resolveNearestCallout, worldToMapNormalized } from "./val-maps.js";

const ABILITY_META = {
  trapwire: { name: "Trapwire", category: "placeable" },
  spycam: { name: "Spycam", category: "placeable" },
  alarmbot: { name: "Alarmbot", category: "placeable" },
  turret: { name: "Turret", category: "placeable" },
  trademark: { name: "Trademark", category: "placeable" },
  shear: { name: "Shear Wall", category: "placeable" },
  "barrier-orb": { name: "Barrier Orb", category: "placeable" },
  "gravnet": { name: "GravNet", category: "placeable" },
  "sonic-sensor": { name: "Sonic Sensor", category: "placeable" },
  "barrier-mesh": { name: "Barrier Mesh", category: "placeable" },
  stars: { name: "Astra Star", category: "placeable" },
  "recon-bolt": { name: "Recon Bolt", category: "recon" },
  "owl-drone": { name: "Owl Drone", category: "recon" },
  haunt: { name: "Haunt", category: "recon" },
  prowler: { name: "Prowler", category: "recon" },
  dizzy: { name: "Dizzy", category: "recon" },
  "boom-bot": { name: "Boom Bot", category: "recon" },
  "zero-point": { name: "ZERO/point", category: "recon" },
  "stealth-drone": { name: "Stealth Drone", category: "recon" },
  "dark-cover": { name: "Dark Cover", category: "smokes" },
  "cyber-cage": { name: "Cyber Cage", category: "smokes" },
  "toxic-screen": { name: "Toxic Screen", category: "smokes" },
  "poison-cloud": { name: "Poison Cloud", category: "smokes" },
  cloudburst: { name: "Cloudburst", category: "smokes" },
  ruse: { name: "Ruse", category: "smokes" },
  "sky-smoke": { name: "Sky Smoke", category: "smokes" },
  "nebula-dissipate": { name: "Nebula", category: "smokes" },
  "high-tide": { name: "High Tide", category: "smokes" },
  nanoswarm: { name: "Nanoswarm", category: "stall" },
  razorvine: { name: "Razorvine", category: "stall" },
  "slow-orb": { name: "Slow Orb", category: "stall" },
  "snake-bite": { name: "Snake Bite", category: "stall" },
  "paint-shells": { name: "Paint Shells", category: "stall" },
  "frag-ment": { name: "FRAG/ment", category: "stall" },
  "aftershock": { name: "Aftershock", category: "stall" },
  "mosh-pit": { name: "Mosh Pit", category: "stall" },
  "guided-salvo": { name: "Guided Salvo", category: "stall" },
  "flash-drive": { name: "FLASH/drive", category: "flashes" },
  paranoia: { name: "Paranoia", category: "flashes" },
  flashpoint: { name: "Flashpoint", category: "flashes" },
  "arc-rose": { name: "Arc Rose", category: "flashes" },
  "guiding-light": { name: "Guiding Light", category: "flashes" },
  blindside: { name: "Blindside", category: "flashes" },
  curveball: { name: "Curveball", category: "flashes" },
  leer: { name: "Leer", category: "flashes" },
};

function titleCase(str) {
  return String(str || "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

function classifyAbility(rawAbility) {
  const key = String(rawAbility || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (ABILITY_META[key]) return ABILITY_META[key];
  const nice = titleCase(rawAbility) || "Ability";
  if (/wire|bot|turret|wall|trip|trap|trademark|sensor|mesh|cam/.test(key)) return { name: nice, category: "placeable" };
  if (/recon|haunt|eye|drone|dizzy|prowler|point/.test(key)) return { name: nice, category: "recon" };
  if (/smoke|cover|cage|cloud|ruse|nebula|screen|tide/.test(key)) return { name: nice, category: "smokes" };
  if (/swarm|molly|orb|bite|vine|paint|mosh|salvo|frag|shock|seize/.test(key)) return { name: nice, category: "stall" };
  return { name: nice, category: "flashes" };
}

function normalizeSide(rawSide) {
  const s = String(rawSide || "").toLowerCase();
  if (s === "attack" || s === "attacker" || s === "atk") return "attack";
  return "defense";
}

function classifyPhase(roundClockSec) {
  const sec = Number(roundClockSec);
  if (!Number.isFinite(sec) || sec <= 20) return "0-20s";
  if (sec <= 40) return "20-40s";
  return "40s+";
}

function normalizeMapId(rawMap) {
  const m = String(rawMap || "ascent").toLowerCase().trim();
  return VAL_MAPS[m] ? m : "ascent";
}

/**
 * Stateful streaming accumulator for official Cloud9 GRID VALORANT feeds + ability supplements.
 * Shared by both in-browser parseValGridOrMatchJson() and Node .jsonl.zst streaming CLI.
 */
export function createValGridStreamParser(supplementMap = new Map()) {
  const rawUtility = [];
  const rawSnipers = [];
  const teamCounts = new Map();
  const teamNamesById = new Map();
  const playerMetaById = new Map(); // playerId -> { name, agent, teamId }
  const mapBoundsByGameId = new Map();
  const mapNameByGameId = new Map();
  const prevWeaponKills = new Map(); // `${gameId}:${playerId}` -> { operator, outlaw }
  const sniperBuyRounds = new Map(); // teamName -> Set<roundKey>
  const teamRoundsSeen = new Map(); // teamName -> Set<roundKey>

  let currentMap = "ascent";
  let currentBounds = null;
  let currentGameId = "default";
  let roundCounter = 0;
  let roundLiveStartMs = null;
  const gameIdsSeen = new Set();

  function ingestStateMetadata(state) {
    if (!state) return;
    for (const t of state.teams || []) {
      if (t?.id && t?.name) teamNamesById.set(String(t.id), String(t.name).trim());
    }
    const games = state.games || [];
    if (!games.length) return;
    const latestGame = games[games.length - 1];
    if (latestGame?.id) {
      currentGameId = String(latestGame.id);
      gameIdsSeen.add(currentGameId);
    }
    for (const g of games) {
      const gid = String(g.id || currentGameId);
      if (g.map?.name) {
        const mName = String(g.map.name).toLowerCase();
        mapNameByGameId.set(gid, mName);
        if (gid === currentGameId) currentMap = mName;
      }
      if (g.map?.bounds?.min && g.map?.bounds?.max) {
        mapBoundsByGameId.set(gid, g.map.bounds);
        if (gid === currentGameId) currentBounds = g.map.bounds;
      }
      for (const t of g.teams || []) {
        if (t?.id && t?.name) teamNamesById.set(String(t.id), String(t.name).trim());
        for (const p of t.players || []) {
          if (!p?.id) continue;
          const prev = playerMetaById.get(String(p.id)) || {};
          playerMetaById.set(String(p.id), {
            name: String(p.name || prev.name || "Player").trim(),
            agent: titleCase(p.character?.name || prev.agent || "Flex"),
            teamId: String(t.id || prev.teamId || ""),
          });
        }
      }
    }
  }

  function resolveTeamName(actorState, fallbackTeam) {
    if (actorState?.teamName) return String(actorState.teamName).trim();
    if (fallbackTeam) return String(fallbackTeam).trim();
    const tid = actorState?.teamId ? String(actorState.teamId) : playerMetaById.get(String(actorState?.id || ""))?.teamId;
    if (tid && teamNamesById.has(tid)) return teamNamesById.get(tid);
    return "Imported Team";
  }

  function resolvePlayerInfo(actorState, fallbackPlayer, fallbackAgent) {
    const pid = String(actorState?.id || "");
    const meta = playerMetaById.get(pid);
    return {
      player: String(actorState?.name || fallbackPlayer || meta?.name || "Player").trim(),
      agent: titleCase(actorState?.character?.name || fallbackAgent || meta?.agent || "Cypher"),
    };
  }

  function computeRoundSec(envOccurredAt, explicitClock) {
    if (explicitClock !== undefined && explicitClock !== null && Number.isFinite(Number(explicitClock))) {
      return Number(explicitClock);
    }
    const ts = envOccurredAt ? Date.parse(envOccurredAt) : NaN;
    if (Number.isFinite(ts) && Number.isFinite(roundLiveStartMs)) {
      return Math.max(0, Math.round((ts - roundLiveStartMs) / 1000));
    }
    return 12;
  }

  function processEnvelope(env) {
    if (!env || typeof env !== "object") return;
    const events = Array.isArray(env.events) ? env.events : [env];
    for (const ev of events) {
      if (!ev || typeof ev !== "object") continue;
      const type = String(ev.type || "");

      if (ev.seriesState) ingestStateMetadata(ev.seriesState);
      if (ev.map || env.map) {
        currentMap = String(ev.map || env.map).toLowerCase();
      }

      if (type === "game-started-round" || type.includes("started-round")) {
        roundCounter += 1;
        roundLiveStartMs = env.occurredAt ? Date.parse(env.occurredAt) : null;
      }
      if (type === "round-ended-freezetime") {
        roundLiveStartMs = env.occurredAt ? Date.parse(env.occurredAt) : roundLiveStartMs;
        // Inspect full state inventory for real Operator / Outlaw buys at round start
        const gList = ev.seriesState?.games || [];
        const activeG = gList[gList.length - 1];
        if (activeG?.teams) {
          const rKey = `${activeG.id || currentGameId}:${roundCounter}`;
          const mId = normalizeMapId(activeG.map?.name || currentMap);
          const bounds = activeG.map?.bounds || currentBounds;
          for (const t of activeG.teams) {
            const tName = String(t.name || teamNamesById.get(String(t.id)) || "").trim();
            if (!tName) continue;
            if (!teamRoundsSeen.has(tName)) teamRoundsSeen.set(tName, new Set());
            teamRoundsSeen.get(tName).add(rKey);
            for (const p of t.players || []) {
              const inv = Array.isArray(p.inventory) ? p.inventory : p.inventory?.items || [];
              const sniperItem = inv.find((item) => /operator|outlaw/i.test(String(item?.id || item?.name || "")));
              if (sniperItem) {
                if (!sniperBuyRounds.has(tName)) sniperBuyRounds.set(tName, new Set());
                sniperBuyRounds.get(tName).add(rKey);
                if (p.position && Number.isFinite(Number(p.position.x))) {
                  const norm = worldToMapNormalized(mId, p.position.x, p.position.y, bounds);
                  const callout = resolveNearestCallout(mId, norm.x, norm.y).name;
                  teamCounts.set(tName, (teamCounts.get(tName) || 0) + 1);
                  rawSnipers.push({
                    team: tName,
                    map: mId,
                    side: normalizeSide(t.side),
                    roundPhase: "0-20s",
                    weapon: /outlaw/i.test(String(sniperItem.id || sniperItem.name)) ? "Outlaw" : "Operator",
                    agent: titleCase(p.character?.name || playerMetaById.get(String(p.id))?.agent || "Jett"),
                    player: String(p.name || "Duelist").trim(),
                    x: norm.x,
                    y: norm.y,
                    dx: 12,
                    dy: normalizeSide(t.side) === "defense" ? 110 : -110,
                    callout,
                    angleStyle: "aggressive",
                  });
                }
              }
            }
          }
        }
      }

      // 1) Official GRID player-used-ability + val-ability-supplements (grid_event_id join)
      if (type === "player-used-ability" || ev.ability || ev.target?.type === "ability") {
        const actorState = ev.actor?.state || {};
        const team = resolveTeamName(actorState, ev.team);
        teamCounts.set(team, (teamCounts.get(team) || 0) + 1);
        const supp = supplementMap.get(String(ev.id || ev.grid_event_id || ""));
        const pos =
          supp?.interpolated?.position ||
          supp?.position ||
          ev.position ||
          actorState?.game?.position ||
          actorState?.position ||
          { x: 1800, y: -5200 };
        const mapId = normalizeMapId(mapNameByGameId.get(String(supp?.game_id || currentGameId)) || currentMap);
        const bounds = mapBoundsByGameId.get(String(supp?.game_id || currentGameId)) || currentBounds;
        const norm = pos.normalized ? { x: pos.x, y: pos.y } : worldToMapNormalized(mapId, pos.x, pos.y, bounds);
        const callout = ev.callout || resolveNearestCallout(mapId, norm.x, norm.y).name;
        const abilityInfo = classifyAbility(ev.target?.state?.name || ev.ability || supp?.ability);
        const { player, agent } = resolvePlayerInfo(actorState, ev.player, ev.agent);
        const roundSec = computeRoundSec(env.occurredAt || supp?.occurred_at, ev.roundClockSec ?? supp?.round_clock_sec);
        rawUtility.push({
          team,
          map: mapId,
          side: normalizeSide(actorState.side || ev.side),
          roundPhase: classifyPhase(roundSec),
          agent,
          player,
          ability: abilityInfo.name,
          category: abilityInfo.category,
          x: norm.x,
          y: norm.y,
          callout,
        });
      }

      // 2) Official GRID Operator / Outlaw sniper kills (exact shooter->victim vector!)
      if (type === "player-killed-player") {
        const actorState = ev.actor?.state || {};
        const wk =
          ev.actor?.stateDelta?.game?.weaponKills ||
          ev.actor?.stateDelta?.series?.weaponKills ||
          actorState?.game?.weaponKills ||
          actorState?.series?.weaponKills ||
          {};
        const pkKey = `${currentGameId}:${actorState.id || actorState.name || "p"}`;
        const prev = prevWeaponKills.get(pkKey) || { operator: 0, outlaw: 0 };
        const opNow = Number(wk.operator || 0);
        const outNow = Number(wk.outlaw || 0);
        const isDelta = Boolean(ev.actor?.stateDelta?.game?.weaponKills || ev.actor?.stateDelta?.series?.weaponKills);
        const usedWeapon =
          (isDelta && opNow > 0) || opNow > prev.operator
            ? "Operator"
            : (isDelta && outNow > 0) || outNow > prev.outlaw
            ? "Outlaw"
            : null;
        if (!isDelta) {
          prevWeaponKills.set(pkKey, { operator: Math.max(prev.operator, opNow), outlaw: Math.max(prev.outlaw, outNow) });
        }
        if (usedWeapon) {
          const team = resolveTeamName(actorState, ev.team);
          teamCounts.set(team, (teamCounts.get(team) || 0) + 1);
          const mapId = normalizeMapId(currentMap);
          const pos = actorState?.game?.position || actorState?.position;
          const victimPos = ev.target?.state?.game?.position || ev.target?.state?.position;
          const norm = pos ? worldToMapNormalized(mapId, pos.x, pos.y, currentBounds) : { x: 500, y: 450 };
          const victimNorm = victimPos ? worldToMapNormalized(mapId, victimPos.x, victimPos.y, currentBounds) : { x: norm.x + 15, y: norm.y + 110 };
          const dx = Math.max(-180, Math.min(180, Math.round(victimNorm.x - norm.x))) || 12;
          const dy = Math.max(-180, Math.min(180, Math.round(victimNorm.y - norm.y))) || 110;
          const roundSec = computeRoundSec(env.occurredAt, ev.roundClockSec);
          const phase = classifyPhase(roundSec);
          const { player, agent } = resolvePlayerInfo(actorState, ev.player, ev.agent);
          rawSnipers.push({
            team,
            map: mapId,
            side: normalizeSide(actorState.side || ev.side),
            roundPhase: phase,
            weapon: usedWeapon,
            agent,
            player,
            x: norm.x,
            y: norm.y,
            dx,
            dy,
            callout: resolveNearestCallout(mapId, norm.x, norm.y).name,
            angleStyle: phase === "0-20s" ? "aggressive" : "passive",
          });
        }
      }

      // 3) Direct simplified sniper telemetry event (for lightweight coach packs & tests)
      if (type === "player-held-sniper" || ev.weapon === "Operator" || ev.weapon === "Outlaw") {
        const actorState = ev.actor?.state || {};
        const team = resolveTeamName(actorState, ev.team);
        teamCounts.set(team, (teamCounts.get(team) || 0) + 1);
        const mapId = normalizeMapId(currentMap);
        const pos = ev.position || { x: 810, y: 430, normalized: true };
        const norm = pos.normalized ? { x: pos.x, y: pos.y } : worldToMapNormalized(mapId, pos.x, pos.y, currentBounds);
        const callout = ev.callout || resolveNearestCallout(mapId, norm.x, norm.y).name;
        const phase = classifyPhase(ev.roundClockSec ?? 10);
        rawSnipers.push({
          team,
          map: mapId,
          side: normalizeSide(ev.side || actorState.side),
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

  function finalize(targetTeam = "") {
    if (!rawUtility.length && !rawSnipers.length) {
      throw new Error("No valid VALORANT ability or sniper events found in JSON/JSONL.");
    }

    const focusTeam =
      targetTeam.trim() ||
      [...teamCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ||
      "Imported Team";

    const matchTeam = (t) => t.toLowerCase() === focusTeam.toLowerCase() || t.toLowerCase().includes(focusTeam.toLowerCase());
    const teamUtil = rawUtility.filter((r) => matchTeam(r.team));
    const teamSnip = rawSnipers.filter((r) => matchTeam(r.team));

    const totalRounds = Math.max(teamRoundsSeen.get(focusTeam)?.size || 0, roundCounter, 12);
    const buyRounds = sniperBuyRounds.get(focusTeam)?.size || 0;
    const computedBuyRate = buyRounds > 0 ? Number(((buyRounds / totalRounds) * 100).toFixed(1)) : 45.0;

    const utilClusters = new Map();
    for (const e of teamUtil) {
      const k = `${e.map}|${e.side}|${e.roundPhase}|${e.agent}|${e.ability}|${e.callout}`;
      const prev = utilClusters.get(k) || { ...e, count: 0, rounds: totalRounds };
      prev.count += 1;
      utilClusters.set(k, prev);
    }

    const sniperClusters = new Map();
    for (const s of teamSnip) {
      const k = `${s.map}|${s.side}|${s.roundPhase}|${s.weapon}|${s.player}|${s.callout}`;
      const prev = sniperClusters.get(k) || { ...s, count: 0, rounds: totalRounds, buyRatePct: computedBuyRate };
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
      isSelfScout: /cloud9/i.test(focusTeam),
      matchesAnalyzed: Math.max(1, gameIdsSeen.size),
      roundsAnalyzed: totalRounds,
      sourceLabel: `Parsed GRID .jsonl (${teamUtil.length} ability casts, ${teamSnip.length} sniper holds)`,
      utilityEvents: [...utilClusters.values()].sort((a, b) => b.count - a.count),
      sniperEvents: [...sniperClusters.values()].sort((a, b) => b.count - a.count),
    };
  }

  return { processEnvelope, finalize };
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
        isSelfScout: Boolean(parsed.isSelfScout || /cloud9/i.test(parsed.teamName || targetTeam || "")),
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

  const stream = createValGridStreamParser(supplements);
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      stream.processEnvelope(JSON.parse(trimmed));
    } catch {
      // skip non-JSON line
    }
  }
  return stream.finalize(targetTeam);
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
    { map: "ascent", side: "defense", roundPhase: "0-20s", weapon: "Chamber", agent: "Chamber", player: "Cryocells", x: 560, y: 395, dx: -40, dy: 120, callout: "Mid Catwalk", angleStyle: "aggressive", count: 13, rounds: 25, buyRatePct: 56.5 },
  ],
};
