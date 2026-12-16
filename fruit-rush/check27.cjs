'use strict';
const assert=require('node:assert/strict'),e=require('./engine'),x=require('./expedition'),j=require('./journal'),a=require('./collection-core'),mix=require('./voice-mix');
const album=a.read(),other=a.read();
assert.equal(album.chapters.filter(Boolean).length,0);
for(let id=1000;id<=10000;id+=1000){
  const l=e.campaign(id),s=e.createState(l),run={id,full:true,boardProof:e.boardFingerprint(l),actions:[]};
  for(const pair of l.solution){
    if(e.complete(s))break;
    assert.ok(e.play(s,...pair,true));run.actions.push(['swap',...pair]);
  }
  assert.ok(e.complete(s));
  a.save(id<5000?other:album,{run,hero:1,score:s.score,stars:3});
  const data=x.replay((id<5000?other:album).last.run,true);
  assert.equal(data.won,true);assert.equal(data.state.score,s.score);assert.deepEqual(data.state.board,s.board);
  assert.equal(data.trail.length,run.actions.length+1);
  assert.ok(data.trail.at(-1).cascades.length);
}
function finish(a1,id,clean){
  for(let i=0;i<2;i++)assert.equal(a.earn(a1,id,false,true,[{value:i,target:3}]),null);
  return a.earn(a1,id,true,clean,[{value:4,target:3}]);
}
assert.deepEqual(finish(other,112,true),{goal:0,was:1,now:4});
assert.equal(finish(other,221,false),null);
a.merge(album,other);
assert.equal(finish(album,112,true),null);
assert.deepEqual(album.medals,[112]);
assert.equal(album.chapters.filter(Boolean).length,10);
const raw=JSON.stringify({format:'Fruit Rush',version:1,progress:{},supplies:{journal:{album27:album}},run:null});
const restored=j.read(x.parseBackup(raw).supplies.journal).album27;
assert.deepEqual(restored,album);
for(const record of restored.chapters)assert.ok(x.replay(record.run).won);
assert.deepEqual(a.read({medals:[-3,0,1,1,10001,'4'],chapters:[{run:{}}]}).medals,[1]);
const sound=Float32Array.from({length:1000},(_,i)=>i<353?-1:1);
assert.deepEqual(mix.snap(sound,1000,[.35,1]),[.353,1]);
console.log('Studio verified 10 chapter finishes, exact boards, saved winning actions, merged trophies, one-time comeback rewards and trim snapping.');
