#!/usr/bin/env node
/**
 * ValoSight Local Cloud9 GRID Starter Connector (Zero-Redistribution Compliant).
 * Streams official zstd-compressed (.jsonl.zst) or plain (.jsonl) GRID VALORANT feeds
 * AND val-ability-supplements directly from STL_DATA_DIR (default: ../stl-hackathon-2026-grid-starter)
 * using Node's built-in Zstandard stream decoder (zero npm install, zero disk decompression)
 * and writes a ready-to-import ValoSight JSON pack to data-local/ (gitignored).
 *
 * Usage:
 *   STL_DATA_DIR=../stl-hackathon-2026-grid-starter npm run import:grid -- --team "Cloud9" --limit 3
 *   STL_DATA_DIR=../stl-hackathon-2026-grid-starter npm run import:grid -- --series 2748750 --team "Cloud9"
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import readline from "node:readline";
import process from "node:process";
import { createValGridStreamParser } from "../docs/lib/val-grid-parser.js";

const args = process.argv.slice(2);
const getArg = (flag, def = "") => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

const dataDir = path.resolve(process.env.STL_DATA_DIR || "../stl-hackathon-2026-grid-starter");
const seriesArg = getArg("--series", "");
const teamName = getArg("--team", "");
const limit = Math.max(1, Number(getArg("--limit", "5")) || 5);
const outFile = path.resolve(getArg("--out", "./data-local/val-grid-dossier.json"));

function openJsonlLines(filePath) {
  const raw = fs.createReadStream(filePath);
  const input = filePath.endsWith(".zst") ? raw.pipe(zlib.createZstdDecompress()) : raw;
  return readline.createInterface({ input, crlfDelay: Infinity });
}

function discoverSeriesFromCsv(csvPath, teamFilter, maxCount) {
  if (!fs.existsSync(csvPath)) return [];
  const lines = fs.readFileSync(csvPath, "utf8").split(/\r?\n/).filter(Boolean);
  const matched = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (teamFilter && !line.toLowerCase().includes(teamFilter.toLowerCase())) continue;
    const id = line.split(",")[0]?.trim();
    if (id && /^\d+$/.test(id)) matched.push(id);
    if (matched.length >= maxCount) break;
  }
  return matched;
}

if (!seriesArg && !teamName) {
  console.log("ValoSight Local GRID Connector (streams .jsonl.zst directly; zero data redistribution)");
  console.log("Usage:");
  console.log("  STL_DATA_DIR=../stl-hackathon-2026-grid-starter npm run import:grid -- --team \"Cloud9\" --limit 3");
  console.log("  STL_DATA_DIR=../stl-hackathon-2026-grid-starter npm run import:grid -- --series 2748750 --team \"Cloud9\"");
  process.exit(0);
}

const ids = seriesArg
  ? seriesArg.split(",").map((s) => s.trim()).filter(Boolean)
  : discoverSeriesFromCsv(path.join(dataDir, "val", "series.csv"), teamName, limit);

if (!ids.length) {
  console.error(`No matching VALORANT series found in ${path.join(dataDir, "val", "series.csv")} for "${teamName}".`);
  process.exit(1);
}

const supplements = new Map();
const feedPaths = [];

for (const id of ids) {
  const zstFeed = path.join(dataDir, "val", `events_${id}_grid.jsonl.zst`);
  const plainFeed = path.join(dataDir, "val", `events_${id}_grid.jsonl`);
  const feedPath = fs.existsSync(zstFeed) ? zstFeed : fs.existsSync(plainFeed) ? plainFeed : "";
  if (!feedPath) {
    if (seriesArg) {
      console.error(`GRID feed file not found: ${zstFeed} (or ${plainFeed})`);
      process.exit(1);
    }
    continue;
  }
  feedPaths.push(feedPath);

  const zstSupp = path.join(dataDir, "val-ability-supplements", `${id}.jsonl.zst`);
  const plainSupp = path.join(dataDir, "val-ability-supplements", `${id}.jsonl`);
  const suppPath = fs.existsSync(zstSupp) ? zstSupp : fs.existsSync(plainSupp) ? plainSupp : "";
  if (suppPath) {
    for await (const line of openJsonlLines(suppPath)) {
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
}

if (!feedPaths.length) {
  console.error("No readable VALORANT GRID feed files found in STL_DATA_DIR.");
  process.exit(1);
}

const parser = createValGridStreamParser(supplements);
for (const fp of feedPaths) {
  for await (const line of openJsonlLines(fp)) {
    const t = line.trim();
    if (!t) continue;
    try {
      parser.processEnvelope(JSON.parse(t));
    } catch {
      // skip malformed line
    }
  }
}

const dossier = parser.finalize(teamName);
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(dossier, null, 2), "utf8");
console.log(
  `Built ValoSight GRID dossier for ${dossier.teamName} (${feedPaths.length} series, ${supplements.size} supplement joins, ${dossier.utilityEvents.length} utility clusters, ${dossier.sniperEvents.length} sniper angles) -> ${outFile}`
);
