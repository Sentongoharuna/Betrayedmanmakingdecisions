'use strict';
const Grove25=(()=>{
  const game=typeof module==='undefined'?FruitEngine:require('./engine');
  const crown=typeof module==='undefined'?Crown26:require('./crown-core');
  const n=(v,m=1e7)=>Number.isSafeInteger(v)&&v>0&&v<=m?v:0;
  const set=(v,m=10000)=>[...new Set(Array.isArray(v)?v.filter(x=>n(x,m)):[])];
  const thresholds=[0,10,35,100,250,600,1200,2500];
  const stages=['Seed','Sprout','Sapling','Flower','First crop','Fruit tree','Orchard','Golden grove'];
  const at=(v,list)=>list.reduce((a,t,i)=>v>=t?i:a,0);
  const field=(x,list)=>list.includes(x)?x:list[0];
  function read(v={}){
    v=v||{};
    const t=v.tour;
    return {
      crown:crown.read(v.crown),golden:set(v.golden),stock:n(v.stock,10000),juiced:set(v.juiced),rooms:set(v.rooms,100),cups:set(v.cups),trees:set(v.trees,120),
      tagged:n(v.tagged,14),rating:n(v.rating,3000)||900,games:n(v.games),last:v.last===-1?-1:0,
      tries:Array.from({length:15},(_,i)=>n(v.tries?.[i],10000)),
      failed:n(v.failed,10000),failures:n(v.failures,10000),rated:set(v.rated),
      tour:n(t?.from,9996)&&n(t.next,10000)&&t.next>=t.from&&t.next<t.from+5?{from:t.from,next:t.next}:null,
      assist:field(v.assist,['off','adaptive','guided']),coach:field(v.coach,['goals','points','off']),
      style:field(v.style,['sun','moon','dawn']),glass:field(v.glass,['full','soft','off']),
      music:field(v.music,['rise','classic','drums']),wide:field(v.wide,['position','wide','off']),
      material:field(v.material,['dew','silk','original']),stages:v.stages!==false,
      speed:field(v.speed,['medium','short','long']),
      skins:Array.from({length:15},(_,i)=>n(v.skins?.[i],101)||71),
      sprays:Array.from({length:15},(_,i)=>field(v.sprays?.[i],['signature','splash','slice','off'])),
      gain:Array.from({length:15},(_,i)=>n(v.gain?.[i],101)||81)
    };
  }
  function merge(a,b){
    a=read(a);b=read(b);a.crown=crown.merge(a.crown,b.crown);
    for(const key of ['golden','juiced','rooms','trees','cups','rated'])a[key]=[...new Set(a[key].concat(b[key]))];
    if(b.games>a.games){a.rating=b.rating;a.games=b.games;}
    return a;
  }
  const tier=r=>['Seedling','Grower','Harvester','Expert','Master','Legend'][at(r,[0,950,1100,1400,1800,2250])];
  function assist(v,id){
    if(v.tour?.next===id)return 0;
    return v.assist==='guided'?4:v.assist==='adaptive'&&v.failed===id?Math.min(4,2*v.failures):0;
  }
  function award(g,a){
    const {id,won,stars,clean,assisted,left}=a,perfect=won&&stars===3&&clean&&!assisted;
    const prize={giants:0,harvest:0,water:0,gold:0,lines:[],perfect:false};
    if(!assisted&&!g.rated.includes(id)){
      const expect=1/(1+10**((860+Math.log10(id)*116-g.rating)/400));
      const value=won?Math.min(1,.33+.11*stars+.018*left+(clean?.12:0)):0;
      const old=g.rating;
      g.rating=Math.min(3000,Math.max(100,Math.round(old+42*(value-expect))));
      g.games++;g.rated.push(id);
      prize.rating=g.rating-old;
    }
    if(won){if(g.failed===id){g.failures=0;g.failed=0;}}
    else{g.failures=g.failed===id?g.failures+1:1;g.failed=id;}
    if(perfect&&!g.golden.includes(id)){
      g.golden.push(id);g.stock++;prize.perfect=true;prize.giants++;
      prize.lines.push('Perfect harvest · +1 golden Giant');
    }
    if(won&&a.juice&&!g.juiced.includes(id)){
      g.juiced.push(id);prize.gold+=3;prize.lines.push('Juice +3');
    }
    if(g.tour?.next===id){
      if(!won||assisted){g.tour=null;prize.lines.push('Run ended · try a fresh five');}
      else if(id-g.tour.from===4){
        if(!g.cups.includes(g.tour.from)){
          g.cups.push(g.tour.from);prize.harvest++;prize.gold+=50;
          prize.lines.push('Five unbeaten · +50 gold and 1 Harvest');
        }
        g.tour=null;
      }else{g.tour.next++;prize.lines.push('Unbeaten · '+(g.tour.next-g.tour.from)+' of 5');}
    }
    return prize;
  }
  function rooms(progress,opened){
    const counts=new Uint8Array(100);
    for(const [k,v] of Object.entries(progress))if(v&&n(+k,10000))counts[Math.floor((k-1)/100)]++;
    const available=[];counts.forEach((count,i)=>{if(count===100&&!opened.includes(i+1))available.push(i+1);});
    return available;
  }
  function chest(g,progress,room,choice){
    if(!rooms(progress,g.rooms).includes(room)||![0,1,2].includes(choice))return null;
    g.rooms.push(room);
    return [{gold:100+room},{giants:2+Math.floor(room/25)},{harvest:4,water:3}][choice];
  }
  function tree(g,i,counts,collect=false){
    const amount=counts[i]||0,stage=at(amount,thresholds);
    let payout=0;
    for(let s=1;s<=stage;s++){
      const code=8*i+s;
      if(!g.trees.includes(code)){payout+=s*2;if(collect)g.trees.push(code);}
    }
    return {stage,amount,title:stages[stage],payout,next:thresholds[stage+1]};
  }
  function probe(s,move,preference){
    const next=game.cloneState(s),r=game.play(next,...move);
    if(!r)return null;
    const delta=next.score-s.score,won=game.complete(next);
    const gains=s.goals.map(goal=>{
      const remaining=Math.max(0,goal.amount-game.goalValue(s,goal));
      return Math.max(0,Math.min(remaining,game.goalValue(next,goal)-game.goalValue(s,goal)));
    });
    const benefit=gains.reduce((sum,x,j)=>sum+x/s.goals[j].amount,0);
    const rank=(won?1e7:0)+delta+benefit*(preference==='points'?0:1250);
    return {rank,gains,won,move,delta,combo:r.combo};
  }
  function evaluate(s,move,pref,turn){
    if(pref==='off'||!s.moves)return null;
    const actual=probe(s,move,pref);
    if(!actual||actual.won)return null;
    let best=actual;
    for(const pair of game.legalMoves(s.board)){
      const option=probe(s,pair,pref);
      if(option&&option.rank>best.rank)best=option;
    }
    return best.rank>actual.rank+25?{actual,best,turn,diff:best.rank-actual.rank}:null;
  }
  return {read,merge,tier,assist,award,rooms,chest,tree,evaluate,thresholds};
})();
if(typeof module!=='undefined')module.exports=Grove25;
