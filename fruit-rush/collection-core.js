'use strict';
// Only campaign inputs and the receipt enter a chapter record. Replay them against
// the saved board fingerprint before drawing a trophy. No recordings travel here.
const Collection27=(()=>{
  const num=(v,max=1e9)=>Number.isSafeInteger(v)&&v>=0&&v<=max?v:0;
  const chapter=id=>Math.floor((id-1)/1000);
  const keys=['silver','bars','diamonds','smiles'];
  function capture(r){
    if(!r?.full||!num(r.id,10000)||!Array.isArray(r.actions)||!r.actions.length||
       r.actions.length>1000||!(/^[a-f0-9]{8}$/).test(r.boardProof))return null;
    const run={id:r.id,day:null,week:null,full:true,boardProof:r.boardProof,actions:[]};
    for(const a of r.actions){
      if(!Array.isArray(a)||!['swap','harvest','water','replant'].includes(a[0])||a.length>3||
        !a.slice(1).every(n=>Number.isInteger(n)&&n>=0&&n<64))return null;
      run.actions.push([...a]);
    }
    if([2,4].includes(r.assist))run.assist=r.assist;
    if(r.seed)run.seed=true;
    if(['advantage','alternate'].includes(r.advantage))run.advantage=r.advantage;
    if(r.giant){
      const {fruit,mode,placement,exact}=r.giant;
      if(!['center','edge','goal'].includes(placement))return null;
      run.giant={fruit:num(fruit,14),mode:mode==null?null:num(mode,1),placement,exact:exact==null?null:num(exact,63)};
      if(r.gilded)run.gilded=true;
    }
    if(r.legend!==undefined)run.legend=num(r.legend,14);
    return run;
  }
  function record(item){
    const run=capture(item?.run);
    if(!run)return null;
    return {run,score:num(item.score),stars:num(item.stars,3)||1,gold:num(item.gold),
      hero:num(item.hero,14),medal:item.medal?{goal:num(item.medal.goal,31),was:num(item.medal.was),now:num(item.medal.now)}:null,
      reward:Object.fromEntries(keys.map(k=>[k,num(item.reward?.[k])]))};
  }
  function read(raw){
    const r=raw||{},losses={};
    for(const [id,row] of Object.entries(r.losses||{})){
      if(!num(+id,10000)||String(+id)!==id||!row?.count)continue;
      losses[id]={count:num(row.count,2),goal:num(row.goal,31),was:num(row.was)};
    }
    return {losses,medals:[...new Set((Array.isArray(r.medals)?r.medals:[]).filter(i=>num(i,10000)))],
      chapters:Array.from({length:10},(_,i)=>{
        const x=record(r.chapters?.[i]);return x&&chapter(x.run.id)===i?x:null;
      }),last:record(r.last),detail:Array.from({length:15},(_,i)=>[0,1,2].includes(r.detail?.[i])?r.detail[i]:2),
      pulse:[0,1,2,3].includes(r.pulse)?r.pulse:2,lead:r.lead!==false,adaptive:r.adaptive!==false,
      trails:r.trails!==false,theme:r.theme!==false,poster:r.poster===true};
  }
  function rank(x){return x?x.stars*1e10+x.score:0;}
  function merge(a,b){
    a.medals=[...new Set([...a.medals,...b.medals])];
    for(const [i,x] of b.chapters.entries())if(rank(x)>rank(a.chapters[i]))a.chapters[i]=x;
    a.last??=b.last;
    for(const [id,x] of Object.entries(b.losses))if(!a.losses[id]||a.losses[id].count<x.count)a.losses[id]=x;
    for(const id of a.medals)delete a.losses[id];
  }
  function earn(a,id,won,clean,goals){
    const prev=a.losses[id];
    if(a.medals.includes(id))return null;
    if(!won){
      const goal=goals.findIndex(g=>g.value<g.target);
      if(goal>=0)a.losses[id]={count:Math.min(2,1+(prev?.count||0)),goal,was:goals[goal].value};
      return null;
    }
    delete a.losses[id];
    if(clean&&prev?.count===2&&goals[prev.goal]?.value>=goals[prev.goal].target){
      a.medals.push(id);return {goal:prev.goal,was:prev.was,now:goals[prev.goal].value};
    }
    return null;
  }
  function save(a,item){
    const entry=record(item);if(!entry)return;
    a.last=entry;
    const i=chapter(entry.run.id);
    if(rank(entry)>=rank(a.chapters[i]))a.chapters[i]=entry;
  }
  return {read,earn,save,merge,chapter};
})();
if(typeof module!=='undefined')module.exports=Collection27;
