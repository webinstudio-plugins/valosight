import test from "node:test";
import assert from "node:assert/strict";
import { wilson95, reliability, rate, winLift, drift, fisherExact, tendencies, classifyBuy, BUY_STATES, entropy } from "../docs/lib/statistics.js";
import { classifyPhase } from "../docs/lib/val-maps.js";
import { canonical, digest, sha256, seal, verify } from "../docs/lib/integrity.js";
import { webcrypto } from "node:crypto";

const near = (x,y,epsilon=1e-9) => assert.ok(Math.abs(x-y) < epsilon, `${x} ≠ ${y}`);

test("Wilson score on the Ascent 44/62 reference retains full precision", () => {
  const s = rate(44,62);
  near(s.pct,70.96774193548);
  near(s.ci[0],58.71235426501359);
  near(s.ci[1],80.77644271138047);
  assert.equal(s.reliability,"High");
});
test("zero successes still has an upper bound", () => {
  const ci = wilson95(0,10);
  assert.equal(ci[0],0);
  near(ci[1],27.75327998628892);
});
test("perfect 1/1 does not mean certain", () => {
  const ci = wilson95(1,1);
  assert.equal(ci[1],100);
  near(ci[0],20.654931437723744);
});
test("missing sample is distinct from zero success", () => {
  assert.equal(rate(0,0).pct,null);
  assert.equal(wilson95(0,0),null);
});
test("impossible frequencies cannot be clamped into valid ones", () => {
  for (const pair of [[5,4],[-1,1],[1.2,5],[2,Infinity],[NaN,2],[0,-1]]) assert.throws(()=>wilson95(...pair),RangeError);
});
test("Wilson endpoints contain the estimate and reflect complementary counts", () => {
  for (let n=1;n<=80;n++) for (let k=0;k<=n;k++) {
    const [lo,hi] = wilson95(k,n);
    assert.ok(0<=lo && lo<=100*k/n && 100*k/n<=hi && hi<=100);
    near(lo,100-wilson95(n-k,n)[1]);
  }
});
test("sample tier boundaries at 12 and 30", () => {
  assert.deepEqual([0,1,11,12,29,30,45].map(reliability),["Small Sample","Small Sample","Small Sample","Moderate","Moderate","High","High"]);
});
test("win lift excludes unresolved outcomes in both arms", () => {
  const rounds = [true,true,false,null,false,true,null].map((won,i)=>({won,used:i<4}));
  const result = winLift(rounds, r=>r.used);
  assert.equal(result.withEvent.rounds,3);
  assert.equal(result.without.rounds,2);
  near(result.lift,100/6);
});
test("no comparison arm means no lift", () => {
  assert.equal(winLift([{won:true}],()=>true).lift,null);
  assert.equal(winLift([{won:false}],()=>false).lift,null);
  assert.equal(winLift([],()=>false).lift,null);
});
test("Fisher two-sided hypergeometric probability for [[1,9],[11,3]]", () => {
  near(fisherExact(1,10,11,14),0.0027594561852200836,1e-14);
});
test("Fisher symmetry under swaps and complements", () => {
  near(fisherExact(4,11,13,19),fisherExact(13,19,4,11));
  near(fisherExact(4,11,13,19),fisherExact(7,11,6,19));
});
test("Fisher handles ties, empty groups and large samples", () => {
  assert.equal(fisherExact(7,7,9,9),1);
  assert.equal(fisherExact(0,0,2,5),null);
  assert.equal(fisherExact(5000,10000,5000,10000),1);
  assert.throws(()=>fisherExact(7,5,1,1),RangeError);
});
test("drift requires magnitude, evidence and two usable windows", () => {
  assert.equal(drift(17,20,3,20).alert,true);
  assert.equal(drift(17,20,3,20).delta,-70);
  assert.equal(drift(4,4,0,4).alert,false);
  assert.equal(drift(495,1000,585,1000).alert,false);
  assert.equal(drift(1,3,2,3).alert,false);
  assert.equal(drift(0,0,2,4).delta,null);
});
test("half windows reset after side switch and exclude overtime", () => {
  const rounds = Array.from({length:26},(_,i)=>({game:0,number:i+1}));
  const result = tendencies(rounds,r=>(r.number-1)%12>=6);
  assert.equal(result.half.baseline.rounds,12);
  assert.equal(result.half.recent.count,12);
  assert.equal(result.half.delta,100);
  assert.equal(result.series.delta,null);
});
test("match windows keep odd games together", () => {
  const r = tendencies([{game:0},{game:1},{game:1},{game:2}],v=>v.game===2);
  assert.equal(r.series.baseline.rounds,3);
  assert.equal(r.series.recent.rounds,1);
  assert.equal(r.series.alert,false);
});
test("economy respects explicit labels before estimates", () => {
  assert.deepEqual(["Pistol","Save","Half-buy / Force","Full Buy","Bonus"].map(buy=>classifyBuy({buy,number:1})),BUY_STATES.slice(0,5));
  assert.equal(classifyBuy({number:13}),"Pistol");
  assert.equal(classifyBuy({number:3}),"Unknown");
  assert.equal(classifyBuy({bonus:true,equipmentValue:4200}),"Bonus");
  assert.equal(classifyBuy({force:true}),"Half-Buy / Force");
});
test("per-player equipment thresholds protect unknowns", () => {
  assert.deepEqual([-1,0,1499,1500,3899,3900,null].map(equipmentValue=>classifyBuy({equipmentValue})),
    ["Unknown","Eco / Save","Eco / Save","Half-Buy / Force","Half-Buy / Force","Full Buy","Unknown"]);
});
test("clock windows are disjoint at 20 and 40 seconds", () => {
  assert.deepEqual([-1,0,19.99,20,39.9,40,105,null].map(classifyPhase),
    ["unknown","0-20s","0-20s","20-40s","20-40s","40s+","40s+","unknown"]);
});
test("normalized Shannon entropy distinguishes one route from an even split", () => {
  assert.equal(entropy([]),null);
  assert.equal(entropy([1]),0);
  near(entropy([1,0,0]),0);
  near(entropy([3,3,3]),100);
  assert.ok(entropy([4,1])<entropy([2,3]));
});
test("SHA-256 matches native crypto at padding boundaries and non-ASCII strings", async () => {
  for (const s of ["","abc","발로란트 🌌",...[55,56,63,64,65,127,129,100000].map(n=>"x".repeat(n))]) {
    const expected=await webcrypto.subtle.digest("SHA-256",new TextEncoder().encode(s));
    const hex=Array.from(new Uint8Array(expected),byte=>byte.toString(16).padStart(2,"0")).join("");
    assert.equal(sha256(s),hex);
  }
});
test("canonical object order is stable and array order remains meaningful", () => {
  assert.equal(digest({z:[{b:3,a:2}],q:1}),digest({q:1,z:[{a:2,b:3}]}));
  assert.notEqual(digest([1,2]),digest([2,1]));
  assert.equal(canonical({z:false,b:"x",a:undefined}),'{"b":"x","z":false}');
});
test("checksum detects a modified nested value", () => {
  const value = seal({nested:{count:2}});
  assert.ok(verify(value));
  value.nested.count++;
  assert.ok(!verify(value));
});
