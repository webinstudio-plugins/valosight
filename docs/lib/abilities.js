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

export function titleCase(str) {
  return String(str || "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

export function classifyAbility(rawAbility) {
  const key = String(rawAbility || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (Object.hasOwn(ABILITY_META, key)) return ABILITY_META[key];
  const nice = titleCase(rawAbility) || "Ability";
  if (/wire|bot|turret|wall|trip|trap|trademark|sensor|mesh|cam/.test(key)) return { name: nice, category: "placeable" };
  if (/recon|haunt|eye|drone|dizzy|prowler|point/.test(key)) return { name: nice, category: "recon" };
  if (/smoke|cover|cage|cloud|ruse|nebula|screen|tide/.test(key)) return { name: nice, category: "smokes" };
  if (/swarm|molly|orb|bite|vine|paint|mosh|salvo|frag|shock|seize/.test(key)) return { name: nice, category: "stall" };
  if (/flash|blind|paranoia/.test(key)) return { name: nice, category: "flashes" };
  return { name: nice, category: "other" };
}
