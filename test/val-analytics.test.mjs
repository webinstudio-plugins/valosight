import test from "node:test";
import assert from "node:assert/strict";
import { VAL_MAPS, worldToMapNormalized, resolveNearestCallout } from "../docs/lib/val-maps.js";
import {
  BENCHMARK_VAL_DOSSIERS,
  filterUtilityEvents,
  analyzeOperatorProfile,
  generateTacticalInsights,
  generateAntiStratBrief,
} from "../docs/lib/val-analytics.js";
import { parseValGridOrMatchJson, SAMPLE_VAL_GRID_PACK } from "../docs/lib/val-grid-parser.js";

test("VAL_MAPS defines 5 official maps and projects world coordinates cleanly", () => {
  assert.equal(Object.keys(VAL_MAPS).length, 5);
  const pt = worldToMapNormalized("ascent", 1500, -4500);
  assert.ok(pt.x >= 70 && pt.x <= 930);
  assert.ok(pt.y >= 70 && pt.y <= 930);
  const callout = resolveNearestCallout("ascent", 198, 515);
  assert.equal(callout.name, "B Main Choke");
});

test("filterUtilityEvents filters dynamically and prioritizes placeable utility with sample proof", () => {
  const sen = BENCHMARK_VAL_DOSSIERS.find((d) => d.id === "sentinels-vct");
  const res = filterUtilityEvents(sen, { map: "ascent", side: "defense", category: "placeable" });
  assert.ok(res.events.length >= 3);
  assert.equal(res.events[0].ability, "Trapwire");
  assert.equal(res.events[0].callout, "B Main Choke");
  assert.ok(res.events[0].evidenceText.includes("/62 rounds"));
});

test("analyzeOperatorProfile separates 0-20s aggressive vs 20-40s passive splits and detects possession shifts", () => {
  const sen = BENCHMARK_VAL_DOSSIERS.find((d) => d.id === "sentinels-vct");
  const op = analyzeOperatorProfile(sen, { map: "ascent", side: "defense" });
  assert.ok(op.earlyAggressivePct >= 80);
  assert.ok(op.midPassivePct >= 80);
  assert.equal(op.primaryHolder.player, "zekken");
  assert.ok(op.holders.length >= 2);
});

test("generateTacticalInsights and generateAntiStratBrief adapt between Opponent Anti-Strat and Cloud9 Self-Scout", () => {
  const sen = BENCHMARK_VAL_DOSSIERS.find((d) => d.id === "sentinels-vct");
  const insights = generateTacticalInsights(sen, { map: "ascent", side: "defense" });
  assert.ok(insights.length >= 2);
  assert.ok(insights[0].statement.includes("Sentinels"));
  const anti = generateAntiStratBrief(sen, { map: "ascent", side: "defense" });
  assert.equal(anti.length, 3);
  assert.equal(anti[0].tag, "CLEAR PLACEABLE TRAP");

  const c9 = BENCHMARK_VAL_DOSSIERS.find((d) => d.id === "cloud9-self");
  const selfBrief = generateAntiStratBrief(c9, { map: "ascent", side: "defense" });
  assert.equal(selfBrief[0].tag, "SELF-SCOUT LEAK ALERT");
});

test("parseValGridOrMatchJson parses both ValoSight match packs and official GRID .jsonl + ability supplements", () => {
  const pack = parseValGridOrMatchJson(SAMPLE_VAL_GRID_PACK);
  assert.equal(pack.teamName, "100 Thieves");
  assert.ok(pack.utilityEvents.length >= 5);

  const feedJsonl = [
    JSON.stringify({ map: "ascent", events: [{ id: "ev1", type: "game-started-round" }] }),
    JSON.stringify({
      map: "ascent",
      events: [
        {
          id: "ev2",
          type: "player-used-ability",
          roundClockSec: 9,
          actor: { state: { name: "johnqt", teamName: "Sentinels", side: "defense", character: { name: "Cypher" } } },
          target: { type: "ability", state: { name: "Trapwire" } },
        },
        {
          id: "ev3",
          type: "player-held-sniper",
          roundClockSec: 8,
          team: "Sentinels",
          side: "defense",
          weapon: "Operator",
          agent: "Jett",
          player: "zekken",
          callout: "A Main Choke",
        },
      ],
    }),
  ].join("\n");
  const suppJsonl = JSON.stringify({ grid_event_id: "ev2", ability: "Trapwire", position: { x: -3400, y: -4200 }, round_clock_sec: 9 });

  const parsed = parseValGridOrMatchJson(feedJsonl, suppJsonl, "Sentinels");
  assert.equal(parsed.teamName, "Sentinels");
  assert.equal(parsed.utilityEvents.length, 1);
  assert.equal(parsed.utilityEvents[0].category, "placeable");
  assert.equal(parsed.sniperEvents.length, 1);
});
