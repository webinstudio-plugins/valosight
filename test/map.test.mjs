import test from "node:test";
import assert from "node:assert/strict";
import { MAP_LIST } from "../docs/lib/val-maps.js";
import { plans,floorplan } from "../docs/lib/blueprints.js";
import { arrange, frameAt } from "../docs/lib/tactical-map.js";
import { filterUtilityEvents, analyzeOperatorProfile, BENCHMARK_VAL_DOSSIERS as packs } from "../docs/lib/val-analytics.js";
import { parseValGridOrMatchJson as parse, SAMPLE_VAL_GRID_PACK } from "../docs/lib/val-grid-parser.js";
import { jsonl,ability,position,hold } from "../scripts/fixtures.mjs";

const all = {heat:true,pins:true,lines:true,counters:true,labels:true};
test("every authored plan includes its own sites, rooms, relief and clipped wall details",()=>{
  assert.equal(new Set(Object.values(plans).map(p=>p.plate)).size,5);
  for (const m of MAP_LIST) {
    const p = plans[m.id];
    assert.equal(p.sites.length,m.sites.length);
    assert.ok(p.blocks.length>10 && p.stairs.length>5);
    for (const site of m.sites) assert.ok(p.labels.some(label=>label[2]===site));
    assert.doesNotMatch(floorplan(m.id),/NaN|undefined/);
  }
});
test("combined-layer tags, cues and callout labels are bounded and nonoverlapping for 150 desktop and mobile contexts",()=>{
  for (const d of [...packs,SAMPLE_VAL_GRID_PACK]) for (const {id:map} of MAP_LIST) {
    for (const side of ["defense","attack","all"]) for (const compact of [false,true]) {
      const f={map,side};
      const rows=[...filterUtilityEvents(d,f).events,...analyzeOperatorProfile(d,f).angles];
      const {boxes,pins,cues,labels}=arrange(map,rows,rows[0],all,compact,d.isSelfScout);
      assert.equal(labels.filter(item=>item.site).length,plans[map].sites.length,`${map} ${d.shortName} ${side} ${compact} site labels`);
      assert.equal(pins.length,rows.length,`${map} ${d.shortName} ${side} ${compact}`);
      assert.equal(cues.length,3,`${map} ${d.shortName} ${side} cues`);
      for (const [i,b] of boxes.entries()) {
        assert.ok(b.x>=b.w/2 && b.x+b.w/2<=1380 && b.y>=b.h/2 && b.y+b.h/2<=988);
        for (const c of boxes.slice(i+1)) {
          assert.ok(Math.abs(b.x-c.x)>=(b.w+c.w)/2 || Math.abs(b.y-c.y)>=(b.h+c.h)/2);
        }
      }
    }
  }
});
test("coincident and adjacent anchors do not displace actual evidence",()=>{
  const rows=[0,0,4,9].map(x=>({x:400+x,y:300}));
  const {pins}=arrange("ascent",rows,null,all);
  assert.equal(pins.length,4);
  assert.equal(pins.filter(p=>p.radius===0).length,1);
  for (const [i,p] of pins.entries()) {
    assert.equal(p.a.x,Math.round(30+rows[i].x*1.32));
    for (const q of pins.slice(i+1)) if (p.radius && q.radius) assert.ok(Math.hypot(p.a.x-q.a.x,p.a.y-q.a.y)>p.radius+q.radius);
  }
});
test("crowded imported overlays bound rendering and prioritize an off-list selection",()=>{
  const many=Array.from({length:200},()=>({x:120,y:164}));
  const layout=arrange("bind",many,many.at(-1),all,true);
  assert.equal(layout.pins[0].row,many.at(-1));
  assert.ok(layout.pins.length<=32);
});
test("single-round projection restores the original position, time and vector of subsequent observations",()=>{
  const start=roundNumber=>({map:"ascent",type:"game-started-round",roundNumber,team:"Test Club",side:"defense"});
  const d=parse(jsonl([start(1),ability("a"),hold("b"),start(2),ability("c",{position:position(210,517),roundClockSec:4}),hold("d",{dx:2,dy:127})]));
  const rows=[...filterUtilityEvents(d).events,...analyzeOperatorProfile(d).angles];
  assert.equal(rows.length,2);
  const model={rows,isSniper:false};
  assert.deepEqual(frameAt(model,1).rows.map(e=>[e.x,e.y,e.clockSec]),[[210,517,4],[815,410,10]]);
  assert.equal(frameAt(model,1).rows[1].dy,127);
  assert.equal(frameAt(model,1).rows[0].rounds,2);
  assert.equal(frameAt(model,0).rows[0].clockSec,7);
  assert.equal(frameAt(model,2).rows.length,0);
  assert.equal(frameAt(model,null),model);
});
