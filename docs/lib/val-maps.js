// Architectural 2D tactical minimap blueprints (normalized 0..1000 coordinate plane)
// for 5 official VCT / Game Changers VALORANT maps + utility priority taxonomy.

export const UTILITY_CATEGORIES = [
  { id: "placeable", label: "Placeable", priority: 1, color: "#FF4655", description: "Trapwires, Alarmbots, Vyse Walls, Chamber Trips" },
  { id: "recon", label: "Recon", priority: 2, color: "#0095FF", description: "Sova Recon Bolt, Fade Haunt, Gekko Dizzy" },
  { id: "smokes", label: "Smokes", priority: 3, color: "#8B5CF6", description: "Omen Dark Cover, Clove Ruse, Astra Stars" },
  { id: "stall", label: "Reactive Stall", priority: 4, color: "#F59E0B", description: "Nanoswarm, Razorvine, Slow Orb, Snake Bite" },
  { id: "flashes", label: "Flashes", priority: 5, color: "#10B981", description: "FLASH/drive, Flashpoint, Paranoia, Guiding Light" },
  { id: "other", label: "Other", priority: 6, color: "#92A3BA", description: "Unclassified ability casts" },
];

export const CATEGORY_MAP = new Map(UTILITY_CATEGORIES.map((c) => [c.id, c]));

export const ROUND_PHASES = [
  { id: "all", label: "All Phases" },
  { id: "0-20s", label: "0–20s Early" },
  { id: "20-40s", label: "20–40s Mid" },
  { id: "40s+", label: "40s+ Late / Post" },
  { id: "unknown", label: "Untimed" },
];

// Clean architectural tactical floorplans for SVG rendering (0..1000 x 0..1000)
export const VAL_MAPS = {
  ascent: {
    id: "ascent",
    name: "Ascent",
    sites: ["A", "B"],
    worldBounds: { minX: -5200, maxX: 7800, minY: -11500, maxY: 1600 },
    zones: [
      // Defender & Attacker spawns
      { type: "spawn-def", label: "DEF SPAWN", points: "380,60 620,60 620,165 380,165" },
      { type: "spawn-atk", label: "ATK SPAWN", points: "360,835 640,835 640,940 360,940" },
      // A Site & approaches
      { type: "site", label: "A SITE", points: "675,205 885,205 885,435 675,435" },
      { type: "lane", label: "A HEAVEN", points: "620,165 775,165 775,220 620,220" },
      { type: "lane", label: "A TREE", points: "585,260 675,260 675,380 585,380" },
      { type: "lane", label: "A MAIN", points: "755,435 885,435 885,695 755,695" },
      { type: "lane", label: "A LOBBY", points: "640,695 885,695 885,815 640,815" },
      // Mid
      { type: "mid", label: "MID COURTYARD", points: "390,340 585,340 585,675 390,675" },
      { type: "lane", label: "MID MARKET", points: "325,215 445,215 445,365 325,365" },
      { type: "lane", label: "CATWALK", points: "535,340 615,340 615,515 535,515" },
      // B Site & approaches
      { type: "site", label: "B SITE", points: "115,210 325,210 325,450 115,450" },
      { type: "lane", label: "B BOATHOUSE", points: "115,130 260,130 260,210 115,210" },
      { type: "lane", label: "B MAIN", points: "130,450 265,450 265,690 130,690" },
      { type: "lane", label: "B LOBBY", points: "130,690 360,690 360,815 130,815" },
    ],
    callouts: [
      { id: "a-site", name: "A Site Generator", x: 785, y: 315, zone: "A" },
      { id: "a-main", name: "A Main Choke", x: 820, y: 520, zone: "A" },
      { id: "a-tree", name: "A Tree / Door", x: 635, y: 325, zone: "A" },
      { id: "a-heaven", name: "A Heaven", x: 705, y: 192, zone: "A" },
      { id: "mid-market", name: "Mid Market Door", x: 382, y: 295, zone: "MID" },
      { id: "mid-cat", name: "Mid Catwalk", x: 565, y: 445, zone: "MID" },
      { id: "mid-top", name: "Top Mid Tiles", x: 485, y: 585, zone: "MID" },
      { id: "b-main", name: "B Main Choke", x: 198, y: 515, zone: "B" },
      { id: "b-lane", name: "B Lane / Switch", x: 245, y: 345, zone: "B" },
      { id: "b-site", name: "B Site Stairs", x: 175, y: 295, zone: "B" },
      { id: "b-boat", name: "B Boathouse", x: 185, y: 168, zone: "B" },
    ],
  },
  haven: {
    id: "haven",
    name: "Haven",
    sites: ["A", "B", "C"],
    worldBounds: { minX: -4800, maxX: 8200, minY: -13500, maxY: 1200 },
    zones: [
      { type: "spawn-def", label: "DEF SPAWN", points: "385,55 615,55 615,155 385,155" },
      { type: "spawn-atk", label: "ATK SPAWN", points: "365,845 635,845 635,945 365,945" },
      { type: "site", label: "A SITE", points: "700,200 895,200 895,415 700,415" },
      { type: "lane", label: "A LONG", points: "795,415 895,415 895,735 795,735" },
      { type: "lane", label: "A SHORT", points: "675,415 765,415 765,640 675,640" },
      { type: "site", label: "B SITE", points: "415,275 585,275 585,465 415,465" },
      { type: "mid", label: "MID WINDOW", points: "435,465 565,465 565,695 435,695" },
      { type: "lane", label: "GARAGE", points: "285,335 415,335 415,545 285,545" },
      { type: "site", label: "C SITE", points: "105,205 285,205 285,425 105,425" },
      { type: "lane", label: "C LONG", points: "105,425 215,425 215,740 105,740" },
      { type: "lane", label: "C LOBBY", points: "115,740 435,740 435,830 115,830" },
      { type: "lane", label: "A LOBBY", points: "565,735 885,735 885,830 565,830" },
    ],
    callouts: [
      { id: "a-site", name: "A Site Default", x: 795, y: 305, zone: "A" },
      { id: "a-long", name: "A Long Corner", x: 845, y: 545, zone: "A" },
      { id: "a-short", name: "A Short Sewers", x: 718, y: 510, zone: "A" },
      { id: "b-site", name: "B Site Pillar", x: 500, y: 365, zone: "B" },
      { id: "mid-win", name: "Mid Window", x: 500, y: 565, zone: "MID" },
      { id: "garage", name: "Garage Double Doors", x: 350, y: 440, zone: "C" },
      { id: "c-site", name: "C Site Back Plat", x: 195, y: 295, zone: "C" },
      { id: "c-long", name: "C Long Cubby", x: 160, y: 555, zone: "C" },
    ],
  },
  split: {
    id: "split",
    name: "Split",
    sites: ["A", "B"],
    worldBounds: { minX: -4000, maxX: 8500, minY: -10200, maxY: 1800 },
    zones: [
      { type: "spawn-def", label: "DEF SPAWN", points: "385,55 615,55 615,155 385,155" },
      { type: "spawn-atk", label: "ATK SPAWN", points: "365,845 635,845 635,945 365,945" },
      { type: "site", label: "A SITE", points: "675,200 885,200 885,435 675,435" },
      { type: "lane", label: "A RAMPS", points: "590,340 675,340 675,545 590,545" },
      { type: "lane", label: "A MAIN", points: "745,435 885,435 885,710 745,710" },
      { type: "mid", label: "MID VENTS / MAIL", points: "390,260 590,260 590,620 390,620" },
      { type: "site", label: "B SITE", points: "115,205 320,205 320,445 115,445" },
      { type: "lane", label: "B HEAVEN", points: "260,180 390,180 390,305 260,305" },
      { type: "lane", label: "B GARAGE", points: "125,445 270,445 270,695 125,695" },
      { type: "lane", label: "MID SEWER", points: "410,620 745,620 745,780 410,780" },
    ],
    callouts: [
      { id: "a-site", name: "A Site Screens", x: 785, y: 295, zone: "A" },
      { id: "a-ramps", name: "A Ramps", x: 635, y: 445, zone: "A" },
      { id: "a-main", name: "A Main Barrier", x: 815, y: 545, zone: "A" },
      { id: "mid-mail", name: "Mid Mailroom", x: 445, y: 365, zone: "MID" },
      { id: "mid-vent", name: "Mid Vents", x: 540, y: 350, zone: "MID" },
      { id: "b-site", name: "B Site Pillar", x: 210, y: 325, zone: "B" },
      { id: "b-heaven", name: "B Heaven", x: 325, y: 235, zone: "B" },
      { id: "b-garage", name: "B Main Garage", x: 198, y: 535, zone: "B" },
    ],
  },
  bind: {
    id: "bind",
    name: "Bind",
    sites: ["A", "B"],
    worldBounds: { minX: -2000, maxX: 14500, minY: -8200, maxY: 6500 },
    zones: [
      { type: "spawn-def", label: "DEF SPAWN", points: "385,60 615,60 615,165 385,165" },
      { type: "spawn-atk", label: "ATK SPAWN", points: "360,835 640,835 640,940 360,940" },
      { type: "site", label: "A SITE", points: "645,220 885,220 885,470 645,470" },
      { type: "lane", label: "A BATHS", points: "785,470 895,470 895,720 785,720" },
      { type: "lane", label: "A SHORT / LAMPS", points: "565,435 725,435 725,690 565,690" },
      { type: "site", label: "B SITE", points: "115,215 355,215 355,455 115,455" },
      { type: "lane", label: "B HOOKAH", points: "275,455 415,455 415,665 275,665" },
      { type: "lane", label: "B LONG", points: "115,455 225,455 225,740 115,740" },
      { type: "mid", label: "TELEPORTER LANE", points: "390,260 565,260 565,540 390,540" },
    ],
    callouts: [
      { id: "a-lamps", name: "A Lamps (U-Hall)", x: 645, y: 495, zone: "A" },
      { id: "a-site", name: "A Site Truck", x: 755, y: 345, zone: "A" },
      { id: "a-baths", name: "A Showers (Baths)", x: 840, y: 565, zone: "A" },
      { id: "b-hookah", name: "B Hookah Window", x: 345, y: 530, zone: "B" },
      { id: "b-long", name: "B Long Garden", x: 170, y: 560, zone: "B" },
      { id: "b-site", name: "B Site Elbow", x: 225, y: 315, zone: "B" },
    ],
  },
  lotus: {
    id: "lotus",
    name: "Lotus",
    sites: ["A", "B", "C"],
    worldBounds: { minX: -2500, maxX: 12000, minY: -7800, maxY: 6200 },
    zones: [
      { type: "spawn-def", label: "DEF SPAWN", points: "385,55 615,55 615,155 385,155" },
      { type: "spawn-atk", label: "ATK SPAWN", points: "365,845 635,845 635,945 365,945" },
      { type: "site", label: "A SITE", points: "690,205 890,205 890,425 690,425" },
      { type: "lane", label: "A RUBBLE", points: "750,425 890,425 890,715 750,715" },
      { type: "lane", label: "A TREE", points: "595,335 700,335 700,535 595,535" },
      { type: "site", label: "B SITE", points: "410,285 590,285 590,480 410,480" },
      { type: "mid", label: "B PILLARS", points: "435,480 565,480 565,710 435,710" },
      { type: "site", label: "C SITE", points: "110,205 295,205 295,435 110,435" },
      { type: "lane", label: "C MOUND", points: "110,435 245,435 245,715 110,715" },
    ],
    callouts: [
      { id: "a-rubble", name: "A Rubble Door", x: 820, y: 540, zone: "A" },
      { id: "a-tree", name: "A Tree Connector", x: 648, y: 425, zone: "A" },
      { id: "a-site", name: "A Site Stairs", x: 785, y: 300, zone: "A" },
      { id: "b-site", name: "B Site Upper", x: 500, y: 375, zone: "B" },
      { id: "c-mound", name: "C Mound Choke", x: 178, y: 545, zone: "C" },
      { id: "c-site", name: "C Site Waterfall", x: 195, y: 310, zone: "C" },
    ],
  },
};

export const MAP_LIST = Object.values(VAL_MAPS);

export function classifyPhase(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "unknown";
  return seconds < 20 ? "0-20s" : seconds < 40 ? "20-40s" : "40s+";
}

const finitePair = point => Number.isFinite(point?.x) && Number.isFinite(point?.y);
export const validBounds = bounds => finitePair(bounds?.min) && finitePair(bounds?.max)
  && bounds.min.x < bounds.max.x && bounds.min.y < bounds.max.y;

// Imports must pass a range check before the compatibility projector clamps.
export function projectPosition(mapId, pos, bounds) {
  if (!Object.hasOwn(VAL_MAPS, mapId) || !finitePair(pos)) return null;
  if (pos.normalized === true) {
    return Math.min(pos.x, pos.y) >= 0 && Math.max(pos.x, pos.y) <= 1000 ? { x: pos.x, y: pos.y } : null;
  }
  if (bounds != null && !validBounds(bounds)) return null;
  const { minX, minY, maxX, maxY } = VAL_MAPS[mapId].worldBounds;
  const { min, max } = bounds || { min: { x: minX, y: minY }, max: { x: maxX, y: maxY } };
  if (pos.x < min.x || pos.y < min.y || pos.x > max.x || pos.y > max.y) return null;
  return worldToMapNormalized(mapId, pos.x, pos.y, bounds);
}

/**
 * Projects raw VALORANT / GRID world (x, y) coordinates into normalized 0..1000 map space.
 * Accepts optional official GRID game.map.bounds ({ min: { x, y }, max: { x, y } }) for exact calibration.
 */
export function worldToMapNormalized(mapId, worldX, worldY, gridBounds = null) {
  const m = VAL_MAPS[String(mapId || "ascent").toLowerCase()] || VAL_MAPS.ascent;
  const b =
    validBounds(gridBounds)
      ? {
          minX: Number(gridBounds.min.x),
          maxX: Number(gridBounds.max.x),
          minY: Number(gridBounds.min.y),
          maxY: Number(gridBounds.max.y),
        }
      : m.worldBounds;
  const nx = ((Number(worldX) - b.minX) / Math.max(1, b.maxX - b.minX)) * 840 + 80;
  const ny = ((Number(worldY) - b.minY) / Math.max(1, b.maxY - b.minY)) * 840 + 80;
  return {
    x: Math.round(Math.min(930, Math.max(70, nx))),
    y: Math.round(Math.min(930, Math.max(70, ny))),
  };
}

/**
 * Finds the nearest named map callout for a normalized (x, y) coordinate.
 */
export function resolveNearestCallout(mapId, x, y) {
  const m = VAL_MAPS[String(mapId || "ascent").toLowerCase()] || VAL_MAPS.ascent;
  let best = m.callouts[0];
  let bestDist = Infinity;
  for (const c of m.callouts) {
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best || { id: "unknown", name: "Site Zone", zone: "MID", x, y };
}
