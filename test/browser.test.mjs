import test from "node:test";
import { Buffer } from "node:buffer";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium, server } from "../scripts/chromium.mjs";
import { fixture, ability, hold, jsonl } from "../scripts/fixtures.mjs";
import { parseValGridOrMatchJson } from "../docs/lib/val-grid-parser.js";
import { canonical, verify } from "../docs/lib/integrity.js";

const q=JSON.stringify;
let srv, b;
test.before(async()=>{ srv=await server(); b=await chromium(); });
test.after(async()=>{ try { await b?.close(); } finally { srv?.close(); } });
const ev = exp=>b.evaluate(exp);
const query = (selector,prop="textContent")=>ev(`document.querySelector(${q(selector)})?.${prop}`);
const count = selector=>ev(`document.querySelectorAll(${q(selector)}).length`);
const click = selector=>b.click(selector);
const wait = exp=>b.wait(exp);
const nav = view=>click(`[data-view="${view}"]:not(.brand)`);
async function boot(view="utility",width=1440,height=900) {
  await b.resize(width,height);
  if ((await ev("location.origin"))===srv.url) await ev("localStorage.clear()");
  await b.goto(srv.url+"/?test="+Math.random()+"#"+view);
}
const change = (selector,value,event="change")=>ev(`(()=>{
  const el=document.querySelector(${q(selector)});
  if(!el)throw Error(${q(selector)});
  el.value=${q(String(value))};
  if (el.value!==${q(String(value))}) throw Error("Selection unavailable");
  el.dispatchEvent(new Event(${q(event)},{bubbles:true}));
})()`);
const select = (key,value)=>change(`select[data-select="${key}"]`,value);
const seek = sec=>change("#scrub",sec,"input");
const filter = (key,value)=>click(`[data-filter="${key}"][data-value="${value}"]`);
const layer = key=>click(`.layers [data-layer="${key}"]`);
async function drop(files) {
  await ev(`(()=>{
    const dataTransfer=new DataTransfer();
    for(const [name,data] of ${q(files)}) dataTransfer.items.add(new File([data],name,{type:"application/json"}));
    const target=document.querySelector("#dropzone")||document.body;
    for (const type of ["dragenter","dragover","drop"]) target.dispatchEvent(new DragEvent(type,{dataTransfer,bubbles:true,cancelable:true}));
  })()`);
}
async function ensureLayout() {
  await b.settle();
  const problems=await ev(`(()=>{
    const bad=[];
    if(document.documentElement.scrollWidth>innerWidth+1)bad.push("page width "+document.documentElement.scrollWidth);
    const tags=[...document.querySelectorAll(".pin-box,.counter rect,.room")].filter(el=>getComputedStyle(el).visibility!=="hidden");
    const rect=e=>e.getBoundingClientRect(), boxes=tags.map(rect), graph=document.querySelector(".plot");
    const hit=(p,q)=>Math.min(p.right,q.right)-Math.max(p.left,q.left)>1.25 && Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>1.25;
    if(graph) {
      const plot=rect(graph);
      for(const [i,p] of boxes.entries()) {
        if(p.x < plot.x-1 || p.right > plot.right+1 || p.top < plot.y-1 || p.bottom > plot.bottom+1)bad.push("off canvas "+i);
        for(let j=i+1;j<boxes.length;j++)if(hit(p,boxes[j]))bad.push("map overlap "+i+" "+j);
      }
    }
    for(const selector of [".maps",".header-inner",".toolbar",".team-choice",".map-controls",".timeline",".metrics",".map-legend",".card",".subheading",".versus-teams",".cues",".econ-row",".brief-row",".page-heading",".legend",".layers",".table-wrap",".holder"]) {
      for(const el of document.querySelectorAll(selector)) {
        if(el.scrollWidth>el.clientWidth+1)bad.push(selector+" "+el.scrollWidth+" > "+el.clientWidth);
      }
    }
    return bad;
  })()`);
  assert.deepEqual(problems,[]);
}

test("Chromium renders local web fonts and the v2 synthetic heatmap",async()=>{
  await boot();
  assert.match(b.version,/Chrome|Chromium|Edg/i);
  assert.equal(await query(".source"),"Synthetic VCT Calibration Pack");
  assert.equal(await query(".freq b"),"71.0%");
  assert.equal(await query(".wilson b"),"58.7–80.8%");
  assert.equal(await count(".pin"),10);
  assert.equal(await count(".economy .econ-row"),5);
  assert.ok(await ev(`document.fonts.check('12px "Plus Jakarta Sans"') && document.fonts.check('12px "JetBrains Mono"')`));
  await ensureLayout();
});
test("pin, keyboard selection and the ranked list point to the same inspector",async()=>{
  await boot();
  await click('.pin[data-index="1"] .pin-box');
  assert.equal(await query(".subject h3"),"B Lane / Switch");
  assert.equal(await query("tr.chosen","dataset.index"),"1");
  await ev(`document.querySelector('.pin[data-index="2"]').focus()`);
  await b.send("Input.dispatchKeyEvent",{type:"keyDown",key:"Enter",code:"Enter",windowsVirtualKeyCode:13});
  assert.equal(await query(".subject h3"),"Mid Market Door");
  await click('tr[data-index="0"]');
  assert.equal(await query(".subject h3"),"B Main Choke");
  await click('#inspector [data-page="1"]');
  assert.equal(await query(".subject h3"),"B Lane / Switch");
});
test("all map layers respond independently and every planned cue can seek",async()=>{
  await boot();
  await layer("heat");
  assert.equal(await count(".bloom"),0);
  assert.equal(await count(".pin"),10);
  await layer("lines");
  assert.equal(await count(".sightline"),4);
  await layer("pins");
  assert.equal(await count(".pin"),4);
  await layer("labels");
  assert.equal(await count(".room"),0);
  await layer("counters");
  assert.equal(await count(".counter"),3);
  await click('.counter[data-cue="8"] rect');
  assert.equal(await query("#clock"),"0:08");
  assert.equal(await query(".cues .due time"),"0:08");
});
test("clicking a sightline exposes both directions of holder changes and force-buy counts",async()=>{
  await boot("sniper");
  await click('.sightline[data-index="1"] circle');
  assert.match(await query(".subject p"),/Outlaw/);
  assert.match(await query(".possession"),/Force-buy Outlaw/);
  assert.match(await query(".rotation"),/Duelist → Sentinel/);
  assert.match(await query(".rotation"),/Sentinel → Duelist/);
  assert.match(await query(".rotation"),/Multi-holder · 3/);
  await click(".sight-meta button");
  assert.equal(await count(".plan button[data-cue]"),3);
  assert.equal(await count(".counter"),3);
  await click(".sight-meta button");
  assert.equal(await count(".possession"),1);
  await select("weapon","Outlaw");
  assert.equal(await count(".sightline"),1);
  await filter("style","aggressive");
  assert.equal(await count(".sightline"),0);
  await click('[data-action="reset"]');
  assert.equal(await count(".sightline"),4);
});
test("Play, pause, 2x and scrubber support phase boundaries and reset",async()=>{
  await boot();
  await click('[data-speed="2"]');
  assert.equal(await query('[data-speed="2"]','getAttribute("aria-pressed")'),"true");
  await click('[data-action="play"]');
  await wait('Number(document.querySelector("#scrub").value)>=1');
  await click('[data-action="play"]');
  const at=await query("#scrub","value");
  await ev("new Promise(done=>setTimeout(done,200))");
  assert.equal(await query("#scrub","value"),at);
  assert.ok(await count(".bloom.off")>0);
  await seek(20);
  assert.match(await query("#replay-status"),/Mid-round/);
  assert.ok(await count(".pin:not(.off)")>0);
  await seek(40);
  assert.match(await query("#replay-status"),/Execute/);
  await seek(99);
  await click('[data-action="play"]');
  await wait('document.querySelector("#clock").textContent==="1:40"');
  assert.equal(await query('[data-action="play"]','getAttribute("aria-label")'),"Play");
  await click('[data-action="overview"]');
  assert.equal(await query("#clock"),"0:00");
  assert.equal(await count(".pin.off"),0);
});
test("frequency links expose omission counts, known outcomes and individual timestamps",async()=>{
  await boot();
  await click('[data-action="round-log"]');
  assert.equal(await query("#round-log","open"),true);
  assert.equal(await count(".log-scroll .log-record"),62);
  assert.match(await query(".log-metrics"),/27\/44 wins/);
  assert.match(await query(".log-metrics"),/8\/18 wins/);
  await click('[data-group="no"]');
  assert.equal(await count(".log-scroll .log-record"),18);
  assert.equal(await count(".log-scroll [data-jump]"),0);
  await click('[data-group="yes"]');
  assert.equal(await count(".log-scroll [data-jump]"),44);
  const second=await query("[data-jump]","dataset.second");
  await click("[data-jump]");
  assert.equal(await query("#round-log","open"),false);
  assert.equal(await query("#scrub","value"),second);
  assert.match(await query(".round-picker span"),/G\d+ · R\d+/);
  assert.equal(await query(".subject h3"),"B Main Choke");
});
test("individual round replay restores per-round timing without changing denominator",async()=>{
  await boot();
  assert.equal(await count("#round-picker option"),63);
  await change("#round-picker",8);
  assert.equal(await query(".round-picker span"),"G1 · R9");
  assert.equal(await count(".pin"),6);
  assert.match(await query("#map-hud"),/0:04/);
  assert.match(await query(".freq"),/44\/62/);
  await layer("lines");
  await layer("counters");
  await seek(35);
  await ensureLayout();
  await change("#round-picker","all");
  assert.match(await query("#map-hud"),/0:05/);
  assert.equal(await count(".pin"),14);
});
test("filter interactions remain composable, resettable and restorable",async()=>{
  await boot();
  await filter("category","recon");
  await select("roundPhase","20-40s");
  assert.equal(await query(".subject h3"),"Top Mid Tiles");
  await select("buy","Full Buy");
  assert.ok(await count(".econ-row")>=5);
  await ev("location.reload()");
  await wait("document.readyState==='complete'&&document.querySelector('.subject h3')?.textContent==='Top Mid Tiles'");
  assert.equal(await query('[data-select="buy"]',"value"),"Full Buy");
  await click('[data-action="reset"]');
  await select("agent","Cypher");
  assert.ok(await ev('Array.from(document.querySelectorAll("tr[data-index]")).every(e=>e.textContent.includes("Cypher"))'));
  await filter("map","haven");
  assert.equal(await query('[data-select="agent"]',"value"),"Cypher");
  await filter("side","attack");
  assert.equal(await query(".map-name h2"),"Haven");
});
test("drift windows and paginated insights update in place",async()=>{
  await boot();
  const original=await query(".drift-line");
  await click('.trend [data-window="series"]');
  assert.notEqual(await query(".drift-line"),original);
  assert.match(await query(".adaptations"),/earlier vs recent games/i);
  const first=await query(".insights article");
  await click('.insights [data-page="1"]');
  assert.notEqual(await query(".insights article"),first);
});
test("both Cloud9 self-scout rosters have map and economy drill-down",async()=>{
  await boot();
  await nav("self");
  assert.equal(await count(".matrix-grid .risk"),15);
  assert.match(await query(".audit-cards"),/52\/64/);
  await select("team","cloud9-gc");
  assert.match(await query(".team-picker span"),/Game Changers/);
  await click('.risk[data-audit="ascent"][data-leak="Eco trap repeat"]');
  assert.equal(await query('[data-select="buy"]',"value"),"Eco / Save");
  assert.equal(await query(".tier"),"Small Sample");
  assert.match(await query(".plan"),/Variation playbook/);
});
test("interactive veto swaps teams, compares any map and opens the chosen play",async()=>{
  await boot("veto");
  assert.equal(await count(".compare-row"),3);
  assert.equal(await count(".veto-slate tbody tr"),5);
  await select("opponent","g2-vct");
  await filter("map","lotus");
  assert.equal(await query(".versus h2"),"Lotus");
  await click('[data-action="swap"]');
  assert.equal(await query(".toolbar .team-picker span"),"G2 Esports");
  await click('[data-veto="right"][data-plan="0"]');
  assert.equal(await query(".map-name h2"),"Lotus");
  assert.equal(await count(".counter"),3);
  assert.equal(await query(".toolbar .team-picker span"),"Sentinels");
});

test("December 4 imported pack IDs migrate together with map, side and saved prep notes",async()=>{
  await boot("brief");
  const legacy={id:"old-aggregate",teamName:"Prior scout",utilityEvents:[{
    ability:"Trapwire",category:"placeable",player:"A",agent:"Cypher",roundPhase:"0-20s",
    count:8,rounds:12,side:"defense",map:"ascent",callout:"B Main Choke",x:208,y:508,
  }]};
  const saved={team:legacy.id,view:"brief",imports:[legacy],notes:{[q([legacy.id,"ascent","defense"])]:"Original note"}};
  await ev(`localStorage.setItem("valosight_state_v1",${q(q(saved))})`);
  await b.goto(srv.url+"/?v1-migration#brief");
  assert.equal(await query("#notes","value"),"Original note");
  assert.equal(await query(".source"),"Imported Match Pack");
  assert.match(await query("#sheet"),/8\/12 rounds/);
  await nav("utility");
  assert.equal(await query(".lift b"),"—");
  await nav("brief");
  await click('[data-action="remove"]');
  assert.ok(!(await ev("localStorage.getItem('valosight_state_v1')")).includes("Original note"));
});

test("a reverse-order GRID pair joins locally, preserves provenance, survives reload and can be cleared",async()=>{
  await boot();
  const {feed,supp}=fixture();
  const requestCount=b.requests.length;
  await drop([["42.jsonl",supp],["events_42_grid.jsonl","bad line\n"+feed]]);
  await wait("document.querySelector('#dropzone.ready')");
  assert.equal(await query("#supp-name"),"42.jsonl");
  assert.equal(await query("#raw-name"),"events_42_grid.jsonl");
  await change("#target-team","Test Club","input");
  await click('#parse-form [type="submit"]');
  await wait("document.querySelector('.source.grid')");
  assert.equal(await query(".source"),"Imported GRID Feed");
  assert.match(await query(".receipt"),/1 of 1 joined · 1 malformed/);
  assert.match(await query("#sheet code"),new RegExp(parseValGridOrMatchJson(feed,supp).datasetDigest));
  const local=await ev("localStorage.getItem('valosight_state_v1')");
  assert.doesNotMatch(local,/seriesState|occurredAt|grid_event_id|test-game-1/);
  assert.ok(b.requests.slice(requestCount).every(url=>url.startsWith(srv.url+"/")));
  await ev("location.reload()");
  await wait("document.querySelector('.source.grid')");
  await click('.receipt [data-view="utility"]');
  assert.equal(await query(".map-name h2"),"Lotus");
  assert.equal(await query(".freq b"),"100.0%");
  assert.equal(await query(".tier"),"Small Sample");
  assert.match(await query("#map-hud"),/Supplement cast origin/);
  await nav("brief");
  await click('[data-action="remove"]');
  assert.equal(await query(".source"),"Synthetic VCT Calibration Pack");
  assert.doesNotMatch(await ev("localStorage.getItem('valosight_state_v1')"),/Test Club/);
});
test("drop-only event feed requires no supplement or synthetic fill",async()=>{
  await boot("brief");
  await drop([["match.jsonl",jsonl([ability(),hold()])]]);
  await wait("document.querySelector('#dropzone.ready')");
  await click('#parse-form [type="submit"]');
  await wait("document.querySelector('.receipt')");
  assert.match(await query(".receipt"),/0 of 0 joined/);
  assert.match(await query("#sheet"),/1 scoped rounds?/);
  assert.doesNotMatch(await query("#sheet"),/45\.0%/);
});
test("an annotated supplement joins even with a type field, and changing the feed retires its partner",async()=>{
  await boot("brief");
  const {feed,supp}=fixture();
  const enriched=JSON.stringify({...JSON.parse(supp),type:"cast"});
  await drop([["1.jsonl","broken\n"+enriched],["events_1_grid.jsonl",feed]]);
  await wait("document.querySelector('#dropzone.ready')");
  assert.equal(await query("#supp-name"),"1.jsonl");
  await drop([["events_2_grid.jsonl",feed]]);
  await wait("document.querySelector('#raw-name').textContent.includes('events_2')");
  assert.match(await query("#supp-name"),/optional/);
  await drop([["2.jsonl",enriched]]);
  await wait("document.querySelector('#supp-name').textContent==='2.jsonl'");
  await click('#parse-form [type="submit"]');
  await wait("document.querySelector('.receipt')");
  assert.match(await query(".receipt"),/1 of 1 joined/);
});
test("denied clipboard access leaves the full Markdown selected for manual copying",async()=>{
  await boot("brief");
  await ev("Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw new Error('denied')}}})");
  await click('[data-action="copy"]');
  await wait("document.querySelector('#manual-copy').open");
  const content=await query("#manual-copy textarea","value");
  assert.match(content,/Synthetic VCT Calibration Pack/);
  assert.equal(await query("#manual-copy textarea","selectionEnd"),content.length);
  await click("#manual-copy button");
  await wait("!document.querySelector('#manual-copy').open && !document.querySelector('#manual-copy textarea').value");
});
test("bad uploads present inline diagnostics and leave the current dossier intact",async()=>{
  await boot("brief");
  await drop([["demo.mp4","fake"]]);
  await wait("document.querySelector('#feedback').textContent.includes('JSONL')");
  await drop([["broken.jsonl","{]\n[]"]]);
  await wait("document.querySelector('#dropzone.ready')");
  await click('#parse-form [type="submit"]');
  await wait("document.querySelector('#feedback').textContent.includes('malformed')");
  assert.equal(await query(".source"),"Synthetic VCT Calibration Pack");
  assert.equal(await query('#parse-form [type="submit"]',"disabled"),false);
});
test("pasted untrusted player names render as text and cannot inject HTML",async()=>{
  await boot("brief");
  const value=['<img','src=x','onerror="window.attacked=true">'].join(" ");
  await click("#parse-form summary");
  await change("#raw-paste",jsonl([ability("cast",{player:value,team:"Team & Co"})]),"input");
  await click('#parse-form [type="submit"]');
  await wait("document.querySelector('.receipt')");
  await nav("utility");
  assert.match(await query(".subject p"),/img src=x/);
  assert.equal(await count("img"),0);
  assert.equal(await ev("!!window.attacked"),false);
});
test("the 100 Thieves shortcut, notes and Markdown keep explicit synthetic provenance",async()=>{
  await boot("brief");
  await click('[data-action="sample"]');
  assert.equal(await query(".team-picker span"),"100 Thieves");
  assert.equal(await query("#sheet .source"),"Synthetic VCT Calibration Pack");
  await change("#notes","Review 00:24\nSecond line","input");
  await filter("map","bind");
  assert.equal(await query("#notes","value"),"");
  await filter("map","ascent");
  assert.match(await query("#notes","value"),/Review 00:24/);
  // Capture the exact clipboard payload without touching the user's clipboard.
  await ev("Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.briefText=value}}})");
  await click('[data-action="copy"]');
  const text=await ev("window.briefText");
  for(const expected of ["100 Thieves","Synthetic VCT Calibration Pack","Review 00:24","Wilson","SHA-256","Cloud9 anti-strat"]) assert.ok(text.includes(expected),expected);
  assert.doesNotMatch(text,/Imported GRID Feed/);
});
test("browser download is deterministic JSON with a reproducible checksum and no coach notes",async()=>{
  await boot("brief");
  const folder=path.join(b.user,"downloads");
  fs.mkdirSync(folder,{recursive:true});
  await b.send("Browser.setDownloadBehavior",{behavior:"allow",downloadPath:folder,eventsEnabled:true},null);
  await change("#notes","Internal prep note","input");
  const copies=[];
  for (let i=0;i<2;i++) {
    await click('[data-action="export"]');
    const file=path.join(folder,"valosight-synthetic-SEN.json");
    const start=Date.now();
    while (b.downloads.length<=i && Date.now()-start<7000) await new Promise(resolve=>setTimeout(resolve,60));
    assert.ok(b.downloads[i]?.receivedBytes>0,"Wait for the completed browser download");
    const bytes=fs.readFileSync(file,"utf8");
    copies.push(bytes);
    fs.unlinkSync(file);
  }
  assert.ok(copies[0]===copies[1],"Exports must be byte identical");
  const payload=JSON.parse(copies[0]);
  assert.ok(verify(payload));
  const {checksum,...body}=payload;
  const webDigest=await ev(`(async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(${q(canonical(body))})))).map(x=>x.toString(16).padStart(2,"0")).join(""))()`);
  assert.equal(checksum,webDigest);
  assert.equal(payload.sourceLabel,"Synthetic VCT Calibration Pack");
  assert.doesNotMatch(copies[0],/Internal prep note/);
  assert.ok(payload.analysis.utility.length && payload.analysis.sniper.length);
});
test("print media keeps evidence, provenance and notes on one A4 sheet",async()=>{
  await boot("brief");
  await change("#notes","Test note for the coaching staff","input");
  await ev("window.print=()=>{window.printRequested=true}");
  await click('[data-action="print"]');
  assert.equal(await ev("window.printRequested"),true);
  await b.send("Emulation.setEmulatedMedia",{media:"print"});
  try {
    assert.equal(await ev("getComputedStyle(document.querySelector('.import-card')).display"),"none");
    assert.equal(await ev("getComputedStyle(document.querySelector('.print-notes')).display"),"block");
    assert.match(await query(".print-notes"),/coaching staff/);
    assert.match(await query("#sheet .source"),/Synthetic/);
    const pdf=await b.send("Page.printToPDF",{preferCSSPageSize:true,printBackground:true});
    const bytes=Buffer.from(pdf.data,"base64").toString("latin1");
    assert.ok(bytes.startsWith("%PDF-"));
    assert.equal((bytes.match(/\/Type\s*\/Page\b/g)||[]).length,1);
  } finally { await b.send("Emulation.setEmulatedMedia",{media:"screen"}); }
});
for (const [width,height] of [[1440,900],[1280,800],[1024,768],[820,950],[600,840],[390,844],[320,720]]) {
  test(`${width}×${height} layout keeps controls in bounds across all workspaces`,async()=>{
    await boot("utility",width,height);
    await ensureLayout();
    if(width>=1280) {
      assert.ok(await query(".timeline","getBoundingClientRect().bottom")<=height);
      assert.ok(await query("#inspector","getBoundingClientRect().bottom")<=height);
    }
    for (const view of ["sniper","self","veto","brief"]) {
      await nav(view);
      await ensureLayout();
    }
  });
}
test("all map views keep SVG tags readable under counter and sightline layers",async()=>{
  await boot();
  await layer("lines");
  await layer("counters");
  await filter("side","all");
  for (const width of [1440,1280,390]) {
    await b.resize(width,width===1440?900:800);
    for (const map of ["ascent","haven","split","bind","lotus"]) {
      await filter("map",map);
      assert.equal(await count(".counter"),3);
      await ensureLayout();
    }
  }
});
test("dynamic CSS classes are reachable through the map, matrix, brief and file controls",async()=>{
  const expected=new Set(["positive","negative","changed","room","chosen","hovered","vector","cone","future","off",
    "moderate","small","show","synthetic","matrix-map","risk","alert","over","ready","sentinels-vct","g2-vct"]);
  async function collect() {
    const observed=await ev("Array.from(new Set(Array.from(document.querySelectorAll('[class]')).flatMap(el=>[...el.classList])))");
    for (const name of observed) expected.delete(name);
  }
  await boot();
  await ev("document.querySelector('.pin').dispatchEvent(new PointerEvent('pointerover',{bubbles:true}))");
  await collect();
  await layer("lines");
  await layer("counters");
  await seek(1);
  await collect();
  await select("buy","Eco / Save");
  await collect();
  await select("buy","Full Buy");
  await nav("sniper");
  await click('.sightline[data-index="0"] circle');
  await collect();
  await select("team","g2-vct");
  await collect();
  await nav("self");
  await collect();
  await nav("brief");
  await click('[data-action="sample"]');
  await collect();
  await drop([["example.jsonl",jsonl([ability()])]]);
  await wait("document.querySelector('#dropzone.ready')");
  await ev(`(()=>{const dataTransfer=new DataTransfer();dataTransfer.items.add(new File(["{}"],"sample.jsonl"));
    document.querySelector('#dropzone').dispatchEvent(new DragEvent("dragenter",{bubbles:true,dataTransfer}))})()`);
  await collect();
  assert.deepEqual([...expected],[]);
});

test("Chromium log has zero errors or uncaught exceptions and assets are same-origin",()=>{
  assert.deepEqual(b.errors,[]);
  assert.ok(b.requests.every(url=>url.startsWith(srv.url+"/")||url.startsWith("data:")||url.startsWith("blob:")));
});
