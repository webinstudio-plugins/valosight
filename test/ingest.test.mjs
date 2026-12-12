import test from "node:test";
import assert from "node:assert/strict";
import { createValGridStreamParser, parseValGridOrMatchJson as parse, SAMPLE_VAL_GRID_PACK } from "../docs/lib/val-grid-parser.js";
import { analyzeOperatorProfile, filterUtilityEvents, mapMetrics, detectAdaptations } from "../docs/lib/val-analytics.js";
import { exportDossier, readDossier } from "../docs/lib/dossier.js";
import { MAP_LIST, projectPosition } from "../docs/lib/val-maps.js";
import { fixture, jsonl, ability, hold, position } from "../scripts/fixtures.mjs";

const { feed,supp,game } = fixture();
const reference = parse(feed,supp);
const both = (...rows) => parse(jsonl(rows));
const start = (roundNumber,rest={}) => ({ type:"game-started-round",map:"ascent",roundNumber,team:"Test Club",side:"defense",...rest });
const end = winner => ({type:"round-ended",winner});
const compact = () => ({teamName:"Pack",utilityEvents:[{...SAMPLE_VAL_GRID_PACK.utilityEvents[0],hits:undefined}]});

test("a late supplement targets its own game and leaves the active round unchanged",()=>{
  const parser=createValGridStreamParser();
  parser.addSupplement(JSON.parse(supp));
  parser.processEnvelope({seriesState:{games:[game]},events:[{type:"game-started-round",roundNumber:2}]});
  const other={...game,id:"g2",map:{name:"bind"}};
  parser.processEnvelope({seriesState:{games:[game,other]},events:[
    {type:"game-started-round",roundNumber:1},
    {id:"cast",type:"player-used-ability",actor:{state:{id:"p"}},target:{type:"ability",state:{name:"trapwire"}}},
    {id:"second",type:"player-used-ability",actor:{state:{id:"p"}},ability:"spycam",position:position()},
  ]});
  const d=parser.finalize();
  assert.equal(d.diagnostics.joined,1);
  assert.deepEqual(d.utilityEvents.map(r=>[r.map,r.hits[0][0]]),[["lotus",0],["bind",1]]);
  assert.equal(d.utilityEvents[0].y,625);
});
test("a conflicting explicit game ID wins validation even if the supplement ID is known",()=>{
  const parser=createValGridStreamParser();
  parser.addSupplement(JSON.parse(supp));
  parser.processEnvelope({seriesState:{games:[game]},events:[{type:"round-ended-freezetime"}]});
  parser.processEnvelope(ability("cast",{gameId:"bad"}));
  const d=parser.finalize();
  assert.equal(d.diagnostics.conflicts,1);
  assert.equal(d.diagnostics.joined,0);
  assert.equal(d.roundsAnalyzed,1);
});
test("an unknown event type or an ability sequence does not switch the round or map",()=>{
  const d=both(start(3),{type:"new-event",map:"split",gameId:"other"},
    ability("x",{map:undefined,target:{type:"ability",state:{name:"trapwire",sequenceNumber:140}}}));
  assert.deepEqual(d.roundData.map(r=>[r.map,r.number]),[["ascent",3]]);
  assert.equal(d.diagnostics.unknown,1);
});
test("60,000 generated GRID lines keep 10,000 joins isolated over 500 games and five maps",()=>{
  const parser=createValGridStreamParser();
  let lines=0;
  const add=(row,supplement=false)=>{
    parser.parseLine(JSON.stringify(row),supplement);
    lines++;
  };
  for(let i=0;i<500;i++){
    parser.beginSeries();
    const gameId="generated-"+i, map=MAP_LIST[i%MAP_LIST.length].id;
    // Reuse the same cast IDs in each series to exercise the reset boundary.
    for(let r=1;r<=20;r++) add({game_id:gameId,grid_event_id:"cast"+r,ability:"trapwire",
      interpolated:{position:position(225+r%2,500+r%3)}},true);
    for(let r=1;r<=20;r++){
      const side=r<=12?"defender":"attacker", team="Calibration Club";
      add({map,gameId,team,side,roundNumber:r,type:"game-started-round"});
      add({type:"round-ended-freezetime",gameId,roundNumber:r});
      add({type:"future-unknown-event",id:"un"+r});
      add({id:"cast"+r,type:"player-used-ability",roundClockSec:r%5+2,
        actor:{state:{teamName:team,side,name:"One",character:{name:"cypher"}}},
        target:{type:"ability",state:{name:"trapwire"}}});
      add({type:"round-ended",winner:r%2?"Other team":team});
    }
  }
  const d=parser.finalize("Calibration Club");
  assert.equal(lines,60000);
  assert.equal(d.matchesAnalyzed,500);
  assert.equal(d.roundsAnalyzed,10000);
  assert.equal(d.diagnostics.joined,10000);
  assert.equal(d.diagnostics.unknown,10000);
  for(const key of ["invalid","duplicates","conflicts","unmatched","outOfBounds"]) assert.equal(d.diagnostics[key],0,key);
  assert.equal(filterUtilityEvents(d).sampleRounds,1200);
  assert.equal(readDossier(exportDossier(d)).datasetDigest,d.datasetDigest);
});
test("a metadata-only game event can supply the only known roster and world bounds",()=>{
  const d=parse({events:[
    {type:"series-started-game",seriesState:{games:[game]}},
    {type:"game-started-round"},
    {id:"cast",type:"player-used-ability",actor:{state:{id:"p"}}},
  ]},supp);
  assert.equal(d.teamName,"Test Club");
  assert.equal(d.utilityEvents[0].agent,"Cypher");
  assert.equal(d.utilityEvents[0].x,248);
  assert.equal(d.diagnostics.unknown,1);
});
test("qualified GRID inventory item IDs preserve possession without fabricating an angle",()=>{
  const snapshot=structuredClone(game);
  snapshot.teams[0].players[1].inventory=[{id:"weapon:operator"}];
  const d=parse({type:"round-ended-freezetime",seriesState:{games:[snapshot]}});
  assert.equal(d.roundData[0].holders[0].weapon,"Operator");
  assert.equal(d.sniperEvents.length,0);
});
test("an outcome for an earlier numbered round updates it without adding another round",()=>{
  const d=both(start(2),start(3),{...end("Test Club"),roundNumber:2},ability("late"),{type:"round-ended",winnerTeamId:"unseen"});
  assert.deepEqual(d.roundData.map(r=>[r.number,r.won]),[[2,true],[3,null]]);
  assert.equal(d.utilityEvents[0].hits[0][0],1);
});
test("changes between separate games are not reported as holder rotations",()=>{
  const d=both(hold("one",{gameId:"g1"}),hold("two",{gameId:"g2",agent:"Cypher",player:"C"}));
  const op=analyzeOperatorProfile(d);
  assert.equal(op.multiHolder,true);
  assert.equal(op.rotations.length,0);
});
test("unknown angle styles are not interpreted as zero forward peeks",()=>{
  const d=parse(hold("one",{angleStyle:undefined}));
  assert.deepEqual(detectAdaptations(d,{}),[]);
});
test("v1 utility-only aggregates remain usable without the round evidence fields",()=>{
  const legacy=compact();
  assert.equal(filterUtilityEvents(legacy).events.length,1);
  assert.equal(filterUtilityEvents(legacy).events[0].lift,null);
  assert.equal(analyzeOperatorProfile(legacy).angles.length,0);
});

test("joined supplement uses official game bounds before map defaults", () => {
  const row = reference.utilityEvents[0];
  assert.deepEqual([row.x,row.y],[248,625]);
  assert.equal(row.basis,"Supplement cast origin");
  assert.equal(reference.diagnostics.joined,1);
  assert.equal(reference.sourceLabel,"Imported GRID Feed");
});
test("start and freeze are one round, elapsed clock anchors to barrier drop", () => {
  assert.equal(reference.roundsAnalyzed,1);
  assert.deepEqual(reference.utilityEvents[0].hits,[[0,9]]);
  assert.deepEqual(reference.sniperEvents[0].hits,[[0,25]]);
  assert.equal(reference.roundData[0].won,true);
  assert.equal(reference.roundData[0].buy,"Half-Buy / Force");
});
test("game roster resolves agent, team IDs, side and nested inventory", () => {
  const row = reference.utilityEvents[0];
  assert.equal(reference.teamName,"Test Club");
  assert.equal(row.player,"A");
  assert.equal(row.agent,"Cypher");
  assert.equal(row.side,"attack");
  assert.equal(reference.roundData[0].holders[0].weapon,"Outlaw");
  assert.equal(reference.roundData[0].holders[0].start,true);
});
test("a vertical kill vector has a real zero component and no invented angle style", () => {
  const row = reference.sniperEvents[0];
  assert.equal(row.dx,0);
  assert.ok(row.dy>0);
  assert.equal(row.angleStyle,"unclassified");
  const f = {map:"lotus",side:"attack"};
  assert.equal(mapMetrics(reference,f).aggression,null);
  assert.equal(analyzeOperatorProfile(reference,f).forceOutlaw,1);
});
test("freeze inventory proves possession without claiming a peek", () => {
  const d = parse(feed.split("\n").slice(0,2).join("\n"));
  const op = analyzeOperatorProfile(d,{map:"lotus",side:"attack"});
  assert.equal(op.angles.length,0);
  assert.equal(op.buyRate.pct,100);
  assert.equal(op.holders[0].player,"B");
});
test("missing inventory, outcome, side and timestamps remain unknown", () => {
  const d = parse(hold("a",{roundClockSec:null,side:null,angleStyle:null}));
  const op = analyzeOperatorProfile(d,{side:"all"});
  assert.equal(op.avgBuyRatePct,null);
  assert.equal(op.angles[0].side,"unknown");
  assert.equal(op.angles[0].roundPhase,"unknown");
  assert.equal(op.angles[0].clockSec,null);
  assert.equal(op.angles[0].lift,null);
  assert.equal(op.angles[0].rounds,1);
});
test("events at a named callout can omit coordinates without fabricating a vector", () => {
  const d = parse(hold("h",{callout:"A Main Choke",position:null,dx:null,dy:null}));
  assert.equal(d.sniperEvents[0].x,820);
  assert.equal(d.sniperEvents[0].dy,0);
});
test("malformed feed and supplement lines are counted without aborting a valid join", () => {
  const d = parse("\ufeff{\r\n\n"+feed+"\n]","nope\n{}\n"+supp);
  assert.equal(d.diagnostics.malformed,3);
  assert.equal(d.diagnostics.invalid,1);
  assert.equal(d.datasetDigest,reference.datasetDigest);
});
test("structural errors and future event types do not become phantom observations", () => {
  const d = both({events:[null,4,{type:"future-event",weapon:"Operator"}]},{events:"oops"},"null",ability());
  assert.equal(d.diagnostics.invalid,4);
  assert.equal(d.diagnostics.unknown,1);
  assert.equal(d.sniperEvents.length,0);
});
test("duplicate event and supplement IDs use the first record once", () => {
  const d = parse(feed+"\n"+feed,supp+"\n"+supp);
  assert.equal(d.diagnostics.duplicates,6);
  assert.equal(d.diagnostics.joined,1);
  assert.equal(d.roundsAnalyzed,1);
});
test("mismatched game IDs do not cross-join supplements", () => {
  const d = parse(feed,supp.replace("test-game-1","other"));
  assert.equal(d.diagnostics.conflicts,1);
  assert.equal(d.diagnostics.unmatched,1);
  assert.equal(d.utilityEvents.length,0);
});
test("standalone interpolation and round_clock_sec also work through the Map API", () => {
  const parser = createValGridStreamParser(new Map([["cast",{position:position(815,525),round_clock_sec:35}]]));
  parser.processEnvelope(ability("cast",{roundClockSec:undefined}));
  const row = parser.finalize().utilityEvents[0];
  assert.deepEqual(row.hits,[[0,35]]);
  assert.equal(row.callout,"A Main Choke");
});
test("round-level dedup keeps earliest cast at one spot while preserving other phases", () => {
  const d = both(start(1),ability("a"),ability("b",{roundClockSec:3}),ability("c",{roundClockSec:40}),end("Test Club"),start(2),end("Opponent"));
  assert.equal(d.roundsAnalyzed,2);
  assert.equal(d.utilityEvents.length,2);
  const row = filterUtilityEvents(d).events[0];
  assert.deepEqual(row.hits,[[0,3]]);
  assert.equal(row.pct,50);
  assert.equal(row.lift,100);
});
test("map and side denominators exclude the opponent half", () => {
  const d = both(start(1),ability("a"),start(2),start(13,{side:"attack"}),ability("b",{side:"attack"}));
  assert.equal(d.utilityEvents.find(e=>e.side==="defense").rounds,2);
  assert.equal(d.utilityEvents.find(e=>e.side==="attack").rounds,1);
});
test("team selection prefers exact match over similar C9 rosters", () => {
  const input = [ability("a",{team:"Cloud9"}),ability("b",{team:"Cloud9 Game Changers",ability:"shear"})];
  const d = parse(input,"","cloud9");
  assert.equal(d.utilityEvents.length,1);
  assert.equal(d.isSelfScout,true);
  assert.equal(parse(input,"","Game Changers").teamName,"Cloud9 Game Changers");
  assert.throws(()=>parse(input,"","cloud"),/exact team name/);
  assert.throws(()=>parse(input,"","missing"),/exact team name/);
});
test("per-map projection rejects impossible, non-finite and out-of-bounds positions", () => {
  for (const m of MAP_LIST) {
    const {minX,minY,maxX,maxY} = m.worldBounds;
    assert.deepEqual(projectPosition(m.id,{x:minX,y:minY}),{x:80,y:80});
    assert.deepEqual(projectPosition(m.id,{x:maxX,y:maxY}),{x:920,y:920});
    for (const bad of [{x:minX-1,y:minY},{x:0,y:NaN},position(1001,4),{...position(),x:null},position(0,Infinity)]) assert.equal(projectPosition(m.id,bad),null);
  }
  assert.equal(projectPosition("ascent",{x:0,y:0},{min:{x:1,y:0},max:{x:0,y:1}}),null);
});
test("unknown maps do not silently become Ascent", () => {
  assert.throws(()=>parse(ability("x",{map:"unmapped"})),/No valid/);
  assert.throws(()=>parse(ability("x",{map:"constructor"})),/No valid/);
  assert.throws(()=>parse(ability("x",{map:null})),/No valid/);
});
test("bad coordinates and unsupported maps are reported separately", () => {
  const d = both(ability("a",{map:"unset"}),ability("b",{position:position(-1,5)}),ability());
  assert.equal(d.diagnostics.outOfBounds,1);
  assert.equal(d.diagnostics.unsupportedMaps,1);
  assert.equal(d.utilityEvents.length,1);
});
test("actor location is explicitly labelled and unknown abilities are not falsely classified as flashes", () => {
  const d = parse(ability("x",{ability:"new-power",position:null,actor:{state:{game:{position:position(635,325)}}}}));
  assert.equal(d.utilityEvents[0].category,"other");
  assert.equal(d.utilityEvents[0].basis,"Caster origin");
  assert.equal(d.utilityEvents[0].callout,"A Tree / Door");
});
test("flat events, arrays, envelope lists and prettified JSON have a consistent digest", () => {
  const row = ability();
  const d = parse(row);
  const variants = [JSON.stringify([row],null,2), {events:[row]},jsonl([row]),Object.fromEntries(Object.entries(row).reverse())];
  for (const variant of variants) assert.equal(parse(variant).datasetDigest,d.datasetDigest);
  assert.notEqual(parse(ability("b",{position:position(199,515)})).datasetDigest,d.datasetDigest);
});
test("cumulative kill counters do not repeat a prior sniper kill or replace horizontal axes", () => {
  const kill = (id,total) => ({id,type:"player-killed-player",actor:{state:{teamName:"Test Club",id:"j",name:"B",side:"defense",game:{
    position:position(300,300),weaponKills:{operator:total}}}},target:{state:{position:position(540,300)}},roundClockSec:13});
  const d = both(start(1),kill("k1",1),start(2),kill("k2",1));
  assert.deepEqual(d.sniperEvents[0].hits,[[0,13]]);
  assert.equal(d.sniperEvents[0].dy,0);
  assert.equal(d.sniperEvents[0].dx,240);
  assert.equal(d.roundData[1].holders.length,0);
});
test("inventory values classify buys independently of unspent credits", () => {
  const copy = structuredClone(game);
  delete copy.teams[0].buyState;
  copy.teams[0].players.forEach(p=>{ p.equipmentValue=4000;p.credits=100; });
  const d = parse({type:"round-ended-freezetime",roundNumber:6,seriesState:{games:[copy]}});
  assert.equal(d.roundData[0].buy,"Full Buy");
});
test("multiple streamed series isolate duplicate IDs, games and supplement indexes", () => {
  const parser = createValGridStreamParser();
  for (const id of [1,2]) {
    parser.beginSeries();
    const f = fixture(id);
    parser.parseLine(f.supp,true);
    for (const line of f.feed.split("\n")) parser.parseLine(line);
  }
  const d = parser.finalize();
  assert.equal(d.matchesAnalyzed,2);
  assert.equal(d.roundsAnalyzed,2);
  assert.equal(d.utilityEvents[0].count,2);
  assert.equal(d.diagnostics.joined,2);
  assert.equal(d.diagnostics.duplicates,0);
});
test("empty input, all malformed lines and no usable observations are actionable errors", () => {
  assert.throws(()=>parse(" \n"),/Empty/);
  assert.throws(()=>parse("{\n["),/2 malformed/);
  assert.throws(()=>parse([{type:"unrecognized"}]),/No valid/);
  assert.throws(()=>parse(ability("x",{position:null})),/No valid/);
});
test("aggregate match pack cannot self-declare GRID provenance, inject fields or fake round evidence", () => {
  const raw = compact();
  raw.sourceKind="grid";
  raw.sourceLabel="Live";
  raw.secret="do not keep";
  raw.utilityEvents[0].actor={state:{token:"private"}};
  const d = parse(raw);
  assert.equal(d.sourceKind,"pack");
  assert.equal(d.sourceLabel,"Imported Match Pack");
  assert.ok(!JSON.stringify(d).includes("private"));
  assert.equal(filterUtilityEvents(d).topHotspot.lift,null);
  assert.equal(d.secret,undefined);
});
test("compact dossier enforces nonnegative integral frequency, map, side, category, phase and bounds", () => {
  for (const mutation of [{count:-1},{count:100},{rounds:0},{count:1.4},{category:"evil"},{map:"mars"},{side:"ct"},{roundPhase:"later"},{x:1001},{y:-1}]) {
    const d = compact();
    Object.assign(d.utilityEvents[0],mutation);
    assert.throws(()=>parse(d),/Invalid/);
  }
});
test("compact evidence cannot include duplicate or cross-phase round indices", () => {
  for (const hits of [[[0,7],[0,7]],[[0,45]],[[-1,7]],[[9999,7]]]) {
    const d = structuredClone(reference);
    d.utilityEvents[0].hits=hits;
    assert.throws(()=>readDossier(d),/round reference/);
  }
});
test("verified derived exports round-trip as GRID with zero raw event IDs", () => {
  const text = JSON.stringify(exportDossier(reference));
  const restored = parse(text);
  assert.equal(restored.sourceKind,"grid");
  assert.equal(restored.datasetDigest,reference.datasetDigest);
  assert.doesNotMatch(text,/test-game-1|seriesState|occurredAt|grid_event_id|interpolated/);
});
