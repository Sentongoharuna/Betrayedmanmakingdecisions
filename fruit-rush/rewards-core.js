'use strict';

// Earned at input time, separately from the cosmetic particle count. The player
// can skip the entire finale without changing balances or replay data.
const FruitRewards = (() => {
  const e=typeof module==='undefined'?FruitEngine:require('./engine.js');
  const keys=['silver','bars','diamonds','smiles'];
  const cap=999999999;
  const read=raw=>Object.fromEntries(keys.map(k=>[k,Number.isSafeInteger(raw?.[k]) && raw[k]>=0?Math.min(cap,raw[k]):0]));
  const plus=(a,b)=>Object.fromEntries(keys.map(k=>[k,Math.min(cap,a[k]+b[k])]));
  const prices={silver:[650,'replant'],bars:[65,'harvest'],diamonds:[60,'giants'],smiles:[65,'water']};
  function redeem(wallet,supplies,key){
    if(!keys.includes(key))return false;
    const [cost,type]=prices[key];
    if(!Number.isSafeInteger(wallet[key])||wallet[key]<cost||!Number.isSafeInteger(supplies[type])||supplies[type]>=Number.MAX_SAFE_INTEGER)return false;
    wallet[key]-=cost;supplies[type]++;
    return true;
  }
  function wave(frame,n,fusion){
    if(!frame.hits.length)return read();
    return {silver:frame.hits.length*2+2,bars:1+Number(frame.hits.length>=4)+Number(!!fusion),
      diamonds:1+Number(frame.blasts.length>0)+Number(!!fusion),smiles:Math.min(n,5)};
  }
  function award(result){
    let total=read(),i=0;
    for(const f of result.frames)if(f.hits.length)total=plus(total,wave(f,++i,i===1&&result.fusion));
    return total;
  }
  function bonus(left){
    return {silver:12+4*left,bars:4+left,diamonds:3+Math.floor(left/2),smiles:4+left};
  }
  function add(journal,run,amount){
    const old=read(journal.treasure),next=plus(old,amount);
    const actual=Object.fromEntries(keys.map(k=>[k,next[k]-old[k]]));
    journal.treasure=next;
    run.treasure=plus(read(run.treasure),actual);
    return actual;
  }
  function earn(journal,run,move,result){
    if(!result||run.practice||run.duel||run.coached||!Number.isInteger(move)||move<1||move<=(run.lastPrizeMove||0))return null;
    run.lastPrizeMove=move;
    return add(journal,run,award(result));
  }
  function bank(journal,run,won,left){
    if(!won||run.practice||run.duel||run.coached||run.bonusPaid)return null;
    run.bonusPaid=true;
    return add(journal,run,bonus(left));
  }
  // The victory lap borrows just the fruit, colour palette and forked refill
  // stream. Goals, obstacles, route scripts, stars and the scored run are final.
  function finishMoves(source){
    if(!source.moves||!e.complete(source))return [];
    const copy=e.cloneState(source);
    copy.goals=[];copy.route=null;copy.crates.clear();copy.frost.clear();copy.nectar.clear();
    const turns=[];
    while(copy.moves>0){
      let pairs=e.legalMoves(copy.board);
      if(!pairs.length){if(!e.replant(copy))break;pairs=e.legalMoves(copy.board);}
      if(!pairs.length)break;
      const strength=([a,b])=>Number(!!e.power(copy.board[a]))+Number(!!e.power(copy.board[b]));
      const best=pairs.reduce((p,x)=>strength(x)>strength(p)?x:p,pairs[(turns.length*7+3)%pairs.length]);
      const before=copy.board.slice(),result=e.play(copy,...best,true);
      if(!result)break;
      const hit=result.frames.find(f=>f.hits.length);
      turns.push({before,pair:best,hits:hit?.hits||best,after:copy.board.slice(),left:copy.moves,combo:result.combo});
    }
    return turns;
  }
  return {read,keys,plus,wave,award,bonus,earn,bank,redeem,prices,finishMoves};
})();
if(typeof module!=='undefined')module.exports=FruitRewards;
