// Cloud9 GRID event / ability supplement join. Browser and CLI share this
// state machine. Only per-round facts and named tactical observations survive.
import { VAL_MAPS, classifyPhase, projectPosition, resolveNearestCallout, validBounds } from "./val-maps.js";
import { classifyAbility, titleCase } from "./abilities.js";
import { classifyBuy } from "./statistics.js";
import { diagnosticsKeys, makeDossier, readDossier, STYLES } from "./dossier.js";
export { SAMPLE_VAL_GRID_PACK } from "./calibration.js";

const record = obj => obj !== null && typeof obj === "object" && !Array.isArray(obj);
const list = items => Array.isArray(items) ? items.filter(record) : [];
const str = v => typeof v === "string" || Number.isSafeInteger(v) ? String(v).trim().slice(0,160) : "";
const nameOf = value => str(value?.name ?? value);
const sideOf = side => /^(attack|attacker|atk)$/i.test(str(side)) ? "attack"
  : /^(defense|defence|defender|def)$/i.test(str(side)) ? "defense" : "unknown";
const weaponOf = v => {
  const value=nameOf(v).split(/[._:/\s-]/).at(-1);
  return /^operator$/i.test(value) ? "Operator" : /^outlaw$/i.test(value) ? "Outlaw" : "";
};
const at = p => p?.game?.position || p?.position;
const timeOf = t => typeof t === "string" ? Date.parse(t) : NaN;
const same = (a,b) => a.toLowerCase() === b.toLowerCase();

function resolveBuy(team, number) {
  const players = list(team.players);
  const equipment = players.map(p => p.equipmentValue ?? p.loadoutValue ?? p.inventory?.value ?? p.game?.equipmentValue);
  const avg = equipment.length && equipment.every(v => Number.isFinite(v) && v >= 0)
    ? equipment.reduce((sum,v) => sum + v, 0) / equipment.length : undefined;
  return classifyBuy({
    buy: team.buyState ?? team.buyType ?? team.economyState ?? team.economy?.buyType ?? team.economy,
    number, bonus: team.isBonus, force: team.isForceBuy, equipmentValue: team.averageEquipmentValue ?? avg,
  });
}

function addHolder(entry, player, agent, weapon, start) {
  const existing = entry.holders.find(h => h.player === player && h.weapon === weapon);
  if (existing) {
    existing.start ||= start;
    if (agent !== "Unknown") existing.agent = agent;
  } else entry.holders.push({ player, agent, weapon, start });
}

function readKill(ev, actor, game) {
  const delta = ev.actor?.stateDelta?.game?.weaponKills ?? ev.actor?.stateDelta?.series?.weaponKills;
  const current = actor.game?.weaponKills || actor.series?.weaponKills;
  const id = str(actor.id || actor.name || ev.player);
  const last = game.kills.get(id) || { operator: 0, outlaw: 0 };
  let weapon = weaponOf(ev.weapon || ev.weaponName);
  for (const key of ["operator","outlaw"]) {
    const change = Number(delta?.[key]) || 0;
    const total = Number(current?.[key]);
    if (!weapon && (delta ? change > 0 : total > last[key])) weapon = weaponOf(key);
    last[key] = Math.max(last[key], Number.isFinite(total) ? total : last[key] + change);
  }
  game.kills.set(id,last);
  return weapon;
}

function groupRows(teamRounds, sniper) {
  const groups = new Map();
  teamRounds.forEach((r,i) => {
    for (const event of r.observations) {
      const { second, ...row } = event;
      if (!!row.weapon !== sniper) continue;
      const heading = sniper && (row.dx || row.dy) ? Math.round(Math.atan2(row.dy,row.dx) * 8 / Math.PI) : null;
      const key = JSON.stringify([r.map,r.side,row.roundPhase,row.agent,row.player,row.ability,row.weapon,row.angleStyle,row.callout,heading,row.basis]);
      if (!groups.has(key)) groups.set(key,{ ...row, map:r.map, side:r.side, hits:[] });
      const cluster = groups.get(key), prior = cluster.hits.at(-1);
      const hit = [i,second];
      if (row.x!==cluster.x || row.y!==cluster.y || row.dx!==cluster.dx || row.dy!==cluster.dy) {
        hit.push(row.x,row.y);
        if (sniper) hit.push(row.dx,row.dy);
      }
      if (prior?.[0] === i) {
        if (second != null && (prior[1] == null || second < prior[1])) cluster.hits[cluster.hits.length-1]=hit;
      } else cluster.hits.push(hit);
    }
  });
  return [...groups.values()].sort((a,b) => b.hits.length - a.hits.length);
}

export function createValGridStreamParser(supplementMap = new Map()) {
  const diagnostics = Object.fromEntries(diagnosticsKeys.map(k => [k,0]));
  const games = [], names = new Map(), gameIds = new Map(), seen = new Set();
  let currentId = "", supplements = supplementMap;
  diagnostics.supplements = supplements.size;

  function beginSeries() {
    names.clear();
    gameIds.clear();
    seen.clear();
    currentId = "";
    supplements = new Map();
  }

  function addSupplement(s) {
    const id = str(s?.grid_event_id);
    if (!id || !record(s)) { diagnostics.invalid++; return; }
    if (supplements.has(id)) { diagnostics.duplicates++; return; }
    supplements.set(id, { game_id:str(s.game_id), ability:str(s.ability), position:s.interpolated?.position ?? s.position,
      view:s.interpolated?.view, round_clock_sec:s.round_clock_sec, occurred_at:s.occurred_at });
    diagnostics.supplements++;
  }

  function parseLine(line, supplement = false) {
    const t = line.trim();
    if (!t) return;
    let value;
    try { value = JSON.parse(t); } catch { diagnostics.malformed++; return; }
    if (supplement) addSupplement(value);
    else processEnvelope(value);
  }

  function gameFor(id) {
    if (!gameIds.has(id)) {
      const g = { id, index: games.length, map:"", bounds:null, teams:new Map(), players:new Map(), kills:new Map(), rounds:[] };
      games.push(g);
      gameIds.set(id,g);
    }
    return gameIds.get(id);
  }

  function updateMap(game, map) {
    if (!map) return;
    const id = nameOf(map).toLowerCase();
    if (id && game.map !== id) { game.map = id; game.bounds = null; }
    if (map.bounds != null) {
      if (!validBounds(map.bounds)) diagnostics.invalid++;
      game.bounds = map.bounds;
    }
  }

  function metadata(state) {
    for (const team of list(state?.teams)) if (str(team.id) && nameOf(team)) names.set(str(team.id), nameOf(team));
    const gameList = list(state?.games);
    for (const g of gameList) {
      const id = str(g.id) || currentId || "default";
      const game = gameFor(id);
      updateMap(game,g.map);
      for (const team of list(g.teams)) {
        const tid = str(team.id);
        const name = nameOf(team) || names.get(tid);
        if (!name) continue;
        if (tid) names.set(tid,name);
        const side = sideOf(team.side || game.teams.get(name)?.side);
        game.teams.set(name, { name, side });
        for (const p of list(team.players)) {
          const pid = str(p.id);
          if (!pid) continue;
          const saved = game.players.get(pid);
          game.players.set(pid, { team:name, player:nameOf(p) || saved?.player, agent:titleCase(nameOf(p.character)) || saved?.agent });
        }
      }
    }
    if (gameList.length) currentId = str(gameList.at(-1).id) || currentId || "default";
    return gameList;
  }

  function ensureTeam(round, team, side) {
    let r = round.teams.get(team);
    if (!r) {
      r = { map:round.map, side, game:round.game, number:round.number, won:null,
        inventory:false, buy:classifyBuy({ number:round.number }), holders:[], observations:[] };
      round.teams.set(team,r);
    }
    if (side !== "unknown") r.side = side;
    if (round.winner) r.won = same(team,round.winner);
    return r;
  }

  function openRound(game, number, stamp) {
    const r = { game:game.index, map:game.map, number, teams:new Map(), stamp, freeze:false };
    game.rounds.push(r);
    for (const {name,side} of game.teams.values()) ensureTeam(r, name, side);
    return r;
  }

  function snapshot(game, round, stateTeams, freeze) {
    for (const t of list(stateTeams)) {
      const name = nameOf(t) || names.get(str(t.id));
      if (!name) continue;
      const r = ensureTeam(round,name,sideOf(t.side ?? game.teams.get(name)?.side));
      const buy = resolveBuy(t,round.number);
      if (buy !== "Unknown") r.buy = buy;
      if (!freeze) continue;
      const players = list(t.players);
      r.inventory = !!players.length && players.every(p => Array.isArray(p.inventory?.items ?? p.inventory ?? p.game?.inventory));
      for (const p of players) {
        const inv = list(p.inventory?.items ?? p.inventory ?? p.game?.inventory);
        const meta = game.players.get(str(p.id));
        for (const item of inv) {
          const weapon = weaponOf(item) || weaponOf(item.id);
          if (!weapon) continue;
          addHolder(r,nameOf(p) || meta?.player || "Unknown",titleCase(nameOf(p.character)) || meta?.agent || "Unknown",weapon,true);
        }
      }
    }
  }

  function resolveOutcome(ev, round, stateTeams) {
    const actor = ev.type === "team-won-round" ? ev.actor?.state : null;
    const id = ev.winnerTeamId ?? ev.winningTeamId ?? ev.winner?.id ?? ev.winnerTeam?.id ??
      ev.target?.state?.["winnerTeamId"] ?? actor?.id;
    const winner = ev.winnerTeam ?? ev.winner ?? actor?.name ?? (ev.type === "team-won-round" ? ev.team : null);
    // A team ID outside the known roster cannot establish a loss.
    const name = names.get(str(id)) || names.get(str(winner)) || nameOf(winner);
    if (name) {
      round.winner = name;
      for (const [team,r] of round.teams) r.won = same(team,name);
    }
    for (const team of list(stateTeams)) {
      const r = round.teams.get(nameOf(team) || names.get(str(team.id)));
      if (r && typeof team.roundWon === "boolean") r.won = team.roundWon;
    }
  }

  function processEvent(ev, env, stateGames) {
    if (!record(ev)) { diagnostics.invalid++; return; }
    const type = str(ev.type);
    const eventId = str(ev.id ?? ev.grid_event_id);
    if (eventId && seen.has(eventId)) { diagnostics.duplicates++; return; }
    if (eventId) seen.add(eventId);
    // Some GRID envelopes carry the only roster on a game-level metadata
    // event. Read that snapshot even if the event itself is not a tactic.
    const gameList = ev.seriesState && ev !== env ? metadata(ev.seriesState) : stateGames;
    const start = type.endsWith("-started-round") || type === "round-started";
    const freeze = type === "round-ended-freezetime";
    const end = ["team-won-round","round-ended","game-ended-round","round-finished"].includes(type);
    const utility = type === "player-used-ability" || ev.target?.type === "ability" || (!type && ev.ability);
    const kill = type === "player-killed-player";
    const hold = type === "player-held-sniper" || (!type && weaponOf(ev.weapon));
    if (!(start || freeze || end || utility || kill || hold)) { diagnostics.unknown++; return; }
    const supp = utility ? supplements.get(eventId) : null;
    const sid = str(supp?.game_id);
    const explicitMap = ev.map ?? env.map;
    const explicitId = str(ev.gameId ?? ev.game_id ?? env.gameId ?? env.game_id);
    if (sid && explicitId && sid !== explicitId) { diagnostics.conflicts++; return; }
    // The newest game in seriesState is not necessarily the game of a
    // delayed cast. Keep the cursor on the active game after this event.
    const linked = sid && gameIds.get(sid);
    if (linked && explicitMap && linked.map && nameOf(explicitMap).toLowerCase() !== linked.map) {
      diagnostics.conflicts++;
      return;
    }
    if (explicitId) currentId = explicitId;
    if (!explicitId && !linked && !gameList.length && explicitMap && gameIds.get(currentId)?.map && nameOf(explicitMap).toLowerCase() !== gameIds.get(currentId).map) {
      currentId = `map-${games.length}`;
    }
    currentId ||= "default";
    const game = linked || gameFor(currentId);
    if (sid && sid !== game.id && game.id !== "default") { diagnostics.conflicts++; return; }
    updateMap(game,explicitMap);
    const active = gameList.find(g => str(g.id) === game.id) || (gameList.length===1 && !gameList[0].id ? gameList[0] : null);
    const stateTeams = active?.teams ?? ev.teams ?? env.teams;
    const stamp = timeOf(ev.occurredAt ?? env.occurredAt);
    if (!Object.hasOwn(VAL_MAPS,game.map)) { diagnostics.unsupportedMaps++; return; }

    const roundSequence = start || freeze || end || ev.target?.type === "round" ? ev.target?.state?.sequenceNumber : undefined;
    const number = Number(ev.roundNumber ?? ev.round?.number ?? env.roundNumber ?? roundSequence);
    const numbered = Number.isSafeInteger(number) && number > 0;
    let round = numbered ? game.rounds.find(r => r.number === number) : game.rounds.at(-1);
    const next = !round || (start && !numbered) || (freeze && round.freeze && !numbered);
    if (next) {
      const ordinal = numbered ? number : start || freeze ? (round?.number || 0) + 1 : 0;
      round = openRound(game,ordinal, start || freeze ? stamp : NaN);
    }
    if (start || freeze) {
      if (freeze) round.freeze = true;
      if (Number.isFinite(stamp)) round.stamp = stamp;
      snapshot(game,round,stateTeams,freeze);
      if (nameOf(ev.team)) {
        const r = ensureTeam(round,nameOf(ev.team),sideOf(ev.side));
        r.buy = resolveBuy(ev,round.number);
      }
      return;
    }
    if (end) { resolveOutcome(ev,round,stateTeams); return; }
    const actor = ev.actor?.state || {};
    const meta = game.players.get(str(actor.id));
    const team = str(actor.teamName) || nameOf(ev.team) || names.get(str(actor.teamId ?? ev.teamId)) || meta?.team;
    if (!team) { diagnostics.invalid++; return; }
    const side = sideOf(actor.side || ev.side || game.teams.get(team)?.side);
    const r = ensureTeam(round,team,side);
    const buy = resolveBuy(ev,0);
    if (buy !== "Unknown") r.buy = buy;
    if (typeof ev.roundWon === "boolean") r.won = ev.roundWon;
    const player = nameOf(actor) || str(ev.player) || meta?.player || "Unknown";
    const agent = titleCase(nameOf(actor.character) || str(ev.agent) || meta?.agent) || "Unknown";
    const weapon = kill ? readKill(ev,actor,game) : weaponOf(ev.weapon);
    if ((kill || hold) && !weapon) { if (hold) diagnostics.invalid++; return; }
    const joined = supp?.interpolated?.position ?? supp?.position;
    const pos = joined || ev.position || at(actor);
    const known = VAL_MAPS[game.map].callouts.find(c => same(c.name,str(ev.callout)));
    const projected = pos ? projectPosition(game.map,pos,game.bounds) : known;
    if (!projected) {
      if (pos) diagnostics.outOfBounds++;
      else diagnostics.invalid++;
      return;
    }
    const {x,y} = projected;
    const callout = known?.name || resolveNearestCallout(game.map,x,y).name;
    const explicit = ev.roundClockSec ?? ev.round_clock_sec ?? supp?.round_clock_sec;
    const elapsed = ((Number.isFinite(stamp) ? stamp : timeOf(supp?.occurred_at)) - round.stamp) / 1000;
    const seconds = (Number.isFinite(explicit) || typeof explicit === "string" && explicit.trim()) ? Number(explicit) : Math.round(elapsed);
    const second = seconds >= 0 && seconds <= 3600 ? seconds : null;
    if (second === null) diagnostics.untimed++;
    const roundPhase = classifyPhase(second);
    const base = { agent, player, x, y, callout, roundPhase, second };
    if (utility) {
      const raw = nameOf(ev.target?.state) || nameOf(ev.ability) || nameOf(supp?.ability);
      if (!raw) { diagnostics.invalid++; return; }
      const info = classifyAbility(raw);
      if (supp) diagnostics.joined++;
      const basis = joined ? "Supplement cast origin" : ev.position ? "Event position" : pos ? "Caster origin" : "Named callout";
      r.observations.push({ ...base, ability:info.name, category:info.category, basis });
    } else {
      const target = at(ev.target?.state);
      const hit = target ? projectPosition(game.map,target,game.bounds) : null;
      if (target && !hit) diagnostics.outOfBounds++;
      const vector = [ev.dx,ev.dy].every(v => Number.isFinite(v) && Math.abs(v) <= 1000);
      const dx = hit ? hit.x-x : vector ? ev.dx : 0, dy = hit ? hit.y-y : vector ? ev.dy : 0;
      const angleStyle = STYLES.includes(ev.angleStyle) ? ev.angleStyle : "unclassified";
      const basis = kill ? (hit ? "Kill vector" : "Kill origin") : dx || dy ? "Reported sightline" : "Hold position";
      addHolder(r,player,agent,weapon,false);
      r.observations.push({ ...base, weapon, dx, dy, angleStyle, basis });
    }
  }

  function processEnvelope(env) {
    if (Array.isArray(env)) {
      for (const item of env) {
        if (record(item)) processEnvelope(item);
        else diagnostics.invalid++;
      }
      return;
    }
    if (!record(env) || (env.events != null && !Array.isArray(env.events))) { diagnostics.invalid++; return; }
    const stateGames = metadata(env.seriesState);
    for (const ev of env.events || [env]) processEvent(ev,env,stateGames);
  }

  function finalize(targetTeam = "") {
    const counts = new Map();
    const ordered = games.flatMap(g => g.rounds);
    for (const round of ordered) {
      for (const [team,r] of round.teams) {
        const key = team.toLowerCase();
        const entry = counts.get(key) || { team, count:0 };
        entry.count += r.observations.length + r.holders.length;
        counts.set(key,entry);
      }
    }
    const query = targetTeam.trim().toLowerCase();
    const choices = [...counts.values()].filter(c => c.count > 0).sort((a,b) => b.count - a.count);
    if (!choices.length) throw new Error(`No valid VALORANT ability or sniper events. Check map, team and positions (${diagnostics.malformed} malformed lines, ${diagnostics.outOfBounds} outside map).`);
    const partial = choices.filter(c => c.team.toLowerCase().includes(query));
    const teamName = !query ? choices[0].team : counts.get(query)?.team || (partial.length === 1 ? partial[0].team : "");
    if (!teamName) throw new Error(`Choose an exact team name. Available teams include ${choices.map(c => c.team).join(", ")}.`);

    const rounds = [];
    for (const game of games) {
      const reported = game.rounds.map(r => [...r.teams].find(([team]) => same(team,teamName))?.[1]);
      if (!reported.some(Boolean)) continue;
      const sides = new Set(reported.filter(Boolean).map(r => r.side).filter(s => s !== "unknown"));
      const singleSide = sides.size === 1 ? [...sides][0] : "unknown";
      game.rounds.forEach((round,i) => {
        let r = reported[i];
        if (!r && round.teams.size === 0) {
          r = { map:round.map, game:round.game, number:round.number, inventory:false, holders:[], observations:[],
            buy:classifyBuy({number:round.number}), won:round.winner ? same(round.winner,teamName) : null, side:"unknown" };
        }
        if (!r) return;
        rounds.push({ ...r, side:r.side === "unknown" ? singleSide : r.side });
      });
    }
    diagnostics.unmatched = Math.max(0, diagnostics.supplements - diagnostics.joined);
    return makeDossier({
      teamName, roundData:rounds, diagnostics,
      utilityEvents:groupRows(rounds,false), sniperEvents:groupRows(rounds,true),
    }, "grid");
  }

  return { beginSeries, parseLine, addSupplement, processEnvelope, finalize, diagnostics };
}

export function parseValGridOrMatchJson(rawText, supplementText = "", targetTeam = "") {
  const stream = createValGridStreamParser();
  const text = typeof rawText === "string" ? rawText.trim() : "";
  if (!text && !record(rawText) && !Array.isArray(rawText)) throw new Error("Empty input. Choose a GRID JSON or JSONL feed.");
  let parsed = rawText;
  if (text) {
    try { parsed = JSON.parse(text); } catch { parsed = undefined; }
  }
  if (parsed?.utilityEvents != null) return readDossier(parsed,targetTeam);
  for (const line of supplementText.split(/\r?\n/)) stream.parseLine(line,true);
  if (parsed !== undefined) stream.processEnvelope(parsed);
  else for (const line of text.split(/\r?\n/)) stream.parseLine(line);
  return stream.finalize(targetTeam);
}
