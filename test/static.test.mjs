import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { server } from "../scripts/chromium.mjs";

const docs=path.resolve("docs");
const read=file=>fs.readFileSync(file,"utf8");
const page=read("docs/index.html"),styles=read("docs/styles.css");
const scripts=["app.js",...fs.readdirSync("docs/lib").filter(file=>file.endsWith(".js")).map(file=>"lib/"+file)];

test("v2 remains install-free ESM with start, test, browser and GRID scripts",()=>{
  const pkg=JSON.parse(read("package.json"));
  assert.equal(pkg.version,"2.0.0");
  assert.equal(pkg.type,"module");
  assert.equal(pkg.scripts.start,"node server.js");
  assert.ok(pkg.scripts["import:grid"] && pkg.scripts["test:browser"] && pkg.scripts["screenshots"]);
  assert.equal(Object.keys({...pkg.dependencies,...pkg.devDependencies}).length,0);
});
test("static module graph is complete, reachable and portable to /valosight/",()=>{
  const visited=new Set();
  function walk(name) {
    if (visited.has(name)) return;
    visited.add(name);
    const file=path.join(docs,name);
    assert.ok(file.startsWith(docs+path.sep) && fs.statSync(file).size>0,name);
    const body=read(file);
    assert.doesNotMatch(body,/from ["']node:|https?:\/\/|XMLHttpRequest|sendBeacon\(|\bfetch\(/);
    for (const match of body.matchAll(/(?:from\s+|new URL\()["']([^"']+\.js)["']/g)) {
      assert.match(match[1],/^\.\.?\//);
      walk(path.posix.join(path.posix.dirname(name),match[1]));
    }
  }
  walk("app.js");
  assert.deepEqual([...visited].sort(),scripts.sort());
  assert.match(page,/type="module" src="\.\/app\.js"/);
  assert.match(page,/href="\.\/styles\.css"/);
  assert.doesNotMatch(page,/(?:src|href)="(?:https?:|\/)/);
});
test("font assets use valid signatures and include the OFL licenses",()=>{
  const refs=[...styles.matchAll(/url\("([^"]+)"\)/g)].map(m=>m[1]);
  assert.equal(refs.length,2);
  for (const file of refs) {
    assert.match(file,/^\.\/fonts\//);
    const data=fs.readFileSync(path.join(docs,file));
    assert.ok(data.length>50000);
    assert.equal(data.readUInt32BE(0),file.endsWith(".woff2")?0x774f4632:0x00010000);
  }
  for (const font of ["jetbrains-mono","plusjakartasans"]) assert.match(read(`docs/fonts/OFL-${font}.txt`),/SIL OPEN FONT LICENSE/);
});
test("four distinct broadcast captures and both legacy asset paths resolve to correctly sized PNGs",()=>{
  const files=["01_utility_heatmap","02_operator_profiler","03_animated_replay_antistrat","04_grid_import_match_brief"];
  const images=[...files,"03_grid_match_brief","04_mobile_utility"].map(name=>{
    const file="assets/"+name+".png";
    const png=fs.readFileSync(file);
    const mobile=name.includes("mobile");
    assert.ok(png.length>50000);
    assert.equal(png.readUInt32BE(0),0x89504e47);
    assert.equal(png.readUInt32BE(16),mobile?390:1440);
    assert.equal(png.readUInt32BE(20),mobile?844:900);
    return png;
  });
  for(let i=0;i<4;i++) for(const file of images.slice(i+1,4)) assert.ok(!images[i].equals(file));
  assert.deepEqual(images[3],images[4]);
});
test("published tree contains no source telemetry, captures, secrets or audio",()=>{
  for (const file of fs.readdirSync("docs",{recursive:true})) {
    assert.doesNotMatch(String(file),/\.jsonl|\.zst|\.env|\.mp[34]|\.mov|\.wav|\.webm|\.pem|data-local|demo_frames_2026/i);
  }
  const ignore=read(".gitignore").split(/\r?\n/);
  for (const item of ["*.zst","*.jsonl","*.mp4","*.mp3",".env",".env.*","*.key","*.pem","demo_frames_2026/","data-local/",".local/","val-ability-supplements/"]) {
    assert.ok(ignore.includes(item),item);
  }
});
test("local HTTP server handles queries, Unicode and media types with no backend endpoints",async()=>{
  const srv=await server();
  try {
    const files=["index.html","styles.css",...scripts,"AI_WORKFLOW_CASE_STUDY.md","fonts/PlusJakartaSans.ttf","fonts/JetBrainsMono.woff2"];
    const types={".html":"text/html",".css":"text/css",".js":"application/javascript",".ttf":"font/ttf",".woff2":"font/woff2",".md":"text/markdown"};
    for (const file of files) {
      const req=await fetch(srv.url+"/"+(file==="index.html"?"":file)+"?lang=한글");
      assert.equal(req.status,200,file);
      assert.equal(req.headers.get("content-type").split(";")[0],types[path.extname(file)]);
      assert.deepEqual(new Uint8Array(await req.arrayBuffer()),new Uint8Array(fs.readFileSync(path.join(docs,file))));
    }
    for (const url of ["/server.js","/package.json","/.env","/api/dossier","/data-local/"]) assert.equal((await fetch(srv.url+url)).status,404);
    assert.equal((await fetch(srv.url+"/%00")).status,400);
  } finally { srv.close(); }
});
test("WebStorm launch targets are portable, CPU-only and have a committed inspection profile",()=>{
  for (const file of fs.readdirSync(".idea/runConfigurations")) {
    const source=read(".idea/runConfigurations/"+file);
    assert.match(source,/\$PROJECT_DIR\$/);
    assert.match(source,/CUDA_VISIBLE_DEVICES" value=""/);
    assert.doesNotMatch(source,/C:\\Users\\|https:|STL_DATA_DIR=/i);
    const script=source.match(/path-to-js-file="([^"]+)"/)?.[1];
    if (script) assert.ok(fs.existsSync(script.replace("$PROJECT_DIR$/","")));
  }
  const profile=read(".idea/inspectionProfiles/Project_Default.xml");
  for (const rule of ["ES6UnusedImports","JSUnusedAssignment","MarkdownUnresolvedHeaderReference","HtmlUnknownAttribute",
    "HtmlWrongAttributeValue","JSDeprecatedSymbols","JSUnusedGlobalSymbols"]) assert.ok(profile.includes(`class="${rule}" enabled="true"`));
  assert.doesNotMatch(profile,/enabled="false"/);
});
test("README and AI workflow links resolve to published workspaces and repository files",()=>{
  const home="https://webinstudio-plugins.github.io/valosight/";
  const repo="https://github.com/webinstudio-plugins/valosight/";
  const readme=read("README.md"),story=read("docs/AI_WORKFLOW_CASE_STUDY.md");
  for(const view of ["utility","sniper","self","veto","brief"]) assert.ok(readme.includes(home+"#"+view),view);
  for(const file of ["README.md","docs/AI_WORKFLOW_CASE_STUDY.md"]) {
    for(const [,link] of read(file).matchAll(/]\(([^)]+)\)/g)) {
      if (link.startsWith("./")) assert.ok(fs.existsSync(path.resolve(path.dirname(file),link)),link);
      if (link.startsWith(repo)) assert.ok(fs.existsSync(link.slice(repo.length).replace(/^(blob|tree)\/main\//,"")),link);
    }
  }
  for(const badge of ["Synthetic VCT Calibration Pack","Imported GRID Feed","Imported Match Pack"]) assert.ok(readme.includes(badge));
  assert.ok(story.includes("WebStorm") && story.includes("Codex"));
});
