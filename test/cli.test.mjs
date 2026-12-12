import test from "node:test";
import process from "node:process";
import { Buffer } from "node:buffer";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fixture } from "../scripts/fixtures.mjs";
import { parseValGridOrMatchJson } from "../docs/lib/val-grid-parser.js";
import { verify } from "../docs/lib/integrity.js";

const local=path.resolve(".local");
fs.mkdirSync(local,{recursive:true});
const dir=fs.mkdtempSync(path.join(local,"test-ingestion-"));
const out=path.join(dir,"dossier.json");
test.after(()=>{
  if (path.dirname(dir)===local && path.basename(dir).startsWith("test-ingestion-")) fs.rmSync(dir,{recursive:true,force:true});
});
function run(...args) {
  return spawnSync(process.execPath,["scripts/build-val-pack.mjs","--out",out,...args],
    {env:{...process.env,CUDA_VISIBLE_DEVICES:"",STL_DATA_DIR:dir},encoding:"utf8",timeout:15000,windowsHide:true});
}
const plain=fixture();
fs.mkdirSync(path.join(dir,"val"));
fs.mkdirSync(path.join(dir,"val-ability-supplements"));
fs.writeFileSync(path.join(dir,"val","series.csv"),'seriesId,teams\n"111","Test Club, other"\n222,Test Club\n');
function save(id,compressed=false) {
  const {feed,supp}=fixture(id);
  const write=(file,data)=>fs.writeFileSync(file+(compressed?".zst":""),compressed?zlib.zstdCompressSync(Buffer.from(data)):data);
  write(path.join(dir,"val",`events_${id}_grid.jsonl`),feed+"\ninvalid JSON\n");
  write(path.join(dir,"val-ability-supplements",id+".jsonl"),supp);
}
save(111);
save(222);
test("streaming CLI preserves official layout and matches the browser digest", ()=>{
  const r=run("--series","111","--team","Test Club");
  assert.equal(r.status,0,r.stderr);
  const d=JSON.parse(fs.readFileSync(out,"utf8"));
  assert.equal(d.diagnostics.malformed,1);
  assert.equal(d.diagnostics.joined,1);
  assert.ok(verify(d));
  assert.equal(d.datasetDigest,parseValGridOrMatchJson(plain.feed,plain.supp).datasetDigest);
  assert.match(r.stdout,/1\/1 supplement joins/);
});
test("series discovery limits CSV imports and repeated builds are byte identical", ()=>{
  let result;
  for (let i=0;i<2;i++) {
    const r=run("--team","Test Club","--limit","1");
    assert.equal(r.status,0,r.stderr);
    const bytes=fs.readFileSync(out,"utf8");
    if (result) assert.equal(result,bytes);
    result=bytes;
  }
  assert.equal(JSON.parse(result).roundsAnalyzed,1);
});
test("explicit multiple series stream separately and do not double-load repeated IDs", ()=>{
  const r=run("--series","111,222,111");
  assert.equal(r.status,0,r.stderr);
  const d=JSON.parse(fs.readFileSync(out,"utf8"));
  assert.equal(d.roundsAnalyzed,2);
  assert.equal(d.diagnostics.joined,2);
});
test("Zstandard streams decode directly with no intermediate data files", {skip:!zlib.zstdCompressSync},()=>{
  save(333,true);
  const before=fs.readdirSync(path.join(dir,"val"));
  const r=run("--series","333");
  assert.equal(r.status,0,r.stderr);
  assert.deepEqual(fs.readdirSync(path.join(dir,"val")),before);
  const d=JSON.parse(fs.readFileSync(out,"utf8"));
  assert.equal(d.diagnostics.joined,1);
  assert.equal(d.datasetDigest,parseValGridOrMatchJson(plain.feed,plain.supp).datasetDigest);
});
test("connector refuses malformed IDs, invalid limits and missing series", ()=>{
  for (const args of [["--series","../sample"],["--series","404"],["--team","Test Club","--limit","0"]]) assert.equal(run(...args).status,1);
});
test("no arguments displays the CLI contract without loading data", ()=>{
  const r=run();
  assert.equal(r.status,0);
  assert.match(r.stdout,/STL_DATA_DIR/);
});
