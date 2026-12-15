'use strict';
const assert=require('node:assert/strict'),e=require('./engine'),ex=require('./expedition');
const g=require('./grove-core'),rank=require('./standings'),mix=require('./voice-mix');
const p=g.read();let sample;
for(const id of [1,2,50,999,10000]){
  const level=e.campaign(id);
  for(const k of [2,4]){
    const run={full:true,day:null,id,week:null,assist:k,actions:level.solution.map(m=>['swap',...m])};
    assert.ok(ex.replay(run)?.won);
  }
  const st=e.createState(level);
  for(const pair of level.solution){
    const tip=g.evaluate(st,pair,'goals',st.swaps);
    if(tip){
      const s=e.cloneState(st);
      const delta=s.score;
      assert.ok(e.play(s,...tip.best.move));
      assert.equal(tip.best.delta,s.score-delta);sample=tip;
    }
    e.play(st,...pair);
  }
}
assert.ok(sample);
const prog={};
for(let i=1;i<=100;i++)prog[i]=3;
assert.deepEqual(g.rooms(prog,p.rooms),[1]);
assert.equal(g.chest(p,prog,1,0).gold,101);
assert.equal(g.chest(p,prog,1,1),null);
assert.ok(g.tree(p,0,[250],true).payout>0);
assert.equal(g.tree(g.read(p),0,[250],true).payout,0);
p.tour={from:1,next:1};
const result=id=>({id,won:true,clean:true,stars:3,assisted:false,left:6,juice:true});
for(let i=1;i<=5;i++){
  const a=g.award(p,result(i));
  assert.equal(a.gold,i===5?53:3);assert.equal(a.giants,1);
  assert.equal(g.award(p,result(i)).gold,0);
}
assert.deepEqual(p.cups,[1]);assert.equal(p.stock,5);
p.tour={from:6,next:6};p.assist='adaptive';
g.award(p,{id:6,won:false});assert.equal(p.tour,null);assert.equal(g.assist(p,6),2);
g.award(p,{id:6,won:false});assert.equal(g.assist(p,6),4);
assert.equal(g.award(p,{...result(6),assisted:true}).giants,0);
assert.ok(g.merge(g.read(),p).golden.includes(5));
const first=e.campaign(1);
const big={id:1,week:null,day:null,full:true,actions:[],gilded:true,giant:{fruit:e.giantChoices(first.board)[0],mode:null,placement:'center'}};
assert.equal(ex.replay(big).state.moves,first.moves+1);
for(let id=50;id<=10000;id+=50){
 for(const modifier of ['quick','clean','standard']){
   const l=e.guardianBattle(e.routeBoard(e.generate(id),'guardian',modifier)),s=e.createState(l);
   const run={id,day:null,week:null,battle:true,variant:'guardian',routeModifier:modifier,actions:[],boardProof:e.boardFingerprint(l)};
   const phases=new Set([0]);
   for(const m of l.solution){
     if(e.complete(s))break;
     assert.ok(e.play(s,...m));run.actions.push(['swap',...m]);phases.add(s.route.phase);
   }
   assert.equal(phases.size,4);
   assert.ok(e.complete(s)&&ex.replay(run)?.won);
 }
}
console.log('Verified 600 staged guardians, replays, five unbeaten wins, golden Giants, XP, rating, chests, assists and alternative swaps.');
const pcm=Float32Array.from({length:16000},(_,i)=>Math.sin(i*.18)*(i>7900?.17:.004));
const filtered=mix.mix(pcm,16000,'strong','raw'),balanced=mix.mix(pcm,16000,'gentle','steady');
const rms=v=>Math.sqrt(v.reduce((t,x)=>t+x*x,0)/v.length);
assert.ok(rms(filtered.slice(3500,7500))<.4*rms(pcm.slice(3500,7500)));
assert.ok(rms(balanced)>.1&&rms(balanced)<.15);
assert.deepEqual(mix.mix(pcm,16000,'off','raw'),pcm);
assert.equal(mix.key('old',0),'old');
console.log('Verified recording noise floor, voice level, original mode and v1.24 take selection.');
(async()=>{
 const week=2950,rows=new Map(),keys=[];
 for(let j=0;j<5;j++){
   const k=await rank.generate();assert.equal(k.privateKey.extractable,false);keys.push(k);
   const id=ex.weeklyLevel(week),board=e.generate(id),s=e.createState(board),actions=[];
   for(const m of board.solution){if(e.complete(s))break;e.play(s,...m);actions.push(['swap',...m]);}
   const proof=await rank.sign(k,{week,division:'rookie',actions},j===4?'KE':'UG','HARVEST');
   const val=await rank.check({...proof,score:1e8},week);
   assert.ok(val);assert.equal(val.score,s.score);
   assert.equal(await rank.check({...proof,country:'GB'},week),null);
   assert.equal(await rank.check({...proof,moves:[0]},week),null);
   assert.equal(await rank.check({...proof,team:'CHANGED'},week),null);
   assert.equal(await rank.check(proof,week-1),null);
   assert.ok(rank.add(rows,val));assert.ok(!rank.add(rows,val));
 }
 assert.deepEqual(rank.table(rows.values(),week,'rookie','country').map(x=>x.count),[4,1]);
 assert.equal(rank.table(rows.values(),week,'rookie','team')[0].count,4);
 assert.equal(rank.table(rows.values(),week+1,'rookie','all').length,5);
 assert.equal(rank.table(rows.values(),week+1,'rookie','team').length,0);
 console.log('Authenticated five independent player profiles. Verified signatures, rejected tampering and checked country, team and all-time standings.');
})().catch(err=>{console.error(err);process.exitCode=1;});
