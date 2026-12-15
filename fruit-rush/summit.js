'use strict';
(()=>{
  const {prefs:p,save,names}=Pearl;
  const dialog=document.createElement('dialog');
  dialog.id='summit';dialog.setAttribute('aria-labelledby','sky-title');
  dialog.innerHTML=`
    <div class="dialog-head"><h2 id="sky-title">Cloud Forest</h2><button id="s-close" aria-label="Back to Home">×</button></div>
    <nav class="s-tabs"><button>Trail</button><button>Fruit 360°</button><button>Team Cup</button><button>Effects</button></nav>
    <section id="s-trail">
      <div id="s-land"><div><small>RWENZORI • HIGH TRAIL</small><h2 id="s-name"></h2><span id="s-unlock"></span></div><div id="s-owl"></div></div>
      <div class="s-duo"><label>Level <input type="number" min="1" max="10000" id="s-level"></label><button id="s-now">Current level</button></div>
      <div id="s-modes"></div><p id="s-help"></p><div id="s-loot"></div>
      <label>Rules <select id="s-rule"><option value="standard">Standard</option><option value="quick">Fewer moves</option><option value="clean">No boosters</option></select></label>
      <div class="s-duo"><button id="s-play">Play</button><button id="s-practice">Practise</button></div>
    </section>
    <section id="s-fruit" hidden>
      <div class="s-duo"><button id="s-left">‹ Previous</button><button id="s-right">Next ›</button></div>
      <label>Fruit <select id="s-pick"></select></label>
      <div id="s-figure"><canvas id="s-model" width="680" height="600" aria-label="Rotatable fruit. Drag to turn or use the angle slider."></canvas><span id="s-fallback" hidden></span></div>
      <label>Rotate <input id="s-yaw" type="range" min="0" max="360" value="0"></label>
      <div class="s-duo"><button id="s-turn">Auto rotate</button><button id="s-cut">Cut open</button></div>
      <p id="s-facts"></p><label>Backlight <input id="s-light" type="range" min="0" max="100"></label>
      <label>Pop style <select id="s-style"><option value="native">Fruit signature</option><option value="peel">Peel</option><option value="seed">Seed burst</option><option value="split">Split</option><option value="off">Off</option></select></label>
      <label>Touch rhythm <select id="s-feel"><option value="natural">Fruit signature</option><option value="quick">Quick</option><option value="deep">Deep</option><option value="off">Off</option></select></label>
      <label>Test power <select id="s-power"></select></label>
      <div class="s-duo"><button id="s-buzz">Test vibration</button><button id="s-talent">Talent practice</button></div>
    </section>
    <section id="s-teams" hidden></section>
    <section id="s-effects" hidden>
      <h3>Orchard lighting</h3>
      <label>Sky <select id="s-sky"><option value="auto">Local time</option><option value="dawn">Sunrise</option><option value="clear">Day</option><option value="rain">Rain</option><option value="dusk">Sunset</option><option value="moon">Night</option><option value="off">Original</option></select></label>
      <label>Rolling dew <select id="s-lens"><option value="light">Light</option><option value="rain">Heavy</option><option value="off">Off</option></select></label>
      <label>Finishing move <select id="s-tempo"><option value="beat">Music sync</option><option value="long">Extended sync</option><option value="off">Original</option></select></label>
      <label>Power rhythms <select id="s-pulse24"><option value="on">Fruit and power</option><option value="off">Original</option></select></label>
      <h3>Device calibration</h3>
      <label>Graphics <select id="s-autoTune"><option value="off">Manual</option><option value="auto">Measure on play</option></select></label>
      <p id="s-report">Test animated fruits to tune detail to your device.</p>
      <button id="s-measure" class="m-wide">Run graphics test</button><div id="s-test"></div>
      <button class="m-wide" id="s-more">Tilt, refresh rate and collision controls</button>
    </section>
    <button class="m-wide" id="s-home">Back to Home</button>`;
  document.body.append(dialog);
  const owl=`<svg aria-hidden="true" viewBox="0 0 120 120"><path d="M24 44L9 8Q37 7 50 21Q67 16 75 20L111 7L98 42Q125 102 62 111Q-3 104 24 44Z" fill="#4b437d" stroke="#f6c476" stroke-width="3"/><path d="M25 81Q5 40 49 32L60 36L75 30Q113 37 92 82L60 104Z" fill="#c98557"/><path d="M46 22L51 3L61 11L74 2L71 23Z" fill="#ffda77"/><g fill="#fff4ca" stroke="#522c4d" stroke-width="3"><circle cx="39" cy="55" r="21"/><circle cx="81" cy="55" r="21"/></g><g fill="#172e43"><circle cx="44" cy="55" r="11"/><circle cx="76" cy="55" r="11"/></g><g fill="white"><circle cx="40" cy="51" r="4"/><circle cx="72" cy="51" r="4"/></g><path d="M49 70L70 70L60 84Z" fill="#ffd653"/><path d="M17 61L4 99L30 80M102 61L116 99L94 80" fill="#778acd"/></svg>`;
  $('s-owl').innerHTML=owl;
  const tabs=Array.from(dialog.querySelectorAll('nav button'));
  const meter=document.createElement('div');meter.id='s-meter';meter.hidden=true;
  $('pearl-track').after(meter);
  const post=document.createElement('div');post.className='s-duo';post.id='s-post';$('review-skip-finale').after(post);
  let lv=unlocked,kind='orchid',idx=0,currentTab=0;
  const button=(name,fn)=>{const b=document.createElement('button');b.textContent=name;b.onclick=fn;return b;};
  const awake=()=>!motionOff()&&document.body.dataset.graphics!=='economy'&&!document.body.classList.contains('valley-lowflash');
  function trail(){
    lv=Math.min(10000,Math.max(1,Math.trunc(+$('s-level').value)||1));$('s-level').value=lv;
    const cleared=k=>supplies.expedition.routes.includes(k+':'+lv);
    let data=engine.routeBoard(engine.generate(lv),kind,$('s-rule').value);
    if(kind==='guardian'&&supplies.grove.stages)data=engine.guardianBattle(data);
    const lock=lv>unlocked?'Campaign locked':kind==='guardian'&&lv%50?'Every 50 levels':kind==='cavern'&&progress[lv]!==3?'Earn 3 stars':'';
    $('s-unlock').textContent=lock||(cleared(kind)?'Completed':'Ready • '+data.moves+' moves');
    $('s-name').textContent=engine.routeModes[kind].title;
    $('s-modes').replaceChildren(...engine.heights.map((k,i)=>{
      const b=button((cleared(k)?'✓ ':['✿ ','◐ ','▥ ','✦ ','◆ '][i])+engine.routeModes[k].title,()=>{
        kind=k;if(k==='guardian')$('s-level').value=Math.ceil(lv/50)*50;trail();
      });
      b.setAttribute('aria-pressed',String(k===kind));return b;
    }));
    $('s-help').textContent=engine.routeModes[kind].help;
    const r=data.route;
    $('s-loot').replaceChildren(fruit(r.cargo),document.createTextNode(names[r.cargo]+' · '+r.total+' '+({guardian:'damage',orchid:'pairs',cavern:'gems',press:'drops',prismfall:'drops'})[kind]+' · '+data.goals[1].amount+' pts'+(cleared(kind)?' · Reward collected':' · +'+r.prize+' gold and Harvest')));
    $('s-play').disabled=!!lock;$('s-play').textContent=lock||'Play '+number(lv);
  }
  $('s-level').onchange=$('s-rule').onchange=trail;
  $('s-now').onclick=()=>{$('s-level').value=unlocked;trail();};
  for(const practiceMode of [true,false])$(practiceMode?'s-practice':'s-play').onclick=()=>{
    trail();if(!practiceMode&&$('s-play').disabled)return;
    dialog.close();start(lv,practiceMode,null,false,null,null,null,null,{variant:kind,modifier:$('s-rule').value,battle:kind==='guardian'&&supplies.grove.stages});
  };
  const pick=$('s-pick');pick.replaceChildren(...names.map((n,i)=>new Option(n,i)));
  function detail(){
    idx=Number(pick.value);const f=nutrition.fruits[idx],g=nutrition.groups[f.group];
    $('s-style').value=p['skin'+idx]??'native';$('s-feel').value=p['feel'+idx]??'natural';
    $('s-light').value=p['light'+idx]??70;
    $('s-power').replaceChildren(...['Match','Crossbeam','Sunburst','Prism','Giant',...nutrition.talents[idx].modes.map(a=>a.name)].map((n,i)=>new Option(n,i)));
    $('s-facts').textContent=f.name+' · '+f.grade+' · '+f.amount+' '+g.unit+' '+g.name+' per 100 g. '+g.benefit+' Achievement · '+FruitJournal.fruitBadges[idx][0];
    window.sculpt?.show(idx);
  }
  pick.onchange=detail;
  $('s-left').onclick=()=>{pick.value=(idx+14)%15;detail();};
  $('s-right').onclick=()=>{pick.value=(idx+1)%15;detail();};
  $('s-talent').onclick=()=>{dialog.close();$('talent-fruit').value=idx;openGuide();renderTalent();$('talent-fruit').scrollIntoView({block:'center'});};
  for(const [name,key] of [['style','skin'],['feel','feel'],['light','light']])$('s-'+name).oninput=e=>{
    p[key+idx]=name==='light'?+e.target.value:e.target.value;save();window.sculpt?.paint();
  };
  function tab(i){
    currentTab=i;
    tabs.forEach((b,j)=>{b.setAttribute('aria-pressed',i===j);dialog.querySelectorAll(':scope > section')[j].hidden=i!==j;});
    if(i!==1)window.sculpt?.stop();
    if(!i)trail();if(i===1)detail();if(i===2)window.cupPanel?.();
    dialog.scrollTop=0;
  }
  tabs.forEach((b,j)=>b.onclick=()=>tab(j));
  function open(i=0,id=unlocked,k='orchid'){
    for(const d of [$('result'),$('home'),$('market')])if(d.open)d.close();
    $('s-level').value=id;kind=k;dialog.showModal();tab(i);
  }
  $('summit-open').onclick=()=>open();
  $('s-close').onclick=$('s-home').onclick=()=>{dialog.close();openHome();};
  dialog.addEventListener('close',()=>{window.sculpt?.stop();});
  $('s-more').onclick=()=>{dialog.close();$('pearl-open').click();document.querySelector('#p-tabs [data-tab=motion]').click();};
  window.summitOpen=open;
  function sky(){
    const h=new Date().getHours(),v=p.sky==='auto'?(h<6||h>19?'moon':h<9?'dawn':h<17?'clear':'dusk'):p.sky;
    document.body.dataset.sky=v;
    document.body.dataset.dew=awake()?p.lens:'off';
  }
  for(const key of ['sky','tempo','lens','autoTune','pulse24']){
    const el=$('s-'+key);
    if([...el.options].some(o=>o.value===p[key]))el.value=p[key];p[key]=el.value;
    el.onchange=()=>{p[key]=el.value;save();sky();if(key==='autoTune'){applied='';refreshSettings();if(p.autoTune==='auto')calibrate(true);}};
  }
  let applied='',measuring=false,baseline=0;
  const old=window.lostGraphics;
  window.lostGraphics=q=>{
    const limit=old?old(q):q;
    return limit==='economy'||p.autoTune!=='auto'||!applied?limit:applied;
  };
  function calibrate(manual=false){
    if(measuring||document.hidden||(!manual&&p.autoTune!=='auto'))return;
    const test=$('s-test'),label=$('s-report');
    if(manual&&currentTab===3)test.replaceChildren(...Array.from({length:15},(_,i)=>fruit(i)));
    let startAt=0,last=0,slow=0,frames=0;measuring=true;
    $('s-measure').disabled=true;label.textContent='Measuring frame times…';
    function tick(t){
      if(!startAt)startAt=t;else{frames++;if(t-last>25)slow++;}
      last=t;
      if(t-startAt<1400&&!document.hidden)return requestAnimationFrame(tick);
      measuring=false;test.replaceChildren();$('s-measure').disabled=false;
      if(document.hidden||!frames){label.textContent='Interrupted · test again';return;}
      const fps=Math.round(1000*frames/(t-startAt));
      const tier=slow/frames>.26||fps<38?'economy':fps>=57&&slow/frames<.08?'detail':'balanced';
      label.textContent=fps+' fps · '+slow+'/'+frames+' frames over 25 ms · '+(p.autoTune==='auto'?'Selected ':'Suggested ')+tier+'. Heat and battery limits take priority.';
      if(p.autoTune==='auto'&&applied!==tier){applied=tier;refreshSettings();}
    }
    requestAnimationFrame(tick);
  }
  $('s-measure').onclick=()=>calibrate(true);
  const powers=[0,engine.LINE,engine.BURST,engine.PRISM,engine.GIANT,...engine.TALENTS];
  function pulse(c,n,preview=false){
    const feel=p['feel'+c],weight=window.summitStrength?.(c)??1;
    if(feel==='off'||!weight)return;
    const scale=weight*(feel==='deep'?1.4:feel==='quick'?.62:1);
    const hits=[7+c,11+c%4,7+n*4,12+n,9+(c*3)%11];
    if(n>0)hits.push(15+c%7,13+n*3);
    buzz(hits.map((v,i)=>i%2?v:Math.round(v*scale)),n?'powerPulse':'matchPulse',preview);
  }
  $('s-buzz').onclick=()=>pulse(idx,+$('s-power').value,true);
  window.summitPulse=(f,beat)=>{
    if(p.pulse24!=='on'||!f.removed.length)return false;
    const tile=f.board[f.blasts[0]??f.removed[0]];
    if(beat===1||f.blasts.length||window.lostPulse?.())pulse(engine.color(tile),Math.max(0,powers.indexOf(engine.power(tile))));
    return true;
  };
  window.summitCinema=()=>awake()&&p.tempo!=='off';
  window.summitBeat=(result,f,j)=>{
    if(!j&&performance.now()>baseline&&p.autoTune==='auto'){baseline=performance.now()+30000;calibrate();}
    if(!window.summitCinema()||!engine.complete(state))return 1;
    if(j===0)board.animate?.([{transform:'scale(1)'},{transform:'scale(1.021)'},{transform:'scale(1)'}],{duration:570});
    return j<4?(p.tempo==='long'?2.25:1.52):1;
  };
  const guardian=['Crest','Nimbus','Amber','Rainwing','Mistral'];
  window.summitMeter=r=>{
    meter.hidden=!engine.heights.includes(r?.kind);
    if(meter.hidden)return;
    const boss=r.kind==='guardian',hp=Math.max(0,r.total-r.opened),desc=boss?
      guardian[Math.floor(level.number/50)%5]+' · '+hp+' HP · '+((r.turns+1)%3?'Strike':'Shield')+' · '+names[r.cargo]:
      ({orchid:'Pair the numbered flowers',prismfall:'Cycle · '+names[r.cargo],cavern:'Lit gems',press:r.stage+'/8 pipes · '+names[r.cargo]})[r.kind]+' · '+Math.min(r.total,r.opened)+'/'+r.total;
    if(meter.dataset.kind!==r.kind){
      meter.dataset.kind=r.kind;meter.innerHTML=(boss?owl:'')+'<div><strong></strong><progress></progress></div>';
    }
    const bar=meter.querySelector('progress');
    const phase=boss&&r.cuts?['1/3 · Match the target','2/3 · Fire powers','3/3 · Chain cascades','Shield broken'][r.phase]:'';
    if(boss&&bar.value>hp&&awake())meter.querySelector('svg').animate?.([{transform:'scale(.74) rotate(-12deg)'},{transform:'scale(1)'}],{duration:330});
    meter.querySelector('strong').textContent=phase?phase+' · '+desc:desc;bar.max=r.total;bar.value=boss?hp:r.opened;
  };
  window.summitRound=()=>{sky();meter.dataset.kind='';window.summitMeter(engine.routeView(state.route));};
  window.summitReview=(won,stars,campaign)=>{
    post.replaceChildren();
    const id=level.number;
    if(campaign&&id%50===0)post.append(button('Face the guardian',()=>open(0,id,'guardian')));
    if(campaign&&progress[id]===3)post.append(button('Secret orchard',()=>open(0,id,'cavern')));

    if(engine.heights.includes(activeRun.variant))post.append(button('Cloud Forest',()=>open(0,id,activeRun.variant)));
    window.cupReview?.(won,post);window.raceAgain?.(post);
    post.hidden=!post.childElementCount;
  };
  sky();window.summitRound();
  setInterval(()=>{if(!document.hidden)sky();},60000);
})();
