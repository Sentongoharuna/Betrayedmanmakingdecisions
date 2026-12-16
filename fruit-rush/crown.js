'use strict';
(()=>{
  const g=supplies.grove,c=g.crown,k=Crown26,names=Pearl.names,save=()=>persistSupplies();
  const routeList=()=>supplies.expedition.routes;
  const ui=document.createElement('dialog');ui.id='sunburst';ui.setAttribute('aria-labelledby','sb-title');
  ui.innerHTML=`
    <div class="dialog-head"><h2 id="sb-title">Sunburst</h2><button aria-label="Return home" id="sb-back">×</button></div>
    <div id="sb-banner"><small id="sb-grade"></small><strong id="sb-streak"></strong><span id="sb-halo"></span></div>
    <nav id="sb-tabs"><button>Museum</button><button>Legends</button><button>Showtime</button></nav>
    <section><h3>Trophy museum</h3><div id="sb-medals"></div><button id="h27-museum">Play chapter trophies ›</button>
      <div id="sb-earned"><strong></strong><p></p><button id="sb-more">See more</button></div>
      <button id="sb-world">Country championship ›</button>
      <button id="sb-coach">Move coach ›</button>
    </section>
    <section hidden><h3>Legendary fruit</h3>
      <div id="sb-forge"><span></span><div><small id="sb-stock"></small><strong id="sb-label"></strong><p id="sb-skill"></p></div></div>
      <div id="sb-pick"></div>
      <p>Choose your fruit. Two guardian shards give it both talents and add two moves on the next eligible campaign board. Rare fruit joins the board automatically. Shards stay yours until the power activates.</p>
      <button id="sb-arm"></button><button id="sb-guardian"></button>
      <small>Earn one shard per guardian victory at a new checkpoint. No use in practice, side missions, Five unbeaten or competitions. A powered win cannot earn a perfect bonus.</small>
    </section>
    <section hidden><h3>Victory celebrations</h3>
      <button id="h27-stage">Replay, sound and star pulses ›</button><div id="sb-settings"></div>
      <label>Preview fruit<select id="sb-hero"></select></label>
      <label>Milestone<select id="sb-milestone"></select></label>
      <button id="sb-watch">Preview a milestone</button>
      <button id="sb-fruit">Fruit cuts and splashes ›</button>
      <button id="sb-voices">My voice and backup ›</button>
      <p id="sb-heat"></p>
    </section>
    <button id="sb-home">Back to Home</button>`;
  document.body.append(ui);
  $('su-open').insertAdjacentHTML('beforebegin','<button id="sb-open"><span id="sb-mark"></span><span>Sunburst<small>Trophies · Legends · Showtime</small></span><b>›</b></button>');
  $('sb-mark').append(fruit(14),fruit(6));$('sb-halo').append(fruit(8),fruit(0),fruit(7));
  const prefs={
    film:['Close-up','Cinematic','Quick','Off'],fire:['Fireworks','Fruit colours','Golden','Off'],coin:['Gold coins','Spinning','Classic'],
    vault:['Chest burst','On','Off'],rumble:['Combo rhythms','Dynamic','Original'],ripening:['Streak ripening','On','Off'],light:['Cut surface','Translucent','Natural'],
    dew:['Juice drops','Cling and run','Bounce'],pulp:['Fruit pulp','Rich','Light','Off'],thermal:['Splash density','Heat adaptive','Low','Manual']
  };
  function control(host,key,options){
    const label=document.createElement('label'),select=document.createElement('select');
    select.id='sb-'+key;label.append(options[0],select);
    select.replaceChildren(...k.choices[key].map((v,i)=>new Option(options[i+1],v)));select.value=c[key];
    select.onchange=()=>{c[key]=select.value;save();if(key==='ripening')window.refreshDew?.();if(key==='light')window.clearCutCache?.();if(key==='thermal')heat(true);};
    host.append(label);
  }
  for(const pair of Object.entries(prefs))control($('sb-settings'),...pair);
  control($('su-coach'),'depth',['Coach depth','Two swaps','One swap']);
  $('su-demo').insertAdjacentHTML('beforebegin','<label>Flesh detail<select id="sb-inside"><option value="2">High</option><option value="1">Light</option><option value="0">Classic</option></select></label>');
  $('sb-inside').onchange=e=>{c.inside[g.tagged]=Number(e.target.value);save();window.clearCutCache?.();};
  function trophyData(){
    const prior=Object.keys(progress).map(Number).filter(n=>n%1000===0&&progress[n]);
    return [['Perfect harvest',g.golden,'Three stars without help or boosters'],['Last move',c.last,'Finish with no moves left'],['Twin fusion',c.fusion,'Combine powered fruit twice in one victory'],['Five cascades',c.cascade,'Chain five or more waves in a win'],['Five unbeaten',g.cups,'Win five in a row from these starting levels'],['Guardian',k.shards(routeList()),'Clear a guardian checkpoint'],['Sunburst crown',[...new Set([...prior,...c.milestones])],'Finish a thousand-level milestone'],['Treasure rooms',g.rooms.map(n=>n*100),'Collect your reward after clearing a full orchard']];
  }
  let medal=0,limit=24;
  function museum(){
    const all=trophyData();
    $('sb-medals').replaceChildren(...all.map(([name,ids],i)=>{
      const b=document.createElement('button');b.setAttribute('aria-pressed',i===medal);
      b.classList.toggle('empty',!ids.length);const n=document.createElement('strong');n.textContent=number(ids.length);
      const coin=document.createElement('span');coin.append(fruit([1,4,7,9,0,8,14,6][i]));
      b.append(coin,n,name);b.onclick=()=>{medal=i;limit=24;museum();};return b;
    }));
    const [name,ids,rule]=all[medal],latest=ids.slice().reverse().slice(0,limit);
    $('sb-earned').querySelector('strong').textContent=name+' · '+rule;
    $('sb-earned').querySelector('p').textContent=latest.length?'Levels '+latest.map(number).join(' · '):'No trophies yet.';
    $('sb-more').hidden=limit>=ids.length;
  }
  $('sb-more').onclick=()=>{limit+=24;museum();};
  const routes=()=>k.shards(routeList());
  const nextGuardian=()=>Array.from({length:200},(_,i)=>(i+1)*50).find(id=>!routes().includes(id));
  function legend(){
    const left=k.spare(c,routeList()),id=c.fruit;
    $('sb-forge').firstElementChild.replaceChildren(fruit(id));
    $('sb-stock').textContent=left.length+' SHARDS · '+Math.floor(left.length/2)+' READY';
    $('sb-label').textContent=names[id];$('sb-skill').textContent=nutrition.talents[id].modes.map(v=>v.name).join(' + ');
    $('sb-arm').disabled=left.length<2&&!c.armed;
    $('sb-arm').textContent=c.armed?'Disarm '+names[id]:left.length>=2?'Arm '+names[id]+' · 2 shards':'Earn '+(2-left.length)+' more shard'+(left.length?'':'s');
    const next=nextGuardian();
    $('sb-guardian').textContent=next?'Visit guardian '+number(next):'All 200 guardians cleared';$('sb-guardian').disabled=!next;
    $('sb-pick').replaceChildren(...names.map((name,i)=>{
      const b=document.createElement('button');b.append(fruit(i));b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',i===id);
      b.onclick=()=>{if(c.fruit!==i)c.armed=false;c.fruit=i;save();legend();};return b;
    }));
  }
  $('sb-arm').onclick=()=>{c.armed=!c.armed;save();legend();};
  $('sb-guardian').onclick=()=>{ui.close();summitOpen(0,nextGuardian(),'guardian');};
  function tab(i){
    [...ui.querySelectorAll('#sb-tabs button')].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    [...ui.querySelectorAll(':scope > section')].forEach((el,j)=>el.hidden=i!==j);
    if(!i)museum();if(i===1)legend();if(i===2)heat(true);ui.scrollTop=0;
  }
  [...ui.querySelectorAll('#sb-tabs button')].forEach((b,i)=>b.onclick=()=>tab(i));
  const close=()=>{ui.close();openHome();};
  ui.oncancel=e=>{e.preventDefault();close();};$('sb-back').onclick=$('sb-home').onclick=close;
  $('sb-open').onclick=()=>{
    $('home').close();
    $('sb-grade').textContent=Grove25.tier(g.rating).toUpperCase()+'  /  '+g.rating;
    $('sb-streak').textContent=g.crown.chain+' wins in a row';
    ui.showModal();tab(0);
  };
  for(const [name,id] of [['world',4],['fruit',3],['coach',2]])$('sb-'+name).onclick=()=>{ui.close();openGrove25(id);};
  $('sb-voices').onclick=()=>{ui.close();$('v-open').click();};
  const hero=$('sb-hero'),stage=$('sb-milestone');
  hero.replaceChildren(...names.map((name,id)=>new Option(name,id)));hero.value=g.tagged;
  stage.replaceChildren(...Array.from({length:10},(_,j)=>new Option(number((j+1)*1000),(j+1)*1000)));
  stage.value=Math.min(10000,1000*Math.ceil(unlocked/1000));
  $('sb-watch').onclick=()=>window.sunFilm?.(ui,+hero.value,+stage.value,true,true);
  let density=1,temp=0,forecast=-1;
  function heat(refresh=false){
    if(!refresh&&!document.hidden){
      try{temp=window.OrchardDevice?.thermalStatus?.()||0;forecast=window.sunForecast?.()??-1;}catch{}
    }
    density=k.heat(c.thermal,temp,forecast);
    $('sb-heat').textContent=(window.OrchardDevice?.thermalStatus?'Heat stage '+temp:'No temperature reading')+' · '+Math.round(density*100)+'% splash budget. Motion and power-saving settings still apply.';
  }
  window.sunDensity=()=>density*(window.harvest27?.budget()??1);heat();setInterval(heat,11000);
  let practiceSteps=[],cue=null,winning=[],milestone=false;
  window.sunPractice=steps=>{practiceSteps=steps||[];};
  window.sunStart=()=>{practiceSteps=[];cue=null;winning=[];milestone=false;};
  window.sunMove=(r,a,b)=>{
    if(practiceSteps.length){
      const pair=practiceSteps.shift();
      if(!pair.includes(a)||!pair.includes(b))practiceSteps=[];
      cue=practiceSteps[0]||null;
    }
    if(engine.complete(state)){
      const wave=r.frames.find(f=>f.removed.length);
      winning=wave?[...new Set(wave.removed.map(i=>engine.color(wave.board[i])))].filter(i=>names[i]).slice(0,3):[];
    }
  };
  window.sunCue=()=>{
    if(cue&&practice&&activeRun.coached&&!engine.complete(state)){
      hinted=cue.slice();renderBoard();setMessage('Second swap · '+cue.map(expedition.coordinate).join(' ↔ '));cue=null;
    }
  };
  window.sunPulse=(frame,beat,fusion)=>{
    if(c.rumble!=='varied'||!supplies.settings.haptics||!frame.removed.length)return false;
    const rhythm=frame.removed.length>=15?[44,28,22,28,68]:fusion&&beat===1?[17,23,55,18,28]:beat>=5?[12,16,15,16,22,16,42]:null;
    if(!rhythm)return false;
    buzz(rhythm,'powerPulse');return true;
  };
  let praise='';
  window.sunPhrase=()=>praise;
  window.sunReview=(won,payment,stars)=>{
    if(payment)window.refreshDew?.();
    praise='';if(!won)return;
    milestone=!!payment&&level.number%1000===0;
    praise=level.route?.kind==='guardian'?'Guardian defeated!':milestone?'A thousand levels conquered!':state.moves===0?'Last move victory!':payment?.perfect?'Perfect harvest!':'';
    if(!winning.length)winning=[state.counts.indexOf(Math.max(...state.counts))];
    const id=winning[0]??0;
    if(!practice&&level.route?.kind==='guardian'){
      const msg=document.createElement('p');msg.textContent=k.spare(c,routeList()).length+' guardian shards ready · Find Legends in Sunburst';
      $('su-recap').append(msg);$('su-recap').hidden=false;
    }
    window.sunFilm?.($('result'),id,level.number,milestone,false,winning,stars);
  };
})();
