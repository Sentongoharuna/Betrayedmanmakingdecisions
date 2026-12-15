'use strict';
const c=require('./cup-core'),e=require('./engine'),assert=require('node:assert/strict');
const week=2900,rows=new Map();
for(const role of [0,1,2,3]){
  const l=e.routeBoard(e.generate(c.level(week,role)),c.kinds[role],'clean');
  const s=e.createState(l),moves=[];
  for(const m of l.solution){
    if(e.complete(s))break;
    assert.ok(e.play(s,...m));
    moves.push(m[0]*64+m[1]);
  }
  const r=c.verify({week,role,tag:'ABCD123'+role,team:'UG24',moves,score:999999},week);
  assert.ok(r);assert.equal(r.score,s.score);
  assert.equal(c.verify({...r,moves:[0]},week),null);
  assert.equal(c.verify({...r,team:'<bad>'},week),null);
  assert.equal(c.verify(r,week-1),null);
  assert.ok(c.add(rows,r));assert.ok(!c.add(rows,r));
  assert.equal(c.tables(rows.values(),week).teams[0].size,role+1);
}
const board=c.tables(rows.values(),week);
assert.equal(board.all.length,4);assert.equal(board.teams.length,1);
assert.equal(board.teams[0].score,board.all.reduce((n,r)=>n+r.score,0));
assert.equal(c.tables(rows.values(),week+1).teams.length,0);
assert.equal(c.tables(rows.values(),week+1).all.length,4);
console.log('Four Cup jobs verified by replay. Checked totals, duplicates, forged moves, weekly rollover and archive.');
