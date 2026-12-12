import test from "node:test";
import assert from "node:assert/strict";
import { BENCHMARK_VAL_DOSSIERS, analyzeOperatorProfile, auditLeaks, coachPlan, detectAdaptations, filterUtilityEvents, generateAntiStratBrief, generateTacticalInsights, mapMetrics } from "../docs/lib/val-analytics.js";
import { SAMPLE_VAL_GRID_PACK } from "../docs/lib/calibration.js";
import { exportDossier, makeDossier, readDossier, SOURCES } from "../docs/lib/dossier.js";
import { canonical, verify } from "../docs/lib/integrity.js";
import { MAP_LIST } from "../docs/lib/val-maps.js";

const [sen,g2,c9,gc] = BENCHMARK_VAL_DOSSIERS;
const all = [...BENCHMARK_VAL_DOSSIERS,SAMPLE_VAL_GRID_PACK];

test("all five showcase teams are explicitly synthetic", () => {
  for (const d of all) {
    assert.equal(d.sourceKind,"synthetic");
    assert.equal(d.sourceLabel,"Synthetic VCT Calibration Pack");
    assert.equal(d.roundData.length,d.roundsAnalyzed);
  }
});
test("every team has utility and sniper observations on all maps and sides", () => {
  for (const d of all) for (const {id:map} of MAP_LIST) for (const side of ["attack","defense"]) {
    assert.ok(filterUtilityEvents(d,{map,side}).events.length >= 5);
    assert.ok(analyzeOperatorProfile(d,{map,side}).angles.length >= 2);
  }
});
test("every chamber, operator and placement cluster has valid Wilson, outcome and economy denominators", () => {
  for (const d of all) {
    const f = {map:"all",side:"all"};
    for (const row of [...filterUtilityEvents(d,f).events,...analyzeOperatorProfile(d,f).angles]) {
      assert.equal(row.economy.reduce((sum,state)=>sum+state.rounds,0),row.rounds);
      assert.equal(row.economy.reduce((sum,state)=>sum+state.count,0),row.count);
      assert.equal(row.withEvent.rounds+row.without.rounds,row.rounds);
      assert.ok(row.ci[0] <= row.pct && row.ci[1] >= row.pct);
      assert.ok(row.clockSec>=0 && row.clockSec<=100);
    }
  }
});
test("utility priority keeps Trapwire ahead of more frequent smokes", () => {
  const {events} = filterUtilityEvents(sen);
  assert.equal(events[0].ability,"Trapwire");
  assert.equal(events[0].count,44);
  assert.equal(events[0].pct.toFixed(1),"71.0");
  assert.ok(events[0].pct < events.find(e=>e.ability==="Dark Cover").pct);
  assert.equal(events[0].lift.toFixed(1),"16.9");
});
test("map, agent, phase, side and category filters intersect", () => {
  const res = filterUtilityEvents(sen,{agent:"Sova",roundPhase:"20-40s",category:"recon"});
  assert.equal(res.events.length,1);
  assert.equal(res.events[0].callout,"Top Mid Tiles");
  assert.equal(filterUtilityEvents(sen,{agent:"Sova",category:"placeable"}).events.length,0);
  assert.equal(filterUtilityEvents(sen,{side:"all"}).sampleRounds,120);
});
test("eco refiltering recomputes rates, intervals and sample tiers", () => {
  const eco = filterUtilityEvents(c9,{buy:"Eco / Save"}).topHotspot;
  assert.equal(eco.pct,100);
  assert.equal(eco.rounds,10);
  assert.equal(eco.reliability,"Small Sample");
  assert.equal(eco.lift,null);
  assert.equal(eco.economy.find(e=>e.buy==="Full Buy").rounds,0);
});
test("sniper timing and style filters intersect with the holder", () => {
  const op = analyzeOperatorProfile(g2,{roundPhase:"0-20s",style:"passive",sniperAgent:"Jett"});
  assert.equal(op.angles.length,1);
  assert.equal(op.angles[0].callout,"A Heaven");
  assert.equal(op.earlyAggressivePct,0);
  assert.equal(op.mid.pct,null);
});
test("sniper shares deduplicate multiple sightlines per equipped round", () => {
  const op = analyzeOperatorProfile(sen);
  assert.equal(op.primaryHolder.count,30);
  assert.equal(op.primaryHolder.buyRatePct.toFixed(1),"48.4");
  assert.equal(op.angles[0].rounds,30);
  assert.ok(op.rotations.some(r=>r.fromRole==="Duelist" && r.toRole==="Sentinel"));
  assert.ok(op.hasPossessionShift);
  assert.equal(op.multiHolderRounds,3);
  assert.ok(op.forceOutlaw>0);
  assert.equal(analyzeOperatorProfile(sen,{weapon:"Operator"}).forceOutlaw,0);
  assert.ok(analyzeOperatorProfile(sen,{weapon:"Outlaw",buy:"Half-Buy / Force"}).angles.length);
});
test("team weapon selection changes possession without overstating early timings", () => {
  const op = analyzeOperatorProfile(sen,{weapon:"Outlaw"});
  assert.equal(op.holders.length,1);
  assert.equal(op.early.pct,null);
  assert.equal(op.angles[0].angleStyle,"passive");
  assert.equal(op.hasPossessionShift,false);
  assert.ok(!generateAntiStratBrief(sen,{weapon:"Outlaw"}).some(card=>card.tag==="NEUTRALIZE EARLY OP"));
});
test("half and recent-game alerts identify a known synthetic site shift and opening decline", () => {
  const patterns = detectAdaptations(sen,{});
  const a = patterns.find(p=>p.label==="A site traps"), b = patterns.find(p=>p.label==="B site traps");
  assert.ok(a.trend.half.alert && a.trend.half.delta<0);
  assert.ok(b.trend.half.alert && b.trend.half.delta>0);
  const op = patterns.find(p=>p.label.includes("Operator"));
  assert.ok(op.trend.series.alert && op.trend.series.delta<0);
});
test("Cloud9 and Game Changers both expose meaningful self-scout results", () => {
  for (const team of [c9,gc]) {
    const alerts = auditLeaks(team);
    assert.equal(alerts.length,3);
    assert.ok(alerts.every(row=>row.alert));
    assert.equal(alerts[2].small,true);
    assert.ok(generateAntiStratBrief(team).every(c=>c.tag.startsWith("SELF")));
  }
});
test("choke leak threshold is strictly greater than 65% and ignores duplicate triggers", () => {
  const roundData = c9.roundData.slice(0,20);
  const template = c9.utilityEvents[0];
  const row = { ...template, hits:Array.from({length:13},(_,i)=>[i,6]) };
  const d = makeDossier({teamName:"Cloud9",roundData,utilityEvents:[row,{...row,ability:"Turret"}]}, "grid");
  assert.equal(auditLeaks(d)[0].pct,65);
  assert.equal(auditLeaks(d)[0].alert,false);
  d.utilityEvents[0].hits.push([14,6]);
  assert.equal(auditLeaks(d)[0].alert,true);
});
test("map comparator reports scope-specific entropy, aggression and site concentration", () => {
  const a = mapMetrics(sen), b = mapMetrics(gc);
  assert.equal(a.rounds,62);
  assert.notEqual(a.entropy,b.entropy);
  assert.equal(a.site,"B");
  assert.equal(a.aggressionRate.count,24);
  assert.equal(a.aggressionRate.rounds,42);
  assert.equal(a.aggression.toFixed(1),"57.1");
  assert.equal(mapMetrics(sen,{weapon:"Operator"}).aggression,80);
  assert.ok(a.concentration>50 && a.concentration<=100);
});
test("top recommendation uses Wilson lower bound within tactical priority", () => {
  const base = {teamName:"Example",utilityEvents:[
    {...sen.utilityEvents[0],hits:undefined,count:1,rounds:1},
    {...sen.utilityEvents[1],hits:undefined,count:34,rounds:45},
  ]};
  const d = makeDossier(base,"pack");
  const [plan] = generateAntiStratBrief(d);
  assert.equal(plan.row.callout,"B Lane / Switch");
  assert.equal(plan.row.lift,null);
  assert.equal(plan.row.trend.half.delta,null);
  assert.equal(filterUtilityEvents(d,{buy:"Full Buy"}).events.length,0);
});
test("counter cues have ordered timestamps tied to observed median and different setup types", () => {
  const [trap,angle] = generateAntiStratBrief(sen);
  assert.deepEqual(trap.steps.map(s=>s.second),[5,8,11]);
  assert.equal(trap.steps[1].label,"Shock dart");
  assert.ok(angle.steps[0].second < angle.row.clockSec);
  assert.ok(coachPlan(trap.row,true).every(s=>s.callout===trap.row.callout));
  assert.equal(coachPlan({...trap.row,clockSec:null,roundPhase:"unknown"})[0].second,null);
});
test("empty filters never produce invented recommendations", () => {
  const f = { map:"absent" };
  assert.deepEqual(generateAntiStratBrief(sen,f),[]);
  assert.deepEqual(generateTacticalInsights(sen,f),[]);
});
test("dossier export has explicit provenance, metric coverage, stable SHA and no force-upgrade on reimport", () => {
  const exported = exportDossier(sen);
  assert.ok(verify(exported));
  assert.equal(exported.analysis.utility.length,sen.utilityEvents.length);
  assert.equal(exported.analysis.sniper.length,sen.sniperEvents.length);
  const restored = readDossier(JSON.parse(canonical(exported)));
  assert.equal(restored.sourceLabel,SOURCES.synthetic);
  assert.equal(restored.datasetDigest,sen.datasetDigest);
  assert.equal(canonical(exportDossier(restored)),canonical(exported));
});
test("altering a checked dossier or claimed digest is rejected", () => {
  const exported = exportDossier(gc);
  exported.roundData[0].won = !exported.roundData[0].won;
  assert.throws(()=>readDossier(exported),/checksum/);
});
