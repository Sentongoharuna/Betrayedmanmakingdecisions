'use strict';
(() => {
  const storeKey=profileStorage(expedition.extraKeys.festival);
  let data={};
  try{data=expedition.extras({festival:JSON.parse(localStorage.getItem(storeKey))}).festival||{};}catch{}
  const prefs=data.settings??={}, history=data.history??={},cups=data.cups??=[],collections=data.collections??={};
  function save(){
    try{localStorage.setItem(storeKey,JSON.stringify(data));return true;}
    catch{setMessage('Storage full · export your save before continuing.');return false;}
  }
  const shell=document.createElement('dialog');
  shell.id='pearl';
  shell.setAttribute('aria-labelledby','p-title');
  document.body.append(shell);
  const cup='<svg viewBox="0 0 100 99" aria-hidden="true"><defs><linearGradient id="p-metal"><stop stop-color="#f19332"/><stop offset=".28" stop-color="#fff4a1"/><stop offset=".57" stop-color="#ffcc4e"/><stop offset=".9" stop-color="#d47213"/></linearGradient></defs><path d="M29 22H8Q8 51 34 51M71 22H92Q92 51 66 51" stroke="#ffd362" stroke-width="7" fill="none"/><path d="M21 14H79Q79 52 55 62V75L76 81V89H24V81L45 75V62Q21 52 21 14" fill="url(#p-metal)" stroke="#ffee9c" stroke-width="2"/><path d="M50 21L55 31L66 32L58 40L60 51L50 45L40 51L42 40L34 32L45 31Z" fill="#b15b19"/><ellipse cx="50" cy="14" rx="30" ry="5" fill="#d9791c" stroke="#fff3a3" stroke-width="3"/></svg>';
  $('pearl-icon').innerHTML=cup;
  shell.innerHTML=`
  <div class="dialog-head"><h2 id="p-title">Pearl Cup</h2><button id="p-close" aria-label="Return to Home">×</button></div>
  <nav id="p-tabs" class="m-tabs"><button data-tab="cup">Journey</button><button data-tab="album">Album</button><button data-tab="ranks">Ranks</button><button data-tab="motion">Motion</button></nav>
  <section id="p-cup">
    <div id="p-sun"><span id="p-art">${cup}</span><small>UGANDA • FOUR CITIES</small><strong id="p-name"></strong><span id="p-progress"></span></div>
    <div id="p-levels"><button id="p-prev" aria-label="Previous level">−</button><label>Level <input id="p-id" type="number" min="1" max="10000"></label><button id="p-more" aria-label="Next level">+</button><button id="p-today">Current</button></div>
    <div id="p-path"></div>
    <h3>Festival challenges</h3><div id="p-modes"></div>
    <p id="p-explain"></p><div id="p-targets"></div>
    <label>Rules <select id="p-style"><option value="standard">Standard</option><option value="quick">Fewer moves</option><option value="clean">No boosters</option></select></label>
    <div class="m-inline"><button id="p-play" class="p-main">Play</button><button id="p-try">Practise</button></div>
  </section>
  <section hidden id="p-album">
    <label>Collection <select id="p-season"></select></label>
    <div id="p-summary"></div><div id="p-grid"></div>
    <p id="p-profile"></p><div class="m-inline"><button id="p-guide">Fruit talents</button><button id="p-link">Request or trade</button></div>
    <p>Win to collect your most frequently cleared fruit. Pin a missing card and clear three of that fruit in a win to earn it instead.</p>
    <div class="m-inline"><button id="p-pin">Pin card</button><button id="p-cash">Convert spare</button></div>
    <div class="m-inline"><button id="p-chest">Open chest · 6 pts</button><button id="p-finish">Claim full set</button></div>
    <p id="p-receipt" role="status"></p>
  </section>
  <section hidden id="p-ranks">
    <h3>League records</h3><p>Best verified weekly board scores by day played. This archive travels with your save, including rival scores seen while connected. Historical scores from earlier app versions without a date stay in World league.</p>
    <div class="m-inline"><select id="p-window" aria-label="Period"><option value="day">Daily</option><option value="week">Weekly</option><option value="all">All time</option></select>
    <select id="p-division" aria-label="Division"><option value="r">Rookie</option><option value="a">Advanced</option></select></div>
    <label id="p-date-label">Period ending on or containing <input id="p-date" type="date"></label>
    <ol id="p-table"></ol><button id="p-week" class="p-main">Play ranked board</button><button id="p-connect">Friends and World league</button>
  </section>
  <section id="p-motion" hidden>
    <div id="p-stage"></div><label>Fruit <select id="p-fruit"></select></label>
    <label>3D swaps <select id="p-spin"><option value="natural">Natural roll</option><option value="bold">Deep roll</option><option value="off">Off</option></select></label>
    <label>Collision response <select id="p-flex"><option value="soft">Soft</option><option value="juicy">Juicy</option><option value="off">Off</option></select></label>
    <label>Fruit softness <input id="p-bend" type="range" min="0" max="100" step="5"><output id="p-factor"></output></label>
    <label>Reflections <select id="p-tilt"><option value="off">Still</option><option value="gentle">Gentle tilt</option><option value="bright">Bright tilt</option></select></label>
    <label>Display <select id="p-refresh"><option value="auto">Adaptive</option><option value="90">Up to 90 Hz</option><option value="120">Up to 120 Hz</option><option value="system">System default</option></select></label>
    <p id="p-device"></p><p>Effects respect reduced motion and battery saving. Display rates depend on the phone and system settings.</p>
    <button id="p-preview" class="p-main">Test collision</button><button id="p-morefx">Music, juice and vibration</button>
  </section>
  <button class="m-wide" id="p-home">Back to Home</button>`;
  const places=['Kampala','Jinja','Entebbe','Fort Portal','Final'];
  const trip=[...engine.markets,'crown'], names=nutrition.fruits.map(x=>x.name);
  const done=(kind,l)=>supplies.expedition.routes.includes(kind+':'+l);
  const badges=l=>engine.markets.filter(k=>done(k,l)).length;
  const current=l=>engine.markets.find(k=>!done(k,l))||'crown';
  let chosen=unlocked, mission=current(chosen),picked=0;
  const page=tab=>{
    for(const button of $('p-tabs').children){
      const on=button.dataset.tab===tab;
      button.setAttribute('aria-pressed',String(on));$('p-'+button.dataset.tab).hidden=!on;
    }
    if(tab==='cup')showTrip();
    if(tab==='album')showCollection();
    if(tab==='ranks')showRanks();
    if(tab==='motion')window.pearlOptions?.();
    shell.scrollTop=0;
  };
  function open(tab='cup',l=unlocked,kind=current(l)){
    for(const panel of [$('market'),$('result'),$('home')])if(panel.open)panel.close();
    chosen=l;mission=kind;shell.showModal();page(tab);
  }
  for(const b of $('p-tabs').children)b.onclick=()=>page(b.dataset.tab);
  $('pearl-open').onclick=()=>open();
  $('pearl-effects').onclick=()=>open('motion');
  $('pearl-history').onclick=()=>open('ranks');
  $('pearl-season').onclick=$('pearl-deck').onclick=()=>open('album');
  $('p-home').onclick=$('p-close').onclick=()=>{shell.close();openHome();};
  shell.oncancel=e=>{e.preventDefault();$('p-close').click();};
  const market=tab=>{shell.close();$('market-open').click();document.querySelector('[data-market="'+tab+'"]').click();};
  $('p-connect').onclick=()=>market('play');
  $('p-morefx').onclick=()=>market('studio');
  function showTrip(){
    const count=badges(chosen),locked=mission==='crown'&&count!==4;
    const board=engine.routeBoard(engine.generate(chosen),mission,$('p-style').value);
    $('p-name').textContent=engine.routeModes[mission].title.split(' · ').pop();
    $('p-progress').textContent=number(count)+'/4 cities · '+(cups.includes(chosen)?'Champion':count<4?'Win all four to unlock the final':'Final unlocked');
    $('p-id').value=chosen;
    const tile=(k,i)=>{
      const b=document.createElement('button'),won=k==='crown'?cups.includes(chosen):done(k,chosen);
      b.textContent=(won?'✓ ':'')+(i>=0?places[i]:engine.routeModes[k].title);
      b.prepend(fruit(i===4?8:i>=0?i+11:[4,0,7][engine.festival.indexOf(k)]));
      b.setAttribute('aria-pressed',String(mission===k));
      b.onclick=()=>{mission=k;showTrip();};return b;
    };
    $('p-path').replaceChildren(...trip.map(tile));
    $('p-modes').replaceChildren(...engine.festival.slice(0,3).map(k=>tile(k,-1)));
    $('p-explain').textContent=engine.routeModes[mission].help;
    $('p-targets').textContent=[board.moves+' moves',...board.goals.map(g=>number(g.amount)+' '+(g.type==='fruit'?names[g.color]:g.type==='score'?'points':'targets'))].join(' · ');
    $('p-play').disabled=chosen>unlocked||locked;
    $('p-play').textContent=chosen>unlocked?'Campaign locked':locked?'Earn 4 seals':'Play level '+number(chosen);
  }
  function select(l){if(Number.isInteger(l))chosen=Math.max(1,Math.min(10000,l));mission=current(chosen);showTrip();}
  $('p-id').onchange=()=>select($('p-id').valueAsNumber);
  $('p-prev').onclick=()=>select(chosen-1);$('p-more').onclick=()=>select(chosen+1);
  $('p-today').onclick=()=>select(unlocked);$('p-style').onchange=showTrip;
  for(const trial of [false,true])$(trial?'p-try':'p-play').onclick=()=>{
    if(!trial&&$('p-play').disabled)return;
    shell.close();start(chosen,trial,null,false,null,null,null,null,{variant:mission,modifier:$('p-style').value});
  };
  const month=()=>{const d=new Date();return String(d.getFullYear()*100+d.getMonth()+1);};
  function album(key=month()){
    return collections[key]??={qty:Array(15).fill(0),points:0,packs:0,claimed:false};
  }
  const pinned=()=>Number.isInteger(prefs.gift)&&prefs.gift<15?prefs.gift:-1;
  const themes=['Equator gold','Lake pearl','Hibiscus','Forest rain'];
  const receipt=s=>{$('p-receipt').textContent=s;};
  function showCollection(period=month()){
    const row=album(period),owned=row.qty.filter(Boolean).length, theme=(+period%100-1)%4;
    $('p-album').dataset.theme=theme;
    $('p-season').replaceChildren(...Object.keys(collections).sort().reverse().map(k=>new Option(k.slice(0,4)+' · '+k.slice(4)+(k===month()?' · Current':''),k)));
    $('p-season').value=period;
    $('p-summary').textContent=themes[theme]+' · '+owned+'/15 · '+number(row.points)+' pts · '+row.packs+' chests';
    $('p-grid').replaceChildren(...names.map((name,i)=>{
      const b=document.createElement('button');
      b.dataset.empty=String(!row.qty[i]);b.setAttribute('aria-pressed',String(i===picked));
      b.append(fruit(i),document.createTextNode((i===pinned()?'★ ':'')+name));
      const label=document.createElement('small');label.textContent=row.qty[i]>1?'+'+(row.qty[i]-1)+' spare':row.qty[i]?'Owned':'Missing';b.append(label);
      b.onclick=()=>{picked=i;receipt('');showCollection(period);};return b;
    }));
    const f=nutrition.fruits[picked],group=nutrition.groups[f.group];
    $('p-profile').textContent=f.name+' · '+f.grade+' · '+f.amount+' '+group.unit+' '+group.name+' per 100 g. '+group.benefit+' '+FruitJournal.fruitBadges[picked][0];
    $('p-pin').textContent=pinned()===picked?'Unpin card':'Pin '+f.name;
    $('p-pin').disabled=period!==month()||!!row.qty[picked]&&pinned()!==picked;
    $('p-cash').disabled=row.qty[picked]<2;
    $('p-cash').textContent='Convert spare · +'+(f.grade==='A'?3:2)+' pts';
    $('p-link').disabled=period!==month();
    $('p-finish').disabled=row.claimed||owned!==15;
    $('p-finish').textContent=row.claimed?'Set claimed':'Full set · +2 Giants';
    $('p-chest').disabled=row.points<6;
  }
  $('p-season').onchange=()=>{receipt('');showCollection($('p-season').value);};
  $('p-guide').onclick=()=>{shell.close();$('talent-fruit').value=picked;openGuide();renderTalent();$('talent-fruit').scrollIntoView({block:'center'});};
  $('p-link').onclick=()=>{market('play');window.pearlTrading?.(picked);};
  $('p-pin').onclick=()=>{prefs.gift=picked===pinned()?99:picked;save();showCollection();};
  function transaction(kind){
    const period=$('p-season').value,row=album(period);
    if(kind==='cash'&&row.qty[picked]>1){
      row.qty[picked]--;row.points+=nutrition.fruits[picked].grade==='A'?3:2;receipt('Spare converted. Your original stays in the album.');
    }else if(kind==='chest'&&row.points>=6){
      row.points-=6;row.packs++;
      const missing=row.qty.findIndex(q=>!q);
      if(missing>=0){picked=missing;row.qty[picked]++;receipt('Chest opened · '+names[picked]+' and +1 Harvest');}
      else receipt('Chest opened · +1 Harvest');
      supplies.harvest++;
    }else if(kind==='finish'&&!row.claimed&&row.qty.every(Boolean)){
      row.claimed=true;supplies.giants+=2;receipt('Season complete · +2 Giant Fruit charges');
    }else return;
    save();persistSupplies();showCollection(period);OrchardAudio.play('win');
  }
  for(const k of ['cash','chest','finish'])$('p-'+k).onclick=()=>transaction(k);
  window.Pearl={album,month,names,prefs,save,market,cupClaims:data.medals??=[]};
  window.pearlHome=()=>{$('pearl-home').textContent=badges(unlocked)+'/4 cities · '+album().qty.filter(Boolean).length+'/15 seasonal cards · Motion';};
  window.pearlRound=()=>{
    const r=state.route, t=$('pearl-track');t.hidden=!r||!engine.festival.includes(r.kind);
    if(!t.hidden)t.textContent=engine.routeModes[r.kind].help;
    window.pearlDisplay?.();
  };
  window.pearlReview=(won,stars)=>{
    const l=level.number,k=level.route?.kind,cup=trip.includes(k),festival=engine.festival.includes(k),notes=[];
    if(won&&!practice&&!activeRun.duel&&!activeRun.pearlClaimed){
      activeRun.pearlClaimed=true;
      const row=album(),pin=pinned();
      const winner=pin>=0&&!row.qty[pin]&&state.counts[pin]>=3?pin:state.counts.indexOf(Math.max(...state.counts));
      if(winner>=0&&state.counts[winner]>0){
        notes.push(names[winner]+(++row.qty[winner]===1?' · New seasonal card':' · +1 spare'));
        if(winner===pin)prefs.gift=99;
      }
      if(k==='crown'&&badges(l)===4&&!cups.includes(l)){
        cups.push(l);supplies.giants++;notes.push('Pearl Cup champion · +1 Giant');persistSupplies();
      }
      save();
    }
    const next=current(l);
    $('pearl-review').hidden=!notes.length&&!cup&&!festival;
    $('pearl-earned').textContent=notes.join(' • ')||(practice?'Practice · no rewards':'Try again');
    $('pearl-next').hidden=!cup&&!festival;
    $('pearl-next').textContent=cup&&won&&!practice&&!cups.includes(l)?'Next · '+engine.routeModes[next].title:'View Pearl Cup';
    $('pearl-next').onclick=()=>open('cup',l,won&&cup&&!practice?next:k);
    if(cup||festival)$('result-detail').after($('pearl-review'));
    else $('result').append($('pearl-review'));
    window.pearlHome();
  };
  $('p-date').value=new Date(FruitJournal.dayNumber()*86400000).toISOString().slice(0,10);
  function showRanks(){
    const mode=$('p-window').value,division=$('p-division').value;
    $('p-date-label').hidden=mode==='all';
    const date=Number.isFinite($('p-date').valueAsNumber)?$('p-date').valueAsNumber/86400000:FruitJournal.dayNumber();
    const best=new Map();
    for(const [key,score] of Object.entries(history)){
      const [day,tag,div]=key.split(':');
      if(div!==division||mode==='day'&&+day!==date||mode==='week'&&expedition.weekOf(+day)!==expedition.weekOf(date))continue;
      best.set(tag,Math.max(best.get(tag)||0,score));
    }
    $('p-table').replaceChildren(...[...best].sort((a,b)=>b[1]-a[1]).map(([key,val])=>{
      const item=document.createElement('li');item.textContent=(key===window.pearlTag?'You':key)+' · '+number(val)+' points';return item;
    }));
    if(!best.size)$('p-table').textContent='No finishes here yet. Win a ranked board or join the live league.';
  }
  window.pearlRecord=(tag,day,division,points)=>{
    if(!Number.isInteger(day)||!Number.isInteger(points)||points<1||day>FruitJournal.dayNumber()+1||day<1||!/^[A-F0-9]{8}$/.test(tag))return;
    const k=day+':'+tag+':'+division[0];
    if((history[k]||0)>=points)return;
    history[k]=points;save();if(shell.open)showRanks();
  };
  for(const field of ['date','division','window'])$('p-'+field).onchange=showRanks;
  $('p-week').onclick=()=>{shell.close();startWeekly(expedition.weekOf(FruitJournal.dayNumber()),$('p-division').value==='a'?'advanced':'rookie');};
  window.pearlHome();if(typeof state!=='undefined'&&state)window.pearlRound();
})();
