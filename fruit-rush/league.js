'use strict';
(() => {
  const native=window.OrchardDevice, panel=$('market');
  const profile=profileBook.active;
  const key=name=>profileStorage('fruit-rush-'+name+'-22');
  const read=(name,backup)=>{try{return JSON.parse(localStorage.getItem(key(name)))??backup;}catch{return backup;}};
  const store=(name,value)=>{try{localStorage.setItem(key(name),JSON.stringify(value));return true;}catch{return false;}};
  const text=(id,value)=>{$(id).textContent=value;};
  const week=()=>expedition.weekOf(FruitJournal.dayNumber());
  let host=false, paired=false, race=null, selection, gameRace=null;
  const address=$('m-address'),ready=$('m-go');
  const say=s=>{text('m-lan-msg',s);if(gameRace)text('market-live',s);};
  function send(type,body){native?.raceSend?.(JSON.stringify({type,body}));}
  window.pearlSend=send;
  window.pearlPaired=()=>paired&&!gameRace;
  window.pearlProgress=()=>{
    if(window.leagueRace()&&paired)send('progress',activeRun.actions.map(a=>a.slice(0,3)));
  };
  let again=null;
  function rematch(){
    if(!paired||!race?.local||!race?.other||!race.me||!race.them||!$('result').open)return;
    const next={id:race.id,kind:race.kind};
    gameRace=null;race=next;again=null;
    $('result').close();panel.showModal();begin();
  }
  window.raceAgain=holder=>{
    if(!window.leagueRace())return;
    const prior=race;
    again=document.createElement('button');again.textContent='Request rematch';
    again.onclick=()=>{
      if(!paired||race!==prior)return;
      race.me=true;again.disabled=true;again.textContent='Waiting for rival…';send('again',race.id);rematch();
    };
    holder.append(again);
  };
  function reset(){
    if(again){again.disabled=true;again.textContent='Disconnected';again=null;}
    window.pearlDisconnect?.();
    native?.raceClose?.();host=paired=false;gameRace=race=null;
    ready.hidden=true;address.textContent='';$('market-live').hidden=true;
  }
  function raceResult(){
    if(!race)return '';
    const player=race.local,other=race.other;
    if(!player||!other)return (player?'You '+player.score+' · ':'')+(other?'Opponent '+other.score+' · ':'')+'Waiting for the finish';
    const diff=Number(player.won)-Number(other.won)||player.score-other.score||player.moves-other.moves;
    return 'You '+player.score+' · Opponent '+other.score+' · '+(diff>0?'You won':diff<0?'Opponent won':'Draw');
  }
  function standings(){
    const result=raceResult();say(result);
    if($('result').open && race?.local)text('m-earned',result);
  }
  function begin(){
    if(!race||!paired||!panel.open)return;
    panel.close();
    start(race.id,true,null,false,null,null,null,null,{variant:race.kind,modifier:'clean'});
    gameRace=activeRun;
    window.pearlDisconnect?.();
    $('market-live').hidden=false;
    say('Nearby race · Same board · Boosters off');
  }
  const movesOK=actions=>Array.isArray(actions)&&actions.length<=64&&actions.every(a=>Array.isArray(a)&&a.length===3&&a[0]==='swap'&&a.slice(1).every(i=>Number.isInteger(i)&&i>=0&&i<64));
  window.marketPacket=s=>{
    if(s.startsWith('room:')){address.textContent=s.slice(5);window.pearlInvite?.(s.slice(5));say('Enter this address and code on the second phone.');return;}
    if(s==='closed'){
      const done=race?.local&&race?.other?raceResult():'Connection ended. Check Wi-Fi and the room address.';
      reset();say(done);return;
    }
    if(s==='paired'){
      paired=true;window.pearlTrading?.();
      if(host){send('offer',selection);say('Waiting for the other player…');}else say('Connected · waiting for level');
      return;
    }
    if(!paired||!s.startsWith('packet:'))return;
    try{
      const {type,body}=JSON.parse(s.slice(7));
      if(type==='again'&&gameRace&&race?.id===body){
        race.them=true;if(again&&!race.me)again.textContent='Accept rematch';rematch();return;
      }
      if(type==='trade'&&!gameRace){window.pearlTradePacket?.(body);return;}
      if(type==='progress'&&gameRace&&race&&!race.other&&movesOK(body)&&body.length>(race.progress||0)){
        const p=expedition.replay({day:null,week:null,id:race.id,variant:race.kind,routeModifier:'clean',practice:true,actions:body});
        if(p){
          race.progress=body.length;
          const goals=p.state.goals;
          const done=goals.reduce((v,g)=>v+Math.min(1,engine.goalValue(p.state,g)/g.amount),0);
          say('Rival · '+p.state.score+' points · '+p.state.moves+' moves left · '+Math.floor(done*100/goals.length)+'%');
        }
        return;
      }
      if(type==='offer'&&!host&&!race&&engine.markets.includes(body.kind)&&Number.isInteger(body.id)&&body.id>0&&body.id<=10000){
        race={id:body.id,kind:body.kind};
        say(engine.routeModes[body.kind].title+' · Level '+body.id);
        ready.hidden=false;ready.textContent='Ready to race';
      }else if(type==='ready'&&host&&!race){
        race={...selection};ready.hidden=false;ready.textContent='Start together';say('Both phones connected');
      }else if(type==='start'&&!host&&race&&ready.hidden&&!gameRace)begin();
      else if(type==='finish'&&gameRace&&race&&!race.other&&movesOK(body)){
        const check=expedition.replay({day:null,week:null,id:race.id,variant:race.kind,routeModifier:'clean',practice:true,actions:body});
        if(check){
          race.other={score:check.state.score,moves:check.state.moves,won:check.won};
          standings();rematch();
        }
      }
    }catch{}
  };
  ready.onclick=()=>{if(!paired||!race)return;ready.hidden=true;if(host){send('start');begin();}else{send('ready');say('Ready · waiting for host');}};
  $('m-host').onclick=()=>{
    reset();host=true;say('Opening a room…');native.raceOpen('');
  };
  $('m-join').onclick=()=>{
    const code=$('m-room').value.trim();
    if(!/^\d{1,3}(\.\d{1,3}){3}:\d{4,5}#\d{6}$/.test(code)){say('Enter the full address including the six digits after #.');return;}
    reset();say('Connecting…');native.raceOpen(code);
  };
  $('m-end').onclick=()=>{reset();say('Disconnected');};
  window.leagueRound=()=>{if(gameRace&&activeRun!==gameRace)reset();};
  window.leagueRace=()=>!!race&&gameRace===activeRun;
  window.leagueFinish=won=>{
    if(won&&weeklyWeek===week()&&!activeRun.duel){
      const verified=expedition.scoreCard(activeRun);
      if(verified){
        const day=FruitJournal.dayNumber();
        store('played-'+verified.division,{day,actions:JSON.stringify(verified.actions)});
        window.pearlRecord?.(code,day,verified.division,verified.score);
      }
    }
    if(connected && won && weeklyWeek===week()&&!activeRun.duel)publish();
    if(!window.leagueRace())return '';
    race.local={score:state.score,moves:state.moves,won};
    send('finish',activeRun.actions.map(a=>a.slice(0,3)));standings();return raceResult();
  };

  // Public beta. The wire format contains only a random tag, week, division and swaps.
  const generateTag=()=>[...crypto.getRandomValues(new Uint8Array(4))].map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();
  const code=read('player',null)||generateTag();
  store('player',code);window.pearlTag=code;
  const friends=new Set(read('friends',[]));
  let filter=false, socket, ping, liveWeek, connected=false;
  const scoreboard=new Map();
  const division=$('m-division'),tagPattern=/^[A-F0-9]{8}$/;
  const checked=new Set();
  const status=s=>text('m-wstatus',s);
  function accept(row){
    if(typeof row?.tag!=='string'||!tagPattern.test(row.tag)||row.week!==week()||!['rookie','advanced'].includes(row.division)||!movesOK(row.actions))return;
    const token=row.tag+row.division+JSON.stringify(row.actions)+'-'+row.day;
    if(checked.has(token))return;
    if(checked.size>300)checked.clear();
    checked.add(token);
    const card=expedition.verifyCard({version:2,week:row.week,division:row.division,actions:row.actions},week());
    if(!card)return;
    if(Number.isInteger(row.day)&&expedition.weekOf(row.day)===week())window.pearlRecord?.(row.tag,row.day,card.division,card.score);
    const id=row.tag+card.division;
    const prior=scoreboard.get(id);
    if(prior&&compareRuns(card,prior)<=0)return;
    scoreboard.set(id,{tag:row.tag,day:row.day,week:row.week,score:card.score,moves:card.moves,division:card.division,actions:card.actions});
    if(scoreboard.size>90){
      const tail=[...scoreboard.entries()].filter(([,s])=>s.tag!==code&&!friends.has(s.tag)).sort((a,b)=>a[1].score-b[1].score);
      if(tail.length)scoreboard.delete(tail[0][0]);
    }
  }
  function render(){
    text('m-tag','My friend code · '+code);
    const list=[...scoreboard.values()].filter(s=>s.week===week()&&s.division===division.value&&(!filter||friends.has(s.tag)||s.tag===code))
      .sort((a,b)=>b.score-a.score||b.moves-a.moves);
    $('m-world').replaceChildren(...list.map(row=>{
      const li=document.createElement('li');
      li.textContent=(row.tag===code?'You':friends.has(row.tag)?'★ '+row.tag:row.tag)+' · '+number(row.score)+' · '+row.moves+' moves left';return li;
    }));
    if(!list.length)text('m-world','No verified finishes in this division yet.');
    text('m-filter','Friends only · '+(filter?'On':'Off'));
    store('scores',[...scoreboard.values()]);
  }
  function personal(){
    return [supplies.expedition.latest,supplies.expedition.advanced].filter(c=>c?.week===week()).map(c=>({
      tag:code,week:week(),division:c.division,actions:c.actions.map(a=>a.slice(0,3)),
      day:read('played-'+c.division,{}).actions===JSON.stringify(c.actions)?read('played-'+c.division,{}).day:undefined
    }));
  }
  let loaded=false;
  window.leaguePanel=(id,city)=>{
    if(!paired){selection={id,kind:engine.markets[city]};text('m-host','Host level '+id);}
    if(!native?.raceOpen){$('m-host').disabled=$('m-join').disabled=true;say('Nearby races are available in the Android app.');}
    if(!loaded){for(const row of read('scores',[]))accept(row);loaded=true;}
    personal().forEach(accept);render();
    if(!connected)status('Offline · Saved results for this week');
  };
  division.onchange=render;
  $('m-filter').onclick=()=>{filter=!filter;render();};
  $('m-add').onclick=()=>{
    const tag=$('m-peer').value.trim().toUpperCase();
    if(!tagPattern.test(tag)||tag===code){status('Enter another player’s eight-character code.');return;}
    if(friends.has(tag)){friends.delete(tag);status(tag+' removed.');}
    else{friends.add(tag);status(tag+' added. Enter again to remove.');}
    store('friends',[...friends]);filter=true;render();
  };
  $('m-week').onclick=()=>{panel.close();startWeekly(week(),division.value);};
  const encode=s=>[...new TextEncoder().encode(s)];
  function field(s){const b=encode(s);return [b.length>>8,b.length&255,...b];}
  function packet(type,payload=[]){
    if(socket?.readyState!==1)return;
    const buf=[type];let n=payload.length;
    do{const k=n%128;n=Math.floor(n/128);buf.push(k|(n?128:0));}while(n);
    socket.send(Uint8Array.from(buf.concat(payload)));
  }
  const topic=()=> 'fruitrush/ug/22/weekly/'+liveWeek;
  let nextPublish=0;
  function publish(){
    if(!connected||week()!==liveWeek)return;
    for(const row of personal()){
      accept(row);packet(48,[...field(topic()),...encode(JSON.stringify(row))]);
    }
    nextPublish=Date.now()+8000;render();
  }
  function leave(reason){
    connected=false;clearInterval(ping);
    if(socket){const closing=socket;socket=null;closing.close();}
    status(reason);text('m-connect','Join live');
  }
  function connect(){
    if(socket)return leave('Offline · This week’s scores are saved on this phone.');
    liveWeek=week();status('Connecting to EMQX…');text('m-connect','Leave live');
    const ws=socket=new WebSocket('wss://broker.emqx.io:8084/mqtt','mqtt');
    ws.binaryType='arraybuffer';
    let bytes=[],lastSecond=0,received=0;
    ws.onopen=()=>{if(ws===socket)packet(16,[...field('MQTT'),4,2,0,50,...field('fr22'+generateTag())]);};
    ws.onmessage=event=>{
      if(socket!==ws||event.data.byteLength>16000)return;
      bytes.push(...new Uint8Array(event.data));
      if(bytes.length>20000)return leave('Request too large · tap Join live to retry.');
      while(bytes.length>=2){
        let i=1,len=0,step=1,b;
        do{
          if(i>=bytes.length)return;
          b=bytes[i++];len+=(b&127)*step;step*=128;
          if(i>5||len>8192)return leave('Relay packet rejected.');
        }while(b&128);
        if(bytes.length<i+len)return;
        const type=bytes[0],part=bytes.slice(i,i+len);bytes=bytes.slice(i+len);
        if(type===32){
          if(part[1]!==0)return leave('Relay unavailable.');
          packet(130,[0,1,...field(topic()),0]);
        }else if(type===144){
          if(part[2]!==0)return leave('Relay unavailable.');
          connected=true;status('Live · Replay-checked scores this week');
          packet(48,[...field(topic()),...encode('join')]);publish();
          ping=setInterval(()=>{if(week()!==liveWeek)leave('New week · join again.');else packet(192);},24000);
        }else if(type===48&&connected){
          const sec=Math.floor(Date.now()/1000);
          if(sec!==lastSecond){lastSecond=sec;received=0;}
          if(++received>10)continue;
          const offset=2+256*part[0]+part[1];
          if(offset>=part.length||part.length-offset>2400)continue;
          const body=new TextDecoder().decode(new Uint8Array(part.slice(offset)));
          if(body==='join'){if(Date.now()>nextPublish)publish();continue;}
          try{accept(JSON.parse(body));render();}catch{}
        }
      }
    };
    ws.onclose=()=>{if(ws===socket)leave('Connection closed · try again when online.');};
    ws.onerror=()=>{if(ws===socket)leave('Relay offline · saved scores remain available.');};
    setTimeout(()=>{if(ws===socket&&!connected)leave('Could not reach the relay.');},10500);
  }
  $('m-connect').onclick=()=>{try{connect();}catch{leave('Relay unavailable on this device.');}};
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&socket)leave('League paused · join again to share.');});
  window.addEventListener('pagehide',()=>{if(socket)leave('Offline');native?.raceClose?.();});
  $('m-sync').onclick=()=>{panel.close();$('home-backup').click();$('journey-cloud').open=true;$('journey-cloud').scrollIntoView();};

  // A linked document remains scoped to its Android profile. A changed revision
  // is compared before writing. Divergent saves always use the existing recovery UI.
  const auto=$('m-auto');
  const syncNote=s=>text('m-cloud-note',s);
  auto.checked=!!read('automatic',false);
  if(!native?.readCloudSave){auto.disabled=true;syncNote('Choose a cloud document in the Android app to sync.');}
  let syncing=false,writing=null;
  function fingerprint(value){
    const plain=JSON.stringify([value.progress,value.supplies,value.extras??{},value.run??null]);
    let hash=2166136261;
    for(let i=0;i<plain.length;i++) hash=Math.imul(hash^plain.charCodeAt(i),16777619);
    return plain.length+'-'+(hash>>>0).toString(16);
  }
  const manual=window.journeyCloudCompared, report=window.journeyCloudStatus;
  function reviewSync(message){
    syncNote(message);window.valleyCloudChanged?.('changed');
  }
  window.journeyCloudCompared=raw=>{
    if(!syncing||!auto.checked){syncing=false;return manual(raw);}
    syncing=false;
    const local=saveEnvelope(true), localID=fingerprint(local);
    const other=raw?expedition.parseBackup(raw):null;
    if(raw&&!other)return reviewSync('Linked file is invalid. Compare before continuing.');
    const remoteID=other?fingerprint(other):null;
    const prior=read('synced',null);
    if(other&&localID===remoteID){store('synced',localID);syncNote('Progress matches the linked file.');return;}
    if(other&&(!prior||remoteID!==prior)){
      if(prior===localID&&$('home').open&&!local.run&&!other.run&&!busy&&window.forgeCheckpoint?.('Before cloud sync')){
        const merged=expedition.mergeSave(local,other);
        if(fingerprint(merged)===localID)return reviewSync('The cloud has different supplies. Compare the files to choose your save.');
        try{
          localStorage.setItem(slotKey,JSON.stringify(merged));
          store('synced',remoteID);location.reload();return;
        }catch{}
      }
      return reviewSync('Progress changed on the other device. Compare, merge or select a save before publishing.');
    }
    if(other&&prior===remoteID&&$('home').open){syncNote('Linked save checked · Automatic upload after wins.');return;}
    if(!other&&prior)return reviewSync('The linked document was emptied. Check it before replacing it.');
    writing=localID;
    native.writeCloudSave(profile,JSON.stringify(local));
  };
  window.journeyCloudStatus=message=>{
    syncing=false;
    if(writing && message==='Profile saved to the linked file.'){
      store('synced',writing);
      syncNote('Progress synced · '+new Date().toLocaleTimeString());
    }else if(writing)reviewSync(message);
    writing=null;report(message);
  };
  window.marketSync=()=>{
    if(!auto.checked||syncing||writing||!native?.hasCloudSave?.(profile))return;
    syncing=true;native.readCloudSave(profile);
  };
  auto.onchange=()=>{
    if(auto.checked&&!native?.hasCloudSave?.(profile)){auto.checked=false;syncNote('Create or link a cloud file first.');return;}
    store('automatic',auto.checked);
    if(auto.checked)window.marketSync();else {syncing=false;syncNote('Automatic sync off. You can still compare saves.');}
  };
  $('journey-cloud-read').addEventListener('click',()=>{syncing=false;},true);
  $('journey-cloud-write').addEventListener('click',()=>{writing=fingerprint(saveEnvelope(true));},true);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&$('home').open)window.marketSync();});
  setTimeout(()=>{if($('home').open)window.marketSync();},1000);
})();
