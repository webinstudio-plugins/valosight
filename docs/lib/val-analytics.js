// Deterministic VALORANT & Game Changers Tactical Scouting Engine:
// - Utility Placement Heatmap Aggregator (Placeable priority -> Recon -> Smokes -> Stall -> Flashes)
// - Operator & Outlaw Tendency / Sniper Angle Profiler (0-20s aggressive vs 20-40s passive splits)
// - Automated Coach-Readable Tactical Evidence Statements & Cloud9 Anti-Strat / Self-Scout Engine.

import { CATEGORY_MAP, VAL_MAPS } from "./val-maps.js";

export const BENCHMARK_VAL_DOSSIERS = [
  {
    id: "sentinels-vct",
    teamName: "Sentinels",
    shortName: "SEN",
    league: "VCT Americas",
    isSelfScout: false,
    matchesAnalyzed: 14,
    roundsAnalyzed: 294,
    sourceLabel: "Structured VCT Americas Benchmark Pack (GRID + Supplement Schema)",
    utilityEvents: [
      // ASCENT — Defense Placeables (Priority 1)
      { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Cypher", player: "johnqt", ability: "Trapwire", category: "placeable", x: 198, y: 505, callout: "B Main Choke", count: 44, rounds: 62 },
      { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Cypher", player: "johnqt", ability: "Trapwire", category: "placeable", x: 252, y: 350, callout: "B Lane / Switch", count: 38, rounds: 62 },
      { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Cypher", player: "johnqt", ability: "Cyber Cage", category: "smokes", x: 204, y: 468, callout: "B Main Choke", count: 41, rounds: 62 },
      { map: "ascent", side: "defense", roundPhase: "20-40s", agent: "Killjoy", player: "johnqt", ability: "Alarmbot", category: "placeable", x: 382, y: 300, callout: "Mid Market Door", count: 29, rounds: 62 },
      { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Sova", player: "N4RRATE", ability: "Recon Bolt", category: "recon", x: 822, y: 530, callout: "A Main Choke", count: 47, rounds: 62 },
      { map: "ascent", side: "defense", roundPhase: "20-40s", agent: "Sova", player: "N4RRATE", ability: "Recon Bolt", category: "recon", x: 488, y: 565, callout: "Top Mid Tiles", count: 31, rounds: 62 },
      { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Omen", player: "bang", ability: "Dark Cover", category: "smokes", x: 816, y: 465, callout: "A Main Choke", count: 52, rounds: 62 },
      { map: "ascent", side: "defense", roundPhase: "20-40s", agent: "Omen", player: "bang", ability: "Paranoia", category: "flashes", x: 635, y: 332, callout: "A Tree / Door", count: 26, rounds: 62 },
      { map: "ascent", side: "defense", roundPhase: "40s+", agent: "Killjoy", player: "johnqt", ability: "Nanoswarm", category: "stall", x: 785, y: 318, callout: "A Site Generator", count: 24, rounds: 62 },
      // ASCENT — Attack
      { map: "ascent", side: "attack", roundPhase: "0-20s", agent: "Cypher", player: "johnqt", ability: "Trapwire", category: "placeable", x: 485, y: 690, callout: "Top Mid Tiles", count: 39, rounds: 58 },
      { map: "ascent", side: "attack", roundPhase: "20-40s", agent: "Sova", player: "N4RRATE", ability: "Recon Bolt", category: "recon", x: 785, y: 295, callout: "A Site Generator", count: 36, rounds: 58 },
      { map: "ascent", side: "attack", roundPhase: "20-40s", agent: "Omen", player: "bang", ability: "Dark Cover", category: "smokes", x: 705, y: 198, callout: "A Heaven", count: 43, rounds: 58 },
      { map: "ascent", side: "attack", roundPhase: "40s+", agent: "Omen", player: "bang", ability: "Paranoia", category: "flashes", x: 632, y: 318, callout: "A Tree / Door", count: 22, rounds: 58 },
      // HAVEN
      { map: "haven", side: "defense", roundPhase: "0-20s", agent: "Cypher", player: "johnqt", ability: "Trapwire", category: "placeable", x: 350, y: 445, callout: "Garage Double Doors", count: 38, rounds: 50 },
      { map: "haven", side: "defense", roundPhase: "0-20s", agent: "Cypher", player: "johnqt", ability: "Trapwire", category: "placeable", x: 162, y: 530, callout: "C Long Cubby", count: 32, rounds: 50 },
      { map: "haven", side: "defense", roundPhase: "0-20s", agent: "Sova", player: "N4RRATE", ability: "Recon Bolt", category: "recon", x: 842, y: 540, callout: "A Long Corner", count: 35, rounds: 50 },
      { map: "haven", side: "defense", roundPhase: "20-40s", agent: "Omen", player: "bang", ability: "Dark Cover", category: "smokes", x: 500, y: 545, callout: "Mid Window", count: 34, rounds: 50 },
      // SPLIT
      { map: "split", side: "defense", roundPhase: "0-20s", agent: "Vyse", player: "johnqt", ability: "Shear Wall", category: "placeable", x: 198, y: 522, callout: "B Main Garage", count: 33, rounds: 46 },
      { map: "split", side: "defense", roundPhase: "0-20s", agent: "Cypher", player: "johnqt", ability: "Trapwire", category: "placeable", x: 814, y: 530, callout: "A Main Barrier", count: 29, rounds: 46 },
      { map: "split", side: "defense", roundPhase: "20-40s", agent: "Vyse", player: "johnqt", ability: "Razorvine", category: "stall", x: 215, y: 355, callout: "B Site Pillar", count: 27, rounds: 46 },
      // BIND & LOTUS
      { map: "bind", side: "defense", roundPhase: "0-20s", agent: "Cypher", player: "johnqt", ability: "Trapwire", category: "placeable", x: 345, y: 525, callout: "B Hookah Window", count: 30, rounds: 42 },
      { map: "bind", side: "defense", roundPhase: "20-40s", agent: "Fade", player: "N4RRATE", ability: "Haunt", category: "recon", x: 840, y: 550, callout: "A Showers (Baths)", count: 28, rounds: 42 },
      { map: "lotus", side: "defense", roundPhase: "0-20s", agent: "Vyse", player: "johnqt", ability: "Shear Wall", category: "placeable", x: 178, y: 540, callout: "C Mound Choke", count: 26, rounds: 36 },
      { map: "lotus", side: "defense", roundPhase: "0-20s", agent: "Fade", player: "N4RRATE", ability: "Haunt", category: "recon", x: 820, y: 535, callout: "A Rubble Door", count: 29, rounds: 36 },
    ],
    sniperEvents: [
      { map: "ascent", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Jett", player: "zekken", x: 805, y: 425, dx: 15, dy: 115, callout: "A Main Choke", angleStyle: "aggressive", count: 24, rounds: 30, buyRatePct: 48.4 },
      { map: "ascent", side: "defense", roundPhase: "20-40s", weapon: "Operator", agent: "Jett", player: "zekken", x: 705, y: 198, dx: 65, dy: 95, callout: "A Heaven", angleStyle: "passive", count: 19, rounds: 30, buyRatePct: 48.4 },
      { map: "ascent", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Jett", player: "zekken", x: 545, y: 365, dx: -45, dy: 120, callout: "Mid Catwalk", angleStyle: "aggressive", count: 14, rounds: 30, buyRatePct: 48.4 },
      { map: "ascent", side: "defense", roundPhase: "20-40s", weapon: "Outlaw", agent: "Cypher", player: "johnqt", x: 185, y: 185, dx: 15, dy: 125, callout: "B Boathouse", angleStyle: "passive", count: 11, rounds: 30, buyRatePct: 24.0 },
      { map: "ascent", side: "attack", roundPhase: "0-20s", weapon: "Operator", agent: "Jett", player: "zekken", x: 485, y: 635, dx: -20, dy: -130, callout: "Top Mid Tiles", angleStyle: "aggressive", count: 10, rounds: 24, buyRatePct: 33.3 },
      { map: "haven", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Jett", player: "zekken", x: 158, y: 420, dx: 2, dy: 135, callout: "C Long Cubby", angleStyle: "aggressive", count: 18, rounds: 24, buyRatePct: 52.0 },
      { map: "haven", side: "defense", roundPhase: "20-40s", weapon: "Operator", agent: "Jett", player: "zekken", x: 795, y: 270, dx: 35, dy: 130, callout: "A Site Default", angleStyle: "passive", count: 14, rounds: 24, buyRatePct: 52.0 },
      { map: "split", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Jett", player: "zekken", x: 632, y: 410, dx: 25, dy: 115, callout: "A Ramps", angleStyle: "aggressive", count: 15, rounds: 22, buyRatePct: 45.5 },
      { map: "bind", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Chamber", player: "Zellsis", x: 170, y: 445, dx: 0, dy: 130, callout: "B Long Garden", angleStyle: "aggressive", count: 14, rounds: 20, buyRatePct: 47.0 },
      { map: "lotus", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Neon", player: "zekken", x: 818, y: 430, dx: 5, dy: 120, callout: "A Rubble Door", angleStyle: "aggressive", count: 13, rounds: 18, buyRatePct: 44.4 },
    ],
  },
  {
    id: "g2-vct",
    teamName: "G2 Esports",
    shortName: "G2",
    league: "VCT Americas",
    isSelfScout: false,
    matchesAnalyzed: 16,
    roundsAnalyzed: 336,
    sourceLabel: "Structured VCT Americas Benchmark Pack (GRID + Supplement Schema)",
    utilityEvents: [
      { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Killjoy", player: "leaf", ability: "Alarmbot", category: "placeable", x: 382, y: 295, callout: "Mid Market Door", count: 51, rounds: 68 },
      { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Killjoy", player: "leaf", ability: "Turret", category: "placeable", x: 245, y: 318, callout: "B Lane / Switch", count: 55, rounds: 68 },
      { map: "ascent", side: "defense", roundPhase: "20-40s", agent: "Killjoy", player: "leaf", ability: "Nanoswarm", category: "stall", x: 198, y: 485, callout: "B Main Choke", count: 43, rounds: 68 },
      { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Sova", player: "trent", ability: "Recon Bolt", category: "recon", x: 198, y: 540, callout: "B Main Choke", count: 46, rounds: 68 },
      { map: "ascent", side: "defense", roundPhase: "20-40s", agent: "Omen", player: "valyn", ability: "Dark Cover", category: "smokes", x: 565, y: 445, callout: "Mid Catwalk", count: 48, rounds: 68 },
      { map: "ascent", side: "defense", roundPhase: "20-40s", agent: "KAY/O", player: "JonahP", ability: "FLASH/drive", category: "flashes", x: 818, y: 495, callout: "A Main Choke", count: 34, rounds: 68 },
      { map: "ascent", side: "attack", roundPhase: "0-20s", agent: "Killjoy", player: "leaf", ability: "Alarmbot", category: "placeable", x: 198, y: 695, callout: "B Main Choke", count: 42, rounds: 62 },
      { map: "haven", side: "defense", roundPhase: "0-20s", agent: "Vyse", player: "leaf", ability: "Shear Wall", category: "placeable", x: 718, y: 495, callout: "A Short Sewers", count: 39, rounds: 52 },
      { map: "split", side: "defense", roundPhase: "0-20s", agent: "Cypher", player: "leaf", ability: "Trapwire", category: "placeable", x: 445, y: 365, callout: "Mid Mailroom", count: 35, rounds: 48 },
      { map: "bind", side: "defense", roundPhase: "0-20s", agent: "Vyse", player: "leaf", ability: "Arc Rose", category: "flashes", x: 645, y: 495, callout: "A Lamps (U-Hall)", count: 33, rounds: 44 },
      { map: "lotus", side: "defense", roundPhase: "0-20s", agent: "Killjoy", player: "leaf", ability: "Alarmbot", category: "placeable", x: 648, y: 425, callout: "A Tree Connector", count: 31, rounds: 40 },
    ],
    sniperEvents: [
      { map: "ascent", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Jett", player: "jawgemo", x: 705, y: 205, dx: 65, dy: 95, callout: "A Heaven", angleStyle: "passive", count: 22, rounds: 32, buyRatePct: 44.1 },
      { map: "ascent", side: "defense", roundPhase: "20-40s", weapon: "Operator", agent: "Chamber", player: "leaf", x: 635, y: 315, dx: -55, dy: 80, callout: "A Tree / Door", angleStyle: "passive", count: 16, rounds: 32, buyRatePct: 31.2 },
      { map: "ascent", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Jett", player: "jawgemo", x: 488, y: 410, dx: 0, dy: 120, callout: "Mid Catwalk", angleStyle: "aggressive", count: 12, rounds: 32, buyRatePct: 44.1 },
      { map: "haven", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Jett", player: "jawgemo", x: 842, y: 430, dx: 2, dy: 135, callout: "A Long Corner", angleStyle: "aggressive", count: 20, rounds: 26, buyRatePct: 50.0 },
      { map: "split", side: "defense", roundPhase: "20-40s", weapon: "Operator", agent: "Jett", player: "jawgemo", x: 325, y: 240, dx: -65, dy: 105, callout: "B Heaven", angleStyle: "passive", count: 15, rounds: 22, buyRatePct: 41.0 },
    ],
  },
  {
    id: "cloud9-self",
    teamName: "Cloud9 (Self-Scout)",
    shortName: "C9",
    league: "VCT Americas",
    isSelfScout: true,
    matchesAnalyzed: 15,
    roundsAnalyzed: 312,
    sourceLabel: "Cloud9 Self-Scout Telemetry Pack (GRID + Supplement Schema)",
    utilityEvents: [
      { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Cypher", player: "mitch", ability: "Trapwire", category: "placeable", x: 198, y: 492, callout: "B Main Choke", count: 52, rounds: 64 },
      { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Cypher", player: "mitch", ability: "Trapwire", category: "placeable", x: 175, y: 312, callout: "B Site Stairs", count: 35, rounds: 64 },
      { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Sova", player: "Xeppaa", ability: "Recon Bolt", category: "recon", x: 820, y: 525, callout: "A Main Choke", count: 49, rounds: 64 },
      { map: "ascent", side: "defense", roundPhase: "20-40s", agent: "Omen", player: "v1c", ability: "Dark Cover", category: "smokes", x: 816, y: 465, callout: "A Main Choke", count: 46, rounds: 64 },
      { map: "ascent", side: "defense", roundPhase: "20-40s", agent: "KAY/O", player: "neT", ability: "FLASH/drive", category: "flashes", x: 638, y: 335, callout: "A Tree / Door", count: 31, rounds: 64 },
      { map: "ascent", side: "attack", roundPhase: "0-20s", agent: "Cypher", player: "mitch", ability: "Trapwire", category: "placeable", x: 780, y: 690, callout: "A Main Choke", count: 41, rounds: 60 },
      { map: "haven", side: "defense", roundPhase: "0-20s", agent: "Cypher", player: "mitch", ability: "Trapwire", category: "placeable", x: 350, y: 438, callout: "Garage Double Doors", count: 44, rounds: 54 },
      { map: "split", side: "defense", roundPhase: "0-20s", agent: "Cypher", player: "mitch", ability: "Trapwire", category: "placeable", x: 198, y: 528, callout: "B Main Garage", count: 37, rounds: 46 },
    ],
    sniperEvents: [
      { map: "ascent", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Jett", player: "OXY", x: 815, y: 440, dx: 8, dy: 120, callout: "A Main Choke", angleStyle: "aggressive", count: 27, rounds: 32, buyRatePct: 54.7 },
      { map: "ascent", side: "defense", roundPhase: "20-40s", weapon: "Operator", agent: "Jett", player: "OXY", x: 705, y: 198, dx: 65, dy: 95, callout: "A Heaven", angleStyle: "passive", count: 13, rounds: 32, buyRatePct: 54.7 },
      { map: "ascent", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Jett", player: "OXY", x: 565, y: 405, dx: -45, dy: 115, callout: "Mid Catwalk", angleStyle: "aggressive", count: 16, rounds: 32, buyRatePct: 54.7 },
      { map: "haven", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Jett", player: "OXY", x: 160, y: 425, dx: 2, dy: 135, callout: "C Long Cubby", angleStyle: "aggressive", count: 21, rounds: 26, buyRatePct: 56.0 },
    ],
  },
  {
    id: "cloud9-gc",
    teamName: "Cloud9 Game Changers (Self-Scout)",
    shortName: "C9GC",
    league: "VCT Game Changers NA",
    isSelfScout: true,
    matchesAnalyzed: 12,
    roundsAnalyzed: 256,
    sourceLabel: "Cloud9 Game Changers Self-Scout Pack (GRID + Supplement Schema)",
    utilityEvents: [
      { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Killjoy", player: "C9GC Sentinel", ability: "Alarmbot", category: "placeable", x: 382, y: 298, callout: "Mid Market Door", count: 38, rounds: 52 },
      { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Killjoy", player: "C9GC Sentinel", ability: "Turret", category: "placeable", x: 185, y: 268, callout: "B Site Stairs", count: 40, rounds: 52 },
      { map: "ascent", side: "defense", roundPhase: "20-40s", agent: "Killjoy", player: "C9GC Sentinel", ability: "Nanoswarm", category: "stall", x: 198, y: 498, callout: "B Main Choke", count: 33, rounds: 52 },
      { map: "ascent", side: "defense", roundPhase: "0-20s", agent: "Sova", player: "C9GC Initiator", ability: "Recon Bolt", category: "recon", x: 822, y: 522, callout: "A Main Choke", count: 36, rounds: 52 },
      { map: "haven", side: "defense", roundPhase: "0-20s", agent: "Cypher", player: "C9GC Sentinel", ability: "Trapwire", category: "placeable", x: 160, y: 545, callout: "C Long Cubby", count: 34, rounds: 46 },
      { map: "split", side: "defense", roundPhase: "0-20s", agent: "Vyse", player: "C9GC Sentinel", ability: "Shear Wall", category: "placeable", x: 814, y: 530, callout: "A Main Barrier", count: 30, rounds: 42 },
    ],
    sniperEvents: [
      { map: "ascent", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Jett", player: "C9GC Duelist", x: 812, y: 432, dx: 12, dy: 118, callout: "A Main Choke", angleStyle: "aggressive", count: 19, rounds: 26, buyRatePct: 46.2 },
      { map: "ascent", side: "defense", roundPhase: "20-40s", weapon: "Operator", agent: "Chamber", player: "C9GC Flex", x: 705, y: 200, dx: 60, dy: 90, callout: "A Heaven", angleStyle: "passive", count: 14, rounds: 26, buyRatePct: 28.0 },
      { map: "haven", side: "defense", roundPhase: "0-20s", weapon: "Operator", agent: "Jett", player: "C9GC Duelist", x: 845, y: 432, dx: 0, dy: 130, callout: "A Long Corner", angleStyle: "aggressive", count: 17, rounds: 22, buyRatePct: 48.0 },
    ],
  },
];

export function filterUtilityEvents(dossier, filters = {}) {
  const {
    map = "ascent",
    side = "defense",
    roundPhase = "all",
    category = "all",
    agent = "all",
  } = filters;

  const events = (dossier?.utilityEvents || []).filter((e) => {
    if (map !== "all" && e.map !== map) return false;
    if (side !== "all" && e.side !== side) return false;
    if (roundPhase !== "all" && e.roundPhase !== roundPhase) return false;
    if (category !== "all" && e.category !== category) return false;
    if (agent !== "all" && e.agent !== agent) return false;
    return true;
  });

  // Sort by Placeable priority first, then frequency rate
  const enriched = events
    .map((e) => {
      const pct = e.rounds > 0 ? Math.round((e.count / e.rounds) * 100) : 0;
      const cat = CATEGORY_MAP.get(e.category) || { priority: 9, color: "#0095FF", label: e.category };
      return {
        ...e,
        pct,
        intensity: Math.min(1, Math.max(0.2, pct / 85)),
        categoryLabel: cat.label,
        color: cat.color,
        priority: cat.priority,
        evidenceText: `${e.count}/${e.rounds} rounds (${pct}%)`,
      };
    })
    .sort((a, b) => b.pct - a.pct || a.priority - b.priority);

  const totalPlacements = enriched.reduce((s, e) => s + e.count, 0);
  const sampleRounds = enriched.length ? Math.max(...enriched.map((e) => e.rounds)) : 0;

  return {
    events: enriched,
    totalPlacements,
    sampleRounds,
    topHotspot: enriched[0] || null,
  };
}

export function analyzeOperatorProfile(dossier, filters = {}) {
  const { map = "ascent", side = "defense", weapon = "all" } = filters;
  const rows = (dossier?.sniperEvents || []).filter((e) => {
    if (map !== "all" && e.map !== map) return false;
    if (side !== "all" && e.side !== side) return false;
    if (weapon !== "all" && e.weapon !== weapon) return false;
    return true;
  });

  const enriched = rows
    .map((r) => {
      const pct = r.rounds > 0 ? Math.round((r.count / r.rounds) * 100) : 0;
      return { ...r, pct, evidenceText: `${r.count}/${r.rounds} op rounds (${pct}%)` };
    })
    .sort((a, b) => b.pct - a.pct);

  // Early (0-20s) aggressive vs Mid (20-40s) passive split
  const early = enriched.filter((r) => r.roundPhase === "0-20s");
  const mid = enriched.filter((r) => r.roundPhase === "20-40s");
  const earlyAggCount = early.filter((r) => r.angleStyle === "aggressive").reduce((s, r) => s + r.count, 0);
  const earlyTotal = early.reduce((s, r) => s + r.count, 0);
  const midPassCount = mid.filter((r) => r.angleStyle === "passive").reduce((s, r) => s + r.count, 0);
  const midTotal = mid.reduce((s, r) => s + r.count, 0);

  const earlyAggressivePct = earlyTotal > 0 ? Math.round((earlyAggCount / earlyTotal) * 100) : 0;
  const midPassivePct = midTotal > 0 ? Math.round((midPassCount / midTotal) * 100) : 0;

  // Possession by player/agent (detects multi-holder shift!)
  const holdersMap = new Map();
  for (const r of enriched) {
    const key = `${r.player}__${r.agent}__${r.weapon}`;
    const prev = holdersMap.get(key) || { player: r.player, agent: r.agent, weapon: r.weapon, count: 0, buyRatePct: r.buyRatePct };
    prev.count += r.count;
    holdersMap.set(key, prev);
  }
  const totalOpObs = enriched.reduce((s, r) => s + r.count, 0);
  const holders = [...holdersMap.values()]
    .map((h) => ({ ...h, sharePct: totalOpObs > 0 ? Math.round((h.count / totalOpObs) * 100) : 0 }))
    .sort((a, b) => b.count - a.count);

  const primaryHolder = holders[0] || null;
  const hasPossessionShift = holders.length >= 2 && holders[1].sharePct >= 20;

  return {
    angles: enriched,
    totalObservations: totalOpObs,
    avgBuyRatePct: primaryHolder?.buyRatePct ?? 0,
    earlyAggressivePct,
    midPassivePct,
    holders,
    primaryHolder,
    hasPossessionShift,
  };
}

/**
 * Generates direct, evidence-backed coach insights matching Cloud9 Category 1 judging criteria.
 */
export function generateTacticalInsights(dossier, filters = {}) {
  const mapName = VAL_MAPS[filters.map]?.name || "All Maps";
  const util = filterUtilityEvents(dossier, { ...filters, category: "all" });
  const op = analyzeOperatorProfile(dossier, filters);
  const insights = [];

  const topPlaceable = util.events.find((e) => e.category === "placeable") || util.events[0];
  if (topPlaceable) {
    insights.push({
      kind: "UTILITY EVIDENCE",
      badge: topPlaceable.evidenceText,
      statement: `${dossier.teamName} most often (${topPlaceable.pct}% — ${topPlaceable.count}/${topPlaceable.rounds} ${topPlaceable.side} rounds) places ${topPlaceable.agent} ${topPlaceable.ability} at ${topPlaceable.callout} on ${mapName}.`,
    });
  }

  const topEarlyOp = op.angles.find((a) => a.roundPhase === "0-20s") || op.angles[0];
  const topMidOp = op.angles.find((a) => a.roundPhase === "20-40s");
  if (topEarlyOp) {
    insights.push({
      kind: "OPERATOR TIMING",
      badge: `${topEarlyOp.weapon} · ${op.avgBuyRatePct}% buy`,
      statement: `${dossier.shortName}'s primary ${topEarlyOp.weapon} (${topEarlyOp.player} on ${topEarlyOp.agent}) holds ${topEarlyOp.angleStyle} angles at ${topEarlyOp.callout} ${topEarlyOp.pct}% (${topEarlyOp.count}/${topEarlyOp.rounds}) during 0–20s${
        topMidOp ? `, shifting to ${topMidOp.angleStyle} angles at ${topMidOp.callout} (${topMidOp.pct}%) between 20–40s.` : "."
      }`,
    });
  }

  if (op.hasPossessionShift) {
    insights.push({
      kind: "POSSESSION SHIFT",
      badge: `${op.holders.length} holders tracked`,
      statement: `Sniper economy rotates between ${op.holders[0].player} (${op.holders[0].agent}, ${op.holders[0].sharePct}% share) and ${op.holders[1].player} (${op.holders[1].agent} ${op.holders[1].weapon}, ${op.holders[1].sharePct}% share).`,
    });
  } else if (util.events[1]) {
    const second = util.events[1];
    insights.push({
      kind: "SECONDARY PATTERN",
      badge: second.evidenceText,
      statement: `Secondary setup: ${second.player} (${second.agent}) deploys ${second.ability} at ${second.callout} in ${second.pct}% of ${second.side} rounds (${second.roundPhase}).`,
    });
  }

  return insights;
}

/**
 * Generates 3 concrete Cloud9 Anti-Strat Solutions (or Self-Scout Leak Plugs for C9 / C9 GC).
 */
export function generateAntiStratBrief(dossier, filters = {}) {
  const mapName = VAL_MAPS[filters.map]?.name || "selected maps";
  const util = filterUtilityEvents(dossier, { ...filters, category: "all" });
  const op = analyzeOperatorProfile(dossier, filters);
  const isSelf = Boolean(dossier?.isSelfScout);
  const cards = [];

  const topPlaceable = util.events.find((e) => e.category === "placeable") || util.events[0];
  if (topPlaceable) {
    cards.push({
      tag: isSelf ? "SELF-SCOUT LEAK ALERT" : "CLEAR PLACEABLE TRAP",
      metric: `${topPlaceable.pct}% (${topPlaceable.count}/${topPlaceable.rounds})`,
      title: isSelf
        ? `Vary ${topPlaceable.ability} at ${topPlaceable.callout}`
        : `Break ${topPlaceable.callout} ${topPlaceable.ability} Before Hit`,
      detail: isSelf
        ? `${dossier.shortName} repeats ${topPlaceable.agent} ${topPlaceable.ability} at ${topPlaceable.callout} in ${topPlaceable.pct}% of ${topPlaceable.side} rounds on ${mapName}. Mix 30% deep-site or Mid variations to avoid pre-round Sova/KAY/O clears.`
        : `${dossier.shortName} stacks ${topPlaceable.agent} ${topPlaceable.ability} at ${topPlaceable.callout} (${topPlaceable.count}/${topPlaceable.rounds} rounds). Assign Sova Shock Dart or KAY/O ZERO/point at 0:08 to clear the trap and isolate ${topPlaceable.player}.`,
    });
  }

  const topEarlyOp = op.angles.find((a) => a.roundPhase === "0-20s") || op.angles[0];
  if (topEarlyOp) {
    cards.push({
      tag: isSelf ? "OP TIMING VARIATION" : "NEUTRALIZE EARLY OP",
      metric: `${op.earlyAggressivePct}% Early Aggro`,
      title: isSelf
        ? `Offset ${topEarlyOp.player}'s 0–20s ${topEarlyOp.callout} Peek`
        : `Deny ${topEarlyOp.player} Early Line at ${topEarlyOp.callout}`,
      detail: isSelf
        ? `${topEarlyOp.player} peeks ${topEarlyOp.callout} in ${topEarlyOp.pct}% of early Operator rounds (${topEarlyOp.count}/${topEarlyOp.rounds}). Opponents can pre-flash or jump-spot this lane — add staggered 0:18 re-peeks or B-side swaps.`
        : `${topEarlyOp.player} (${topEarlyOp.agent}) holds aggressive ${topEarlyOp.callout} sightlines in ${topEarlyOp.pct}% of 0–20s Op rounds. Open with jump-spot + early Omen smoke/flash at 0:06 to push ${dossier.shortName}'s sniper off the forward angle into passive retake.`,
    });
  }

  const recon = util.events.find((e) => e.category === "recon");
  cards.push({
    tag: isSelf ? "RECON / INFO DISCIPLINE" : "EXPLOIT INFO GAP",
    metric: recon ? `${recon.pct}% Recon Rate` : `${dossier.roundsAnalyzed} Rounds Sample`,
    title: isSelf
      ? "Stagger Early Info Utility Timings"
      : recon
      ? `Bait ${recon.callout} ${recon.ability} Then Fast-Split`
      : `Exploit Opposite-Site Rotation Timing on ${mapName}`,
    detail: recon
      ? `${recon.player} (${recon.agent}) casts ${recon.ability} onto ${recon.callout} in ${recon.pct}% (${recon.count}/${recon.rounds}) of rounds. ${
          isSelf
            ? "Delay every third dart by 10 seconds so attackers cannot time fake-breaks off your default recon."
            : "Break the dart immediately without showing presence, wait 4s for defender shift, then hit the opposite lane while recon is on 40s cooldown."
        }`
      : `Across ${dossier.roundsAnalyzed} tracked rounds, force mid-round utility burn before 0:45 to drain sentinel stall before executing.`,
  });

  return cards.slice(0, 3);
}
