#!/usr/bin/env node
/**
 * Local Cloud9 GRID Starter Connector (Zero-Redistribution Compliant).
 * Reads official GRID VALORANT feeds + ability supplements from STL_DATA_DIR
 * (default: ../stl-hackathon-2026-grid-starter) and outputs a ValoSight JSON pack to data-local/.
 *
 * Usage:
 *   STL_DATA_DIR=../stl-hackathon-2026-grid-starter node scripts/build-val-pack.mjs --series 2748702 --team "Cloud9"
 */
import fs from "node:fs";
import path from "node:path";
import { parseValGridOrMatchJson } from "../docs/lib/val-grid-parser.js";

const args = process.argv.slice(2);
const getArg = (flag, def = "") => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

const dataDir = path.resolve(process.env.STL_DATA_DIR || "../stl-hackathon-2026-grid-starter");
const seriesId = getArg("--series", "");
const teamName = getArg("--team", "");
const outFile = path.resolve(getArg("--out", "./data-local/val-grid-dossier.json"));

if (!seriesId) {
  console.log("ValoSight Local GRID Connector (respects Cloud9 GRID non-redistribution license)");
  console.log("Usage: STL_DATA_DIR=../stl-hackathon-2026-grid-starter node scripts/build-val-pack.mjs --series <seriesId> [--team \"Cloud9\"]");
  console.log("Note: Decompress target .jsonl.zst with `zstd -d` locally before passing --series.");
  process.exit(0);
}

const feedPath = path.join(dataDir, "val", `events_${seriesId}_grid.jsonl`);
const suppPath = path.join(dataDir, "val-ability-supplements", `${seriesId}.jsonl`);

if (!fs.existsSync(feedPath)) {
  console.error(`Feed file not found: ${feedPath}`);
  console.error(`Decompress first: zstd -d "${feedPath}.zst"`);
  process.exit(1);
}

const feedText = fs.readFileSync(feedPath, "utf8");
const suppText = fs.existsSync(suppPath) ? fs.readFileSync(suppPath, "utf8") : "";
const dossier = parseValGridOrMatchJson(feedText, suppText, teamName);

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(dossier, null, 2), "utf8");
console.log(`Built ValoSight dossier for ${dossier.teamName}: ${dossier.utilityEvents.length} utility clusters, ${dossier.sniperEvents.length} sniper angles -> ${outFile}`);
