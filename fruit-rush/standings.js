'use strict';
const World25=(()=>{
  const ex=typeof module==='undefined'?OrchardExpedition:require('./expedition');
  const countries='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
  const url='https://raw.githubusercontent.com/Sentongoharuna/Betrayedmanmakingdecisions/fruit-rush-records/standings.json';
  const enc=new TextEncoder();
  const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
  const raw=s=>Uint8Array.from(s.match(/../g),v=>parseInt(v,16));
  const body=r=>enc.encode(JSON.stringify(['Fruit Rush · 25',r.week,r.division,r.country,r.team,r.moves]));
  const tag=async key=>hex(await crypto.subtle.digest('SHA-256',raw(key))).slice(0,24);
  const id=r=>r.week+'/'+r.division+'/'+r.tag;
  const alg={name:'ECDSA',namedCurve:'P-256'},sig={name:'ECDSA',hash:'SHA-256'};
  const generate=()=>crypto.subtle.generateKey(alg,false,['sign','verify']);
  async function sign(pair,card,country,team){
    const key=hex(await crypto.subtle.exportKey('raw',pair.publicKey));
    const row={key,tag:await tag(key),week:card.week,division:card.division,country,team,moves:card.actions.map(m=>m[1]*64+m[2])};
    row.signature=hex(await crypto.subtle.sign(sig,pair.privateKey,body(row)));
    return row;
  }
  async function check(r,now){
    try{
      if(!r||typeof r!=='object')return null;
      const {key,week,division,country,team,moves,signature}=r;
      if(!Number.isInteger(week)||week<1||week>now||!['rookie','advanced'].includes(division)||
        !Array.isArray(moves)||!moves.length||moves.length>64||!moves.every(m=>Number.isInteger(m)&&m>=0&&m<4096)||
        (country!==''&&!countries.includes(country))||typeof team!=='string'||!/^([A-Z0-9]{4,10})?$/.test(team)||
        typeof signature!=='string'||!/^[a-f0-9]{128}$/.test(signature)||typeof key!=='string'||!/^04[a-f0-9]{128}$/.test(key)||
        await tag(key)!==r.tag)return null;
      const pub=await crypto.subtle.importKey('raw',raw(key),alg,false,['verify']);
      if(!await crypto.subtle.verify(sig,pub,raw(signature),body(r)))return null;
      const card=ex.verifyCard({week,division,version:2,actions:moves.map(m=>['swap',m>>6,m&63])},week);
      if(!card)return null;
      return {key,week,division,country,team,tag:r.tag,moves:moves.slice(),signature,score:card.score,remaining:card.moves};
    }catch{return null;}
  }
  const compare=(a,b)=>b.score-a.score||b.remaining-a.remaining||a.signature.localeCompare(b.signature);
  function add(rows,r){
    if(!r)return false;
    const k=id(r),old=rows.get(k);
    if(old&&compare(old,r)<=0)return false;
    rows.set(k,r);return true;
  }
  // Limit each group to its best four distinct authenticated profiles per week.
  function table(rows,week,division,mode){
    const best=new Map();
    for(const row of rows){
      if(row.division!==division||mode!=='all'&&week!==row.week)continue;
      const old=best.get(row.tag);
      if(!old||compare(old,row)>0)best.set(row.tag,row);
    }
    const players=[...best.values()].sort(compare);
    if(!['country','team'].includes(mode))return players;
    const groups=new Map();
    for(const row of players){
      const name=row[mode];if(!name)continue;
      const group=groups.get(name)||{name,count:0,score:0,tags:[]};
      if(group.count<4){group.count++;group.score+=row.score;group.tags.push(row.tag);}
      groups.set(name,group);
    }
    return [...groups.values()].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
  }
  return {url,countries,sign,generate,check,add,table,id,tag,hex};
})();
if(typeof module!=='undefined')module.exports=World25;
