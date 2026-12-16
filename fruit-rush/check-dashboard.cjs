'use strict';
const assert=require('node:assert/strict');
const engine=require('./engine');
const forecast=require('./forecast');
const snapshot = s => JSON.stringify(s,(_,v)=>v instanceof Map || v instanceof Set ? [...v] : v);
function run(s) {
  const before=snapshot(s), stream=s.pick.fork();
  let r,task=forecast.analyse(s);
  do r=task.next();while(!r.done);
  assert.equal(snapshot(s),before);
  const after=s.pick.fork();
  for(let i=0;i<64;i++)assert.equal(after(9999),stream(9999),'next refill must stay unchanged');
  const result=r.value;
  if(result.hint){
    const t=engine.cloneState(s);
    assert.ok(engine.play(t,...result.hint.move));
    assert.equal(engine.complete(t),result.immediate>0);
    assert.equal(result.hint.score,t.score-s.score);
  }
  return result;
}
assert.deepEqual([0,1,2,3,4,5,6,8].map(forecast.stars),[1,1,1,2,2,2,3,3]);
assert.equal(forecast.budget(4,0,4),0);
assert.equal(forecast.budget(4,1,5),1);
assert.equal(forecast.budget(4,9,3),3);
assert.equal(forecast.budget(4,Infinity,3),4);
const first=engine.campaign(1),s=engine.createState(first);
const model=run(s);
assert.deepEqual(model,run(s),'rechecking a board cannot reroll its trial results');
assert.equal(model.lengths.length,24);
assert.equal(forecast.progress(s).percent,0);
assert.ok(forecast.summarise(model,s.moves,120,5).wins>0);
assert.equal(forecast.summarise(model,s.moves,12,5).wins,0);
assert.equal(forecast.summarise(model,s.moves,0,5).wins,0);
for (const pair of first.solution.slice(0,-1)) engine.play(s,...pair);
const before=forecast.progress(s);
assert.ok(before.percent>0 && before.percent<100);
s.moves=1;
const last=run(s);
assert.ok(last.immediate>0);
assert.equal(forecast.summarise(last,1,3,5).exact,true);
engine.play(s,...last.hint.move);
assert.equal(forecast.progress(s).percent,100);
assert.equal(forecast.stars(s.moves),1);
const short=engine.createState(first);short.moves=1;
assert.equal(run(short).immediate,0);
for (const id of [2,3,4,7,20,24,50,99,500,811,2181,5100,8003,9900,10000]) {
  const original=engine.createState(engine.campaign(id)), result=run(original);
  assert.ok(result.choices>0 && result.hint);
  let prior=0;
  for(let t=0;t<=180;t++){
    const next=forecast.summarise(result,original.moves,t,5);
    assert.ok(next.wins>=prior && next.percent<=100 && next.percent>=0);
    prior=next.wins;
  }
}
const kinds=Object.keys(engine.routeModes);
for (const kind of kinds) run(engine.createState(engine.routeBoard(engine.generate(50),kind)));
console.log('Dashboard passed for campaign and '+kinds.length+' routes. Legal arrows, refill isolation, progress, final swaps, time pressure and star thresholds verified.');
