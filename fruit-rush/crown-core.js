'use strict';
const Crown26=(()=>{
  const game=typeof module==='undefined'?FruitEngine:require('./engine');
  const unique=(raw,limit=10000)=>[...new Set((Array.isArray(raw)?raw:[]).filter(v=>Number.isInteger(v)&&v>=1&&v<=limit))];
  const kinds=['last','fusion','cascade','milestones','spent','payouts'];
  const choices={ripening:['on','off'],dew:['cling','bounce'],pulp:['full','soft','off'],thermal:['auto','cool','manual'],film:['full','short','off'],fire:['colour','gold','off'],coin:['spin','classic'],vault:['open','quiet'],rumble:['varied','classic'],depth:['two','one'],light:['glow','neutral']};
  function read(v){
    v=v||{};const c={};
    for(const [k,a] of Object.entries(choices))c[k]=a.includes(v[k])?v[k]:a[0];
    for(const k of kinds)c[k]=unique(v[k],k==='payouts'?200000:10000);
    c.chain=Number.isSafeInteger(v.chain)&&v.chain>0?Math.min(10000,v.chain):0;
    c.fruit=Number.isInteger(v.fruit)&&v.fruit>=0&&v.fruit<15?v.fruit:0;
    c.armed=v.armed===true;
    c.inside=Array.from({length:15},(_,i)=>[0,1,2].includes(v.inside?.[i])?v.inside[i]:2);
    return c;
  }
  function merge(left,right){
    const a=read(left),b=read(right);
    for(const k of kinds)a[k]=[...new Set([...a[k],...b[k]])];
    return a;
  }
  function win(c,run){
    const {id,won,unspent,fusions,cascade,first}=run;
    if(!won){c.chain=0;return 0;}
    if(first)c.chain++;
    const add=k=>{if(!c[k].includes(id))c[k].push(id);};
    if(!unspent)add('last');
    if(fusions>=2)add('fusion');
    if(cascade>=5)add('cascade');
    if(id%1000===0&&!c.milestones.includes(id)){add('milestones');return 100+id/10;}
    return 0;
  }
  const shards=routes=>unique(routes.filter(x=>/^guardian:\d+$/.test(x)).map(x=>+x.slice(9))).filter(n=>n%50===0);
  function spare(c,routes){return shards(routes).filter(x=>!c.spent.includes(x));}
  function activate(s,id){
    if(!Number.isInteger(id)||id<0||id>14)return false;
    const trial=game.cloneState(s);
    // Bring rare fruit onto campaign boards outside its native palette.
    // Protect targets where possible and never create a pre-matched line.
    const protectedCells=new Set(game.goalTargets(trial));
    const plain=()=>trial.board.filter(v=>v===id).length;
    const donor=trial.board.map((v,i)=>i).filter(i=>trial.board[i]>=0&&!game.power(trial.board[i])&&trial.board[i]!==id)
      .sort((a,b)=>Number(protectedCells.has(a))-Number(protectedCells.has(b)));
    for(const i of donor){
      if(plain()>=2)break;
      const old=trial.board[i];trial.board[i]=id;
      if(game.runs(trial.board).length)trial.board[i]=old;
    }
    if(plain()<2)return false;
    if(!game.seedGiant(trial,id,0,'goal')||!game.seedGiant(trial,id,1,'edge'))return false;
    while(s.counts.length<=id)s.counts.push(0);
    s.board=trial.board;s.moves+=2;return true;
  }
  function equip(c,routes,s){
    const pool=spare(c,routes);
    if(!c.armed||pool.length<2||!activate(s,c.fruit))return null;
    c.spent.push(...pool.slice(0,2));c.armed=false;return c.fruit;
  }
  function championship(api,rows,who,week,division){
    const me=rows.find(r=>r.week===week&&r.tag===who&&r.division===division);
    if(!me?.country)return null;
    const leaders=api.table(rows,week,division,'country');
    const rank=leaders.findIndex(a=>a.name===me.country)+1;
    if(!rank)return null;
    const club=leaders[rank-1],counted=club.tags.includes(who);
    const share=counted?Math.min(1,me.score/Math.max(1,club.score)):0;
    const gold=5+Math.round(share*([0,60,45,30][rank]||20));
    return {rank,gold,share,counted,country:me.country,total:club.score,key:week*2+Number(division==='advanced')};
  }
  // Compare completed two-swap lines. Work on copies, including each refill RNG.
  function plan(s,mode='goals'){
    if(!s.moves||game.complete(s))return null;
    let best=null;
    function visit(prev,path){
      for(const pair of game.legalMoves(prev.board)){
        const next=game.cloneState(prev);
        if(!game.play(next,...pair))continue;
        const won=game.complete(next),steps=path.concat([pair]);
        if(!won&&next.moves&&steps.length===1){visit(next,steps);continue;}
        const delta=next.score-s.score;
        const goals=s.goals.reduce((a,g)=>a+(Math.min(g.amount,game.goalValue(next,g))-Math.min(g.amount,game.goalValue(s,g)))/Math.max(1,g.amount),0);
        const rank=(won?1e8+(2-steps.length)*1e6:0)+delta+(mode==='points'?0:2200*goals);
        if(!best||rank>best.rank)best={rank,delta,won,steps};
      }
    }
    visit(s,[]);return best;
  }
  const heat=(mode,status,forecast)=>mode==='cool'?.35:mode==='manual'?1:status>=3||forecast>=95?.28:status>=2||forecast>=78?.57:1;
  return {read,merge,win,shards,spare,equip,activate,championship,plan,choices,heat};
})();
if(typeof module!=='undefined')module.exports=Crown26;
