'use strict';
const assert=require('node:assert/strict'),engine=require('./engine'),expedition=require('./expedition');
for(let id=1;id<=10000;id++){
 const l=engine.campaign(id),base=engine.generate(id),state=engine.createState(l);
 assert.deepEqual(l.board,base.board);
 assert.ok(l.moves>=20&&l.moves<=28);
 const run={id,day:null,week:null,full:true,actions:[],boardProof:engine.boardFingerprint(l)};
 for(const m of l.solution){
   if(engine.complete(state))break;
   assert.ok(engine.play(state,...m));
   run.actions.push(['swap',...m]);
 }
 assert.ok(run.actions.length>=10&&engine.complete(state),'Campaign '+id);
 assert.ok(expedition.replay(run)?.won,'Save '+id);
}
console.log('Verified 10,000 longer campaign boards, minimum swap goals and saved finishes.');
