// Synthetic scenarios. Retain the v1 anchor frequencies while adding ground
// truth for economy, halves, omissions, outcomes, clock times and game order.
import { SEEDS, SAMPLE_SEED } from "./seeds.js";
import { MAP_LIST, classifyPhase } from "./val-maps.js";
import { makeDossier } from "./dossier.js";
import { BUY_STATES } from "./statistics.js";

const lanes = {
  ascent: ["b-main", "a-main", "mid-cat", "a-site", "b-lane"],
  haven: ["c-long", "a-long", "mid-win", "b-site", "garage"],
  bind: ["b-hookah", "a-baths", "a-lamps", "b-site", "b-long"],
  split: ["b-garage", "a-ramps", "mid-mail", "a-site", "b-heaven"],
  lotus: ["c-mound", "a-rubble", "b-site", "a-site", "a-tree"],
};
const buys = [0, 2, 4, 3, 3, 1, 2, 3, 3, 1, 3, 3];
const noise = (i, salt) => {
  let n = Math.imul(i + 721, 0x9e3779b1) ^ Math.imul(salt + 71, 0x85ebca77);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const rank = (rows, score) => [...rows].sort((a,b) => score(b) - score(a) || a.i - b.i);
const timing = { placeable: 5, recon: 10, smokes: 15, flashes: 17, stall: 16 };
function nominalTime(row, i) {
  const offset = i % 5;
  if (row.roundPhase === "40s+") return (row.category === "stall" ? 65 : 48) + offset * 3;
  if (row.roundPhase === "20-40s") return (row.weapon ? 31 : row.category === "recon" ? 23 : 26) + offset;
  return row.weapon ? 7 + offset * 2 : Math.min(18, timing[row.category] + offset * 2);
}

function populate(seed, map, side, n, index) {
  const match = row => row.map === map.id && row.side === side;
  const util = seed.utilityEvents.filter(match), sniper = seed.sniperEvents.filter(match);
  const list = lanes[map.id].map(id => map.callouts.find(c => c.id === id));
  const at = i => ({ x: list[i].x, y: list[i].y, callout: list[i].name });
  const role = seed.utilityEvents.find(e => e.category === "placeable");
  const main = seed.sniperEvents[0];
  const add = (spot, category, agent, ability, phase, pct, player) => {
    util.push({ ...at(spot), map: map.id, side, category, agent, player: player || `${seed.shortName} ${agent}`,
      ability, roundPhase: phase, count: Math.round(n * pct) });
  };
  const skew = ((map.name.length * 7 + index * 3) % 11) / 100;
  if (!util.some(e => e.category === "placeable")) {
    add(index % 2, "placeable", role.agent, role.ability, "0-20s", .57 + skew, role.player);
  }
  if (util.filter(e => e.category === "placeable").length === 1) {
    const primary = util.find(e => e.category === "placeable");
    add(primary.callout === list[4].name ? 1 : 4, "placeable", primary.agent, primary.ability, "0-20s", .34 + skew, primary.player);
  }
  if (!util.some(e => e.category === "recon")) add(1, "recon", "Sova", "Recon Bolt", "0-20s", .48 + skew);
  if (!util.some(e => e.category === "smokes")) add(2, "smokes", "Omen", "Dark Cover", "20-40s", .52 + skew);
  if (!util.some(e => e.category === "stall")) add(3, "stall", "Viper", "Snake Bite", "40s+", .31 + skew);
  if (!util.some(e => e.category === "flashes")) add(4, "flashes", "Breach", "Flashpoint", "20-40s", .28 + skew);
  if (seed.id === "sentinels-vct" && map.id === "ascent" && side === "defense") {
    util.push({ ...util[0], callout: "A Tree / Door", x: 635, y: 322, count: 18 });
  }
  function hold(spot, weapon, early, pct, holder = main) {
    const rounds = Math.round(n * (weapon === "Outlaw" ? .23 : .46));
    const sign = side === "defense" ? 1 : -1;
    sniper.push({ ...at(spot), map: map.id, side, y: list[spot].y - sign * 75, weapon,
      player: holder.player, agent: holder.agent, angleStyle: early ? "aggressive" : "passive",
      roundPhase: early ? "0-20s" : "20-40s", dx: spot % 2 ? -48 : 22, dy: sign * 148,
      count: Math.round(rounds * pct), rounds });
  }
  if (!sniper.some(s => s.weapon === "Operator" && s.roundPhase === "0-20s")) hold(index % 2, "Operator", true, .53 + skew);
  if (!sniper.some(s => s.roundPhase === "20-40s" && s.weapon === "Operator")) hold(3, "Operator", false, .59 - skew);
  if (!sniper.some(s => s.weapon === "Outlaw")) hold(4, "Outlaw", true, .46 + skew, role);
  return { util, sniper };
}

export function calibrate(seed, index) {
  const roundData = [], utilityEvents = [], sniperEvents = [];
  let gameOffset = 0;
  for (const [m, map] of MAP_LIST.entries()) {
    let gameCount = 0;
    for (const side of ["defense","attack"]) {
      const reference = seed.utilityEvents.find(e => e.map === map.id && e.side === side);
      const n = reference?.rounds ?? (36 + ((m * 7 + index * 3 + (side === "attack" ? 4 : 0)) % 17));
      const { util, sniper } = populate(seed, map, side, n, index);
      const anchor = m === 0 && side === "defense";
      gameCount = Math.max(gameCount, Math.ceil(n / 12));
      const cohort = Array.from({length:n}, (_, i) => {
        const game = gameOffset + Math.floor(i / 12);
        const number = (i % 12) + 1 + (Number((game % 2 === 0) === (side === "attack")) * 12);
        const buy = BUY_STATES[buys[i % 12]];
        const r = { game, number, map: map.id, side, buy, won: noise(i, m + index + 12) < .51, inventory: true, holders: [] };
        const id = roundData.push(r) - 1;
        return { i, id, r, early: Number(i % 12 < 6) };
      });
      const toHits = (rows, row, j) => rank(rows, r => -r.i).map(({i,id}) => {
        const t = nominalTime(row,j) + Math.round((noise(i, j) - .5) * 4);
        return [id, classifyPhase(t) === row.roundPhase ? t : nominalTime(row,j)];
      });
      let mainTrap;
      for (const [j, row] of util.entries()) {
        let order = rank(cohort, r => noise(r.i, 77 * index + j + m));
        if (anchor && index === 0 && j === 0) {
          // Moving default from A to B over this synthetic match window.
          order = rank(cohort, r => r.i / n - r.early * .66 + noise(r.i, 47) * .45);
        } else if (anchor && seed.isSelfScout && j === 0) {
          order = rank(cohort, r => Number(r.r.buy === BUY_STATES[1]) + noise(r.i, 8));
        }
        if (anchor && index === 0 && row.ability === "Trapwire" && row.callout === "A Tree / Door") {
          order = cohort.filter(r => !mainTrap.has(r.i));
        }
        const placed = order.slice(0, row.count);
        if (j === 0) mainTrap = new Set(placed.map(r => r.i));
        utilityEvents.push({ ...row, hits: toHits(placed, row, j), basis: "Calibration placement" });
      }
      if (anchor) {
        for (const present of [true, false]) {
          const group = cohort.filter(r => mainTrap.has(r.i) === present);
          const wins = Math.round(group.length * (present ? .61 : .46));
          rank(group, r => noise(r.i, 331 + index)).forEach(({r}, i) => { r.won = i < wins; });
        }
      }
      const byWeapon = new Map();
      for (const [j, row] of sniper.entries()) {
        const isOutlaw = row.weapon === "Outlaw";
        const start = { player: row.player, agent: row.agent, weapon: row.weapon, start: ["Operator","Outlaw"].includes(row.weapon) };
        if (!byWeapon.has(row.weapon)) {
          const eligible = cohort.filter(r => ![BUY_STATES[0], BUY_STATES[1]].includes(r.r.buy)
            && !r.r.holders.some(h=>h.player===row.player && h.start && start.start));
          const ranked = rank(eligible, r => noise(r.i, (isOutlaw ? 425 : 123) + index) +
            (isOutlaw ? .8 : .4) * Number(r.r.buy === BUY_STATES[isOutlaw ? 2 : 3]) -
            (r.r.holders.length ? .8 : 0));
          const size = isOutlaw ? Math.max(row.count, Math.round(n * .24)) : row.rounds;
          // The reference Ascent window includes three dual-sniper rounds.
          const group = anchor && index===0 && isOutlaw
            ? [...ranked.filter(r=>!r.r.holders.length).slice(0,size-3), ...ranked.filter(r=>r.r.holders.length).slice(0,3)]
            : ranked.slice(0, size);
          byWeapon.set(row.weapon, group);
          group.forEach(({r}) => r.holders.push(start));
        }
        const group = byWeapon.get(row.weapon);
        const rotated = !group[0].r.holders.some(h => h.weapon === row.weapon && h.player === row.player);
        const ranked = rank(group, r => {
          if (anchor && index === 0 && row.angleStyle === "aggressive") return r.early * 2 - r.i / n + noise(r.i,j) * .32;
          if (isOutlaw) return Number(r.r.buy === BUY_STATES[2]) + noise(r.i,900);
          return noise(r.i, j + 130) + (rotated ? r.i / n : 0);
        });
        const observed = ranked.slice(0, row.count);
        if (rotated) observed.forEach(({r}) => r.holders.push(start));
        sniperEvents.push({ ...row, hits: toHits(observed, row, j), basis: "Calibration angle" });
      }
    }
    gameOffset += gameCount;
  }
  return makeDossier({ ...seed, utilityEvents, sniperEvents, roundData }, "synthetic");
}

export const BENCHMARK_VAL_DOSSIERS = SEEDS.map(calibrate);
export const SAMPLE_VAL_GRID_PACK = calibrate(SAMPLE_SEED, 4);
