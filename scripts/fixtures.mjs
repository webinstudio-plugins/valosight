// Generated schema exercises only. Never read a match file in public tests.
export const jsonl = rows => rows.map(row => typeof row === "string" ? row : JSON.stringify(row)).join("\n");
export const position = (x=198,y=510) => ({ x,y,normalized:true });
export const ability = (id = "cast", overrides = {}) => ({
  id, type:"player-used-ability", team:"Test Club", map:"ascent", side:"defender",
  player:"A", agent:"cypher", ability:"trapwire", position:position(), roundClockSec:7, ...overrides,
});
export const hold = (id = "hold", overrides = {}) => ({
  id, type:"player-held-sniper", team:"Test Club", map:"ascent", side:"defense", weapon:"Operator",
  player:"B", agent:"Jett", angleStyle:"aggressive", position:position(815,410), dx:0, dy:132, roundClockSec:10, ...overrides,
});
export function fixture(series = 1) {
  const game = {
    id:`test-game-${series}`,
    map:{name:"lotus",bounds:{min:{x:300,y:-5500},max:{x:11000,y:6550}}},
    teams:[{id:"t",name:"Test Club",side:"attacker",buyState:"force",
      players:[{id:"p",name:"A",character:{name:"cypher"},inventory:[]},
        {id:"q",name:"B",character:{name:"jett"},inventory:{items:[{id:"w",name:"Outlaw"}]}}]}],
  };
  const actor = {state:{id:"p",teamId:"t"}};
  const feed = jsonl([
    {occurredAt:"2026-01-01T00:00:00Z",events:[{id:"start",type:"game-started-round",seriesState:{games:[game]}}]},
    {occurredAt:"2026-01-01T00:00:15Z",events:[{id:"freeze",type:"round-ended-freezetime",seriesState:{games:[game]}}]},
    {occurredAt:"2026-01-01T00:00:24Z",events:[{id:"cast",type:"player-used-ability",actor,target:{type:"ability",state:{name:"trapwire"}}}]},
    {occurredAt:"2026-01-01T00:00:40Z",events:[{id:"kill",type:"player-killed-player",
      actor:{state:{id:"q",teamId:"t",game:{position:{x:6500,y:1200}}},stateDelta:{game:{weaponKills:{outlaw:1}}}},
      target:{state:{game:{position:{x:6500,y:3100}}}}}]},
    {events:[{id:"end",type:"team-won-round",actor:{state:{id:"t"}}}]},
  ]);
  const supp = jsonl([{grid_event_id:"cast",game_id:game.id,ability:"trapwire",interpolated:{position:{x:2437.3,y:2315.4,z:400},view:{x:.8,y:.5,z:-.1}}}]);
  return {feed,supp,game};
}
