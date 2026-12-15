'use strict';
const assert=require('node:assert/strict'),e=require('./engine'),ex=require('./expedition');
const k=require('./crown-core'),g=require('./grove-core'),v=require('./vault'),world=require('./standings');
const c=k.read(),routes=['guardian:50','guardian:100','guardian:100','guardian:72','orchid:150'];
assert.deepEqual(k.spare(c,routes),[50,100]);
const first=e.campaign(1),s=e.createState(first);
c.armed=true;c.fruit=e.fruitChoices(s.board)[0];
const chosen=k.equip(c,routes,s);
assert.equal(chosen,c.fruit);assert.deepEqual(k.spare(c,routes),[]);
c.armed=true;assert.equal(k.equip(c,routes,s),null);
const run={full:true,id:1,day:null,week:null,legend:chosen,actions:[]};
const restored=ex.replay(run);
assert.deepEqual(restored.state.board,s.board);
assert.equal(restored.state.moves,first.moves+2);assert.equal(restored.review.boosted,true);
assert.equal(ex.replay({...run,legend:19}),null);
assert.equal(ex.replay({...run,day:1}),null);
const covered=new Set();
for(let i=1;i<=10000&&covered.size<15;i+=13){
 const level=e.campaign(i);
 for(let fruit=0;fruit<15;fruit++){
  if(covered.has(fruit))continue;
  const b=e.createState(level);if(!k.activate(b,fruit))continue;
  for(const power of e.TALENTS)assert.ok(b.board.some(x=>e.color(x)===fruit&&e.power(x)===power));
  const replayed=ex.replay({...run,id:i,legend:fruit});
  assert.deepEqual(replayed.state.board,b.board);
  const pos=b.board.findIndex(x=>e.power(x)===e.TALENTS[0]);
  const target=pos%8===7?pos-1:pos+1;
  assert.ok(e.play(b,pos,target));assert.ok(b.counts.every(Number.isFinite));
  covered.add(fruit);
 }
}
assert.equal(covered.size,15);
for(let id=1000;id<=10000;id+=1000){
 const win={id,won:true,first:true,unspent:0,fusions:2,cascade:5};
 assert.equal(k.win(c,win),100+id/10);assert.equal(k.win(c,{...win,first:false}),0);
}
assert.equal(c.chain,10);k.win(c,{won:false});assert.equal(c.chain,0);
for(const group of ['last','fusion','cascade','milestones'])assert.equal(c[group].length,10);
assert.deepEqual(g.merge({crown:c},{crown:c}).crown.last,c.last);
assert.deepEqual(g.read(JSON.parse(JSON.stringify({crown:c}))).crown,c);
const rows=[['A','UG',80],['B','UG',20],['C','KE',60]].map(([tag,country,score])=>({tag,country,score,week:23,division:'rookie'}));
const place=k.championship(world,rows,'A',23,'rookie');
assert.equal(place.rank,1);assert.equal(place.gold,53);
assert.equal(k.championship(world,rows,'B',23,'rookie').gold,17);
assert.equal(k.championship(world,rows,'A',24,'rookie'),null);
for(const id of [1,264,603,3639,9990,10000]){
 const level=e.campaign(id),base=e.createState(level);
 for(const mode of ['points','goals']){
  const plan=k.plan(base,mode),b=e.cloneState(base);
  assert.equal(plan.steps.length,2);
  for(const pair of plan.steps)assert.ok(e.play(b,...pair));
  assert.equal(b.score,plan.delta);assert.deepEqual(base.board,level.board);
 }
}
assert.ok(k.heat('auto',3,-1)<k.heat('auto',1,-1));
assert.ok(k.heat('auto',0,90)<1);
console.log('Sunburst verified 15 legendary fruits, guardian spending, all 10 milestones, trophy persistence, country rewards, heat controls and 12 two-turn plans.');
async function test(){
 const a=Float32Array.from({length:24000},(_,i)=>i>4800&&i<13200?Math.sin(i*.2)*.27:0);
 const [from,to]=v.ends(a,24000);
 assert.ok(from>0&&from<.21&&to>.55&&to<.8);
 assert.equal(v.signal(a).clipped,0);a[0]=1;assert.equal(v.signal(a).clipped,1);
 const clip=new Blob([a],{type:'audio/wav'}),pass=crypto.randomUUID();
 const file=await v.pack(pass,[{id:'en-0',cut:[from,to],clip},{id:'lg-13-take2',cut:[0,1],clip}]);
 const entries=await v.unpack(pass,file);
 assert.equal(entries.length,2);assert.deepEqual(entries[0].cut,[from,to]);
 assert.deepEqual(await entries[0].clip.arrayBuffer(),a.buffer);
 await assert.rejects(v.unpack(pass+'x',file));
 const bad=new Uint8Array(await file.arrayBuffer());bad[bad.length-1]^=1;
 await assert.rejects(v.unpack(pass,new Blob([bad])));
 await assert.rejects(v.unpack(pass,await v.pack(pass,[{id:'../other',cut:[0,1],clip}])));
 console.log('Verified two-language voice pack, unchanged clip bytes, trim ranges, clipping, silence, wrong passphrase, tampering and invalid take rejection.');
}
test().catch(err=>{console.error(err);process.exitCode=1;});
