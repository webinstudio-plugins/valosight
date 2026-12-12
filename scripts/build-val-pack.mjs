#!/usr/bin/env node
// Local-only GRID connector. Stream the feed and free each supplement index
// before reading the next series. Raw compressed data is never written out.
import fs from "node:fs";
import process from "node:process";
import path from "node:path";
import zlib from "node:zlib";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import readline from "node:readline";
import { createValGridStreamParser } from "../docs/lib/val-grid-parser.js";
import { exportDossier } from "../docs/lib/dossier.js";
import { canonical } from "../docs/lib/integrity.js";

process.env.CUDA_VISIBLE_DEVICES = "";
const root = fileURLToPath(new URL("../",import.meta.url));
const args = process.argv.slice(2);
function option(flag, fallback = "") {
  const i = args.indexOf(flag);
  if (i < 0) return fallback;
  if (!args[i+1] || args[i+1].startsWith("--")) throw new Error(`Missing value for ${flag}.`);
  return args[i+1].trim();
}

function findFeed(directory, name) {
  const plain = path.join(directory,name + ".jsonl");
  return [plain + ".zst",plain].find(file => fs.existsSync(file));
}

async function streamFile(file, parser, supplement) {
  const compressed = file.endsWith(".zst");
  if (compressed && !zlib.createZstdDecompress) throw new Error("Use a Node version with zstd support (tested on Node 24) or supply plain JSONL.");
  const transforms = compressed ? [zlib.createZstdDecompress()] : [];
  await pipeline(fs.createReadStream(file), ...transforms, async input => {
    const lines = readline.createInterface({ input, crlfDelay:Infinity });
    for await (const line of lines) parser.parseLine(line,supplement);
  });
}

async function discover(csv, team, limit) {
  if (!fs.existsSync(csv)) throw new Error("Missing val/series.csv. Check STL_DATA_DIR or specify --series.");
  const ids = new Set();
  const input = fs.createReadStream(csv,"utf8");
  try {
    for await (const line of readline.createInterface({input,crlfDelay:Infinity})) {
      const id = line.split(",")[0]?.trim().replaceAll('"',"");
      if (/^\d+$/.test(id) && line.toLowerCase().includes(team.toLowerCase())) ids.add(id);
      if (ids.size >= limit) break;
    }
  } finally { input.destroy(); }
  return [...ids];
}

async function main() {
  const dir = path.resolve(process.env.STL_DATA_DIR || "./stl-hackathon-2026-grid-starter");
  const series = option("--series"), team = option("--team");
  if ((!series && !team) || args.includes("--help")) {
    console.log('Set STL_DATA_DIR to the starter directory, then run npm run import:grid -- --team "Cloud9" --limit 3 [--series 123,456] [--out data-local/report.json]');
    return;
  }
  const limit = Number(option("--limit","5"));
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error("--limit must be a positive integer.");
  const out = path.resolve(option("--out","./data-local/val-grid-dossier.json"));
  const rel = path.relative(root,out);
  if (!out.endsWith(".json") || path.isAbsolute(rel) || /^(\.\.|docs|\.git|\.idea|assets|test|scripts)([\\/]|$)/i.test(rel)
    || rel === "package.json") throw new Error("Write a local JSON file outside published and source directories, e.g. data-local/report.json.");
  const ids = series ? [...new Set(series.split(",").map(s=>s.trim()))] : await discover(path.join(dir,"val","series.csv"),team,limit);
  if (!ids.length || !ids.every(id=>typeof id==="string" && /^\d+$/.test(id))) throw new Error("No matching numeric VALORANT series IDs.");
  const parser = createValGridStreamParser();
  let total = 0;
  for (const id of ids) {
    const feed = findFeed(path.join(dir,"val"),`events_${id}_grid`);
    if (!feed) {
      if (series) throw new Error(`Missing val/events_${id}_grid.jsonl[.zst].`);
      continue;
    }
    parser.beginSeries();
    const supplements = findFeed(path.join(dir,"val-ability-supplements"),id);
    if (supplements) await streamFile(supplements,parser,true);
    await streamFile(feed,parser,false);
    total++;
  }
  if (!total) throw new Error("No usable GRID feeds found. Check STL_DATA_DIR.");
  const d = parser.finalize(team);
  const payload = exportDossier(d);
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.writeFileSync(out,canonical(payload) + "\n","utf8");
  console.log(`${d.sourceLabel} · ${d.teamName} · ${total} series · ${d.roundsAnalyzed} rounds · ${d.utilityEvents.length} utility clusters · ${d.sniperEvents.length} angles`);
  console.log(`${d.diagnostics.joined}/${d.diagnostics.supplements} supplement joins · ${d.diagnostics.malformed} malformed · ${d.diagnostics.invalid} invalid · ${d.diagnostics.outOfBounds} outside map`);
  console.log(`Dataset SHA-256 ${d.datasetDigest}\nExport SHA-256  ${payload.checksum}\nSaved ${rel}`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
