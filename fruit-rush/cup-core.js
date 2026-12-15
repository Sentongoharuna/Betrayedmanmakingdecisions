'use strict';
const CloudCup=(()=>{
  const e=typeof module==='undefined'?FruitEngine:require('./engine');
  const ex=typeof module==='undefined'?OrchardExpedition:require('./expedition');
  const kinds=['orchid','prismfall','press','guardian'];
  const slots=['Gardener','Picker','Juicer','Keeper'];
  const tagOk=x=>typeof x==='string'&&/^[0-9A-F]{8}$/.test(x);
  const teamOk=x=>typeof x==='string'&&/^[A-Z0-9]{4,10}$/.test(x);
  const level=(week,role)=>1+((week*97+role*223)%10000);
  // Scores, stars, level numbers and rewards never come from the wire.
  function verify(v,now){
    if(!tagOk(v?.tag)||!teamOk(v.team)||!Number.isInteger(v.role)||v.role<0||v.role>3||
      !Number.isInteger(v.week)||v.week<1||v.week>now||!Array.isArray(v.moves)||!v.moves.length||v.moves.length>50||
      !v.moves.every(m=>Number.isInteger(m)&&m>=0&&m<4096))return null;
    const {week,role,tag,team,moves}=v;
    const id=level(week,role),variant=kinds[role],actions=moves.map(m=>['swap',m>>6,m&63]);
    const r=ex.replay({id,variant,actions,week:null,day:null,practice:true,routeModifier:'clean'});
    if(!r?.won)return null;
    return {tag,week,team,role,moves,score:r.state.score,stars:r.state.moves>=6?3:r.state.moves>=3?2:1};
  }
  const key=r=>r.week+'/'+r.tag;
  function add(map,r){
    if(!r)return false;
    const k=key(r),old=map.get(k);
    if(old&&(old.score>r.score||old.score===r.score&&JSON.stringify(old)<=JSON.stringify(r)))return false;
    map.set(k,r);return true;
  }
  function tables(rows,week){
    const teams=new Map(),all=new Map();
    for(const row of rows){
      const prior=all.get(row.tag);
      if(!prior||row.score>prior.score)all.set(row.tag,row);
      if(row.week!==week)continue;
      const a=teams.get(row.team)??{team:row.team,seats:[null,null,null,null],score:0,size:0};
      const prev=a.seats[row.role];
      if(!prev||row.score>prev.score||row.score===prev.score&&row.tag<prev.tag){
        a.seats[row.role]=row;a.score+=row.score-(prev?.score||0);if(!prev)a.size++;
      }
      teams.set(row.team,a);
    }
    return {teams:[...teams.values()].sort((a,b)=>b.score-a.score||a.team.localeCompare(b.team)),
      all:[...all.values()].sort((a,b)=>b.score-a.score||a.tag.localeCompare(b.tag))};
  }
  const legacyPrefix='fruitrush/ug/24/cup/';
  const encoder=new TextEncoder(),decoder=new TextDecoder();
  function field(text){
    const b=encoder.encode(text);return [b.length>>8,b.length&255,...b];
  }
  function connect({receive,change,signed=false},Socket=WebSocket){
    const prefix=signed?'fruitrush/ug/25/signed/':legacyPrefix;
    const channel=r=>signed?r.week+'/'+r.tag+'-'+r.division:key(r);
    const ws=new Socket('wss://broker.emqx.io:8084/mqtt','mqtt');
    ws.binaryType='arraybuffer';
    let bytes=[],connected=false,beat,closed=false;
    const stop=reason=>{
      if(closed)return;
      closed=true;connected=false;clearInterval(beat);clearTimeout(timeout);
      ws.close();change(false,reason||'Offline · saved results retained');
    };
    const timeout=setTimeout(()=>{if(!connected)stop('Could not reach relay · try again');},12000);
    function send(type,data){
      let n=data.length,packet=[type];
      do{const b=n%128;n=Math.floor(n/128);packet.push(b+(n?128:0));}while(n);
      if(ws.readyState===1)ws.send(Uint8Array.from([...packet,...data]));
    }
    ws.onopen=()=>{
      const tag=[...crypto.getRandomValues(new Uint8Array(8))].map(x=>x.toString(16).padStart(2,'0')).join('');
      send(16,[...field('MQTT'),4,2,0,50,...field('cf24'+tag)]);
    };
    ws.onclose=ws.onerror=()=>stop('Offline · reconnect to sync');
    ws.onmessage=event=>{
      if(closed||event.data.byteLength>524288)return;
      for(const x of new Uint8Array(event.data))bytes.push(x);
      let offset=0;
      while(bytes.length-offset>=2){
        let i=offset+1,n=0,m=1,b;
        do{if(i>=bytes.length){bytes=bytes.slice(offset);return;}
          b=bytes[i++];n+=(b&127)*m;m*=128;if(m>2097152||n>2048)return stop('Invalid relay packet');
        }while(b&128);
        if(bytes.length<i+n)break;
        const type=bytes[offset]>>4,part=bytes.slice(i,i+n);offset=i+n;
        if(type===2){
          if(part[1]!==0)return stop('Relay unavailable');
          send(130,[0,1,...field(prefix+'+/+'),0]);
        }else if(type===9){
          if(part[2]!==0)return stop('Subscription failed');
          if(!connected){connected=true;change(true,'Online · verified results');beat=setInterval(()=>send(192,[]),22000);}
        }else if(type===3&&connected){
          const bytes=Uint8Array.from(part),pos=2+part[0]*256+part[1];
          try{
            const row=JSON.parse(decoder.decode(bytes.slice(pos)));
            if(decoder.decode(bytes.slice(2,pos))===prefix+channel(row))receive(row);
          }catch{}
        }
      }
      bytes=bytes.slice(offset);
    };
    return {stop,send(r){
      if(!connected)return false;
      const {week,team,role,tag,moves}=r;
      send(49,[...field(prefix+channel(r)),...encoder.encode(JSON.stringify(signed?r:{week,team,role,tag,moves}))]);return true;
    }};
  }
  return {kinds,slots,teamOk,verify,level,connect,key,tables,add};
})();
if(typeof module!=='undefined')module.exports=CloudCup;
