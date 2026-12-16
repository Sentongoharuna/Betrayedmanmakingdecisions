'use strict';
const assert=require('node:assert/strict'),e=require('./engine'),j=require('./journal'),r=require('./rewards-core'),x=require('./expedition');
const empty=r.read();
assert.deepEqual(j.read().treasure,empty);
assert.equal(j.read().mint,'pearl');
assert.equal(j.read({mint:'???'}).mint,'pearl');
for(const mint of ['royal','fruit','pearl']){
  const save=x.parseBackup(JSON.stringify({format:'Fruit Rush',version:1,progress:{},supplies:{journal:{mint,coins:19,treasure:{bars:8}}},run:null}));
  const restored=j.read(save.supplies.journal);
  assert.equal(restored.mint,mint);assert.equal(restored.coins,19);assert.equal(restored.treasure.bars,8);
}
assert.deepEqual(j.read({treasure:{silver:-4,bars:.3,diamonds:42,smiles:Infinity}}).treasure,{...empty,diamonds:42});
const wallet=j.read({coins:109}), run={id:1,actions:[],full:true,practice:false,week:null,day:null};
const l=e.campaign(1), s=e.createState(l);
run.boardProof=e.boardFingerprint(l);
assert.equal(r.earn(wallet,run,1,null),null);
assert.deepEqual(wallet.treasure,empty);
const paid=r.read();
for(const pair of l.solution){
  const result=e.play(s,...pair,true);
  run.actions.push(['swap',...pair]);
  const amount=r.earn(wallet,run,s.swaps,result);
  for(const k of r.keys){assert(amount[k]>0);paid[k]+=amount[k];}
  assert.equal(r.earn(wallet,run,s.swaps,result),null);
  assert.equal(r.earn(wallet,{practice:true},1,result),null);
  assert.equal(r.earn(wallet,{duel:'A'},1,result),null);
  assert.equal(r.earn(wallet,{coached:true},1,result),null);
  const save=x.parseBackup(JSON.stringify({format:'Fruit Rush',version:1,progress:{},supplies:{journal:wallet},run}));
  assert(save);
  assert.deepEqual(j.read(save.supplies.journal).treasure,paid);
  assert.deepEqual(save.run.treasure,paid);
  assert.equal(r.earn(save.supplies.journal,save.run,s.swaps,result),null);
}
assert(e.complete(s));assert.deepEqual(paid,wallet.treasure);
assert.equal(r.bank(wallet,run,false,s.moves),null);assert.deepEqual(paid,wallet.treasure);
const pay=r.bank(wallet,run,true,s.moves);
assert.deepEqual(pay,r.bonus(s.moves));
assert.equal(r.bank(wallet,run,true,s.moves),null);
assert.deepEqual(wallet.treasure,r.plus(paid,pay));
assert.equal(wallet.coins,109);assert.deepEqual(r.finishMoves({...s,moves:0}),[]);
assert.deepEqual(r.finishMoves(e.createState(l)),[]);
for(const key of r.keys){
  const [cost,type]=r.prices[key],bag={[type]:2},money={[key]:cost};
  assert(r.redeem(money,bag,key));assert(!r.redeem(money,bag,key));assert.equal(money[key],0);assert.equal(bag[type],3);
}
const all=process.argv.includes('--all');
const list=all ? Array.from({length:10000},(_,i)=>i+1) : [1,2,3,4,6,10,14,24,50,73,100,508,999,1000,5000,9999,10000];
let total=0;
for(const id of list){
 const level=e.campaign(id),a=e.createState(level);
 for(const m of level.solution){if(e.complete(a))break;assert(e.play(a,...m));}
 assert(e.complete(a));const saved=JSON.stringify(a),rng=a.pick.fork(),moves=r.finishMoves(a);
 assert.equal(moves.length,a.moves,'Spare moves on '+id);
 assert.equal(JSON.stringify(a),saved);
 const actual=a.pick.fork();for(let n=0;n<16;n++)assert.equal(actual(44),rng(44));
 for(const [i,m] of moves.entries()){
   assert(e.legalMoves(m.before).some(pair=>pair[0]===m.pair[0]&&pair[1]===m.pair[1]));
   assert(m.hits.length);assert.equal(m.left,a.moves-i-1);total++;
 }
 if(all && id%1000===0)console.log('Tested',id,'levels.');
}
console.log('Rewards passed. Save, reload, skip-safe payment, exchanges, no practice credit, unchanged refills, '+total+' legal automatic swaps across '+list.length+' wins.');
