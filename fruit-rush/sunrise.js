'use strict';
(()=>{
  const g=supplies.grove,G=Grove25,names=Pearl.names;
  const save=()=>persistSupplies();
  const newEl=(tag,id)=>{const el=document.createElement(tag);el.id=id;return el;};
  const actions=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;return b;};
  const win=newEl('dialog','sun25');
  win.setAttribute('aria-labelledby','su-title');
  win.innerHTML=`
    <div class="dialog-head"><h2 id="su-title">Golden orchard</h2><button aria-label="Back to Home" id="su-close">×</button></div>
    <nav class="su-nav"><button>Trees</button><button>Prizes</button><button>Coach</button><button>Effects</button><button>World</button></nav>
    <section id="su-garden">
      <div class="su-grove"><div id="su-tree"></div><small id="su-grade"></small><strong id="su-harvest"></strong></div>
      <div id="su-palette" aria-label="Your fruit trees"></div>
      <div id="su-points"></div><progress id="su-progress"></progress>
      <div class="su-pair"><button id="su-pick">Pick reward</button><button id="su-focus">Fruit settings</button></div>
      <button class="su-row" id="su-model">Open 3D view and fruit talents</button>
      <p>Fruit from the first clear of each campaign board grows these trees. Pick the gold when a tree reaches a new stage.</p>
    </section>
    <section id="su-prizes" hidden>
      <div class="su-box"><small>FIVE UNBEATEN</small><h3 id="su-streak"></h3><div id="su-stamps"></div><p>Win five campaign boards in order for 50 gold and a Harvest booster. One prize per starting level. Leaving a board after a move or losing ends the run. Assists pause for tournament boards.</p><button class="su-row" id="su-tour"></button><button class="su-row" id="su-forfeit" hidden>End this run</button></div>
      <h3>Perfect harvest</h3><p id="su-perfect"></p><button id="su-giant" class="su-row">Equip a Giant</button>
      <h3>Treasure room</h3><p id="su-room-status"></p>
      <div id="su-room"></div>
      <label>Guardian battles<select id="su-stages"><option value="on">Three stages</option><option value="off">Original</option></select></label>
      <button id="su-battle" class="su-row">Visit the next guardian</button>
    </section>
    <section id="su-coach" hidden>
      <div class="su-box"><small id="su-person"></small><h3 id="su-rating"></h3><p id="su-skill"></p></div>
      <label>Move advice<select id="su-coaching"><option value="goals">Goal progress</option><option value="points">Score</option><option value="off">Off</option></select></label>
      <label>Help on new attempts<select id="su-assist"><option value="off">Off</option><option value="adaptive">After a loss</option><option value="guided">Always +4</option></select></label>
      <p>Adaptive help gives two extra moves per loss on the same campaign level, up to four. Each pair adds 15 seconds on the standard clock. Assisted attempts are unranked and do not earn perfect bonuses.</p>
      <p id="su-recommend"></p><button class="su-row" id="su-plan">Plan next level</button>
      <div id="su-lesson"></div>
    </section>
    <section id="su-effects" hidden>
      <div id="su-sample"><div id="su-icon"></div></div>
      <label>Fruit<select id="su-fruit"></select></label>
      <label>Skin detail<input id="su-shine" type="range" min="0" max="100"></label>
      <label>Juice impact<select id="su-spray"><option value="signature">Fruit signature</option><option value="splash">Splash only</option><option value="slice">Cut only</option><option value="off">Off</option></select></label>
      <label>Fruit volume<input id="su-gain" type="range" min="0" max="100"></label>
      <button class="su-row" id="su-demo">Test cut and sound</button>
      <h3>All fruit</h3>
      <label>Finish<select id="su-material"><option value="dew">Fresh dew</option><option value="silk">Soft light</option><option value="original">Original</option></select></label>
      <label>Reward glass<select id="su-glass"><option value="full">Flowing juice</option><option value="soft">Meter only</option><option value="off">Off</option></select></label>
      <label>Cut duration<select id="su-speed"><option value="short">Quick</option><option value="medium">Normal</option><option value="long">Slow</option></select></label>
      <label>Tree backdrop<select id="su-style"><option value="sun">Sunlight</option><option value="moon">Moonlight</option><option value="dawn">Coral dawn</option></select></label>
      <label>Combo music<select id="su-music"><option value="rise">Rising melody</option><option value="drums">Percussion</option><option value="classic">Original</option></select></label>
      <label>Fruit sound<select id="su-wide"><option value="position">Board position</option><option value="wide">Wide stereo</option><option value="off">Original</option></select></label>
      <button class="su-row" id="su-voice">My praise recordings</button>
      <p>Home controls sound and music. Reduced motion and economy graphics take priority.</p>
    </section>
    <section id="su-world" hidden></section>
    <p id="su-status" role="status"></p>
    <button class="su-row" id="su-return">Back to Home</button>`;
  document.body.append(win);
  $('summit-open').insertAdjacentHTML('beforebegin','<button id="su-continue"></button><button id="su-open"><span id="su-cluster"></span><span>Golden orchard<small id="su-summary"></small></span><b>›</b></button>');
  $('su-cluster').replaceChildren(fruit(0),fruit(8),fruit(1));
  const meter=newEl('div','su-meter');
  meter.innerHTML='<span id="su-glass-icon"><i></i></span><div><strong id="su-juice"></strong><small id="su-live"></small></div><progress max="1"></progress>';
  $('live-trial').before(meter);
  const recap=newEl('div','su-recap'),lesson=newEl('section','su-review-advice');
  $('result-detail').after(recap);$('harvest-highlight-tools').before(lesson);
  const tabs=[...win.querySelectorAll('.su-nav button')],panels=[...win.querySelectorAll(':scope > section')];
  const eligible=()=>activeRun?.full&&!practice&&!finished&&!level.route;
  let advice,teaching,view=0,fruitId=g.tagged;
  function home(){
    $('su-continue').textContent=finished?'View last result':'Play · '+$('level-title').textContent;
    const rooms=G.rooms(progress,g.rooms).length;
    $('su-summary').textContent=(rooms?rooms+' treasure room'+(rooms>1?'s':''):G.tier(g.rating)+' · '+g.rating)+' · Trees · World Cup';
  }
  $('su-continue').onclick=()=>$('home-play').click();
  window.groveHome=home;
  function reward(obj){
    if(!obj)return;
    for(const key of ['harvest','water','giants'])supplies[key]+=obj[key]||0;
    if(obj.gold){journal.coins+=obj.gold;recordGold('Golden orchard',obj.gold);}
    save();renderTools();renderStats();home();
    OrchardAudio.play('reward',{tones:[523,659,784,1046]});
    buzz([18,44,28],'rewardPulse');
  }
  const stages=[.13,.26,.45,.65,.76,.9,.96,1];
  function orchard(){
    const t=G.tree(g,fruitId,journal.fruitCleared);
    const svg='<svg viewBox="0 0 260 178" aria-hidden="true"><ellipse fill="#073c394d" cx="130" cy="164" rx="87" ry="9"/><path fill="#663c29" d="M107 166 Q128 153 119 109L72 71Q101 79 121 98L127 35L140 94L186 58L141 116Q137 156 156 166Z"/><path d="M120 161Q133 124 130 76" stroke="#b47942" stroke-width="6" fill="none"/>'+
    [[76,84],[180,83],[131,41],[97,58],[159,58],[128,87]].map(([x,y],j)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="40" ry="33" fill="'+['#164c32','#286436','#559d39','#478934','#86b936','#367731'][j]+'"/>').join('')+'</svg>';
    const tree=$('su-tree');tree.innerHTML=svg;tree.style.setProperty('--grown',String(stages[t.stage]));
    for(let j=0;j<t.stage;j++){
      const f=fruit(fruitId),[x,y]=[[50,30],[24,47],[72,52],[39,58],[64,32],[36,24],[57,60]][j];
      f.style.left=x+'%';f.style.top=y+'%';tree.append(f);
    }
    if(!t.stage)tree.replaceChildren(fruit(fruitId));
    tree.classList.toggle('su-seed',!t.stage);
    $('su-grade').textContent='GRADE '+nutrition.fruits[fruitId].grade+' · '+t.title.toUpperCase();
    $('su-harvest').textContent=names[fruitId];
    const f=nutrition.fruits[fruitId],group=nutrition.groups[f.group];
    $('su-points').textContent=group.name+' · '+t.amount+' harvested'+(t.next?' · '+(t.next-t.amount)+' until '+t.next:' · Fully grown');
    $('su-progress').max=t.next||1;$('su-progress').value=t.next?t.amount:1;
    $('su-pick').textContent=t.payout?'Collect '+t.payout+' gold':'No gold ready';
    $('su-pick').disabled=!t.payout;
    $('su-palette').replaceChildren(...names.map((name,i)=>{
      const b=actions('',()=>{fruitId=g.tagged=i;save();orchard();});
      b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',i===fruitId);
      b.append(fruit(i));if(G.tree(g,i,journal.fruitCleared).payout)b.className='su-ripe';
      return b;
    }));
  }
  $('su-pick').onclick=()=>{
    const {payout}=G.tree(g,fruitId,journal.fruitCleared,true);
    if(!payout)return;reward({gold:payout});orchard();$('su-status').textContent='Picked '+payout+' gold from '+names[fruitId]+'.';
  };
  $('su-focus').onclick=()=>tab(3);
  $('su-model').onclick=()=>{
    win.close();summitOpen(1);$('s-pick').value=fruitId;$('s-pick').onchange();
  };
  function prizePanel(){
    const t=g.tour,k=t?t.next-t.from:0;
    $('su-streak').textContent=t?k+' / 5 · Level '+t.next:g.cups.length+' trophies';
    $('su-stamps').replaceChildren(...Array.from({length:5},(_,i)=>{
      const el=document.createElement('b');el.className=i<k?'su-earned':'';el.textContent=i<k?'★':String(i+1);return el;
    }));
    const first=Math.min(9996,unlocked);
    $('su-tour').textContent=t?'Continue at '+t.next:'Start at Level '+first;
    $('su-tour').disabled=!t&&g.cups.includes(first);
    $('su-forfeit').hidden=!t;
    $('su-perfect').textContent=g.golden.length+' perfect levels · '+supplies.giants+' Giants ready ('+g.stock+' golden with a bonus move). Earn one per level for three stars with no boosts or assists.';
    $('su-giant').disabled=!supplies.giants;
    const available=G.rooms(progress,g.rooms),id=available[0];
    const chest=$('su-room');chest.replaceChildren();
    const next=Array.from({length:100},(_,i)=>i+1).find(i=>!g.rooms.includes(i));
    const count=next?Array.from({length:100},(_,i)=>progress[(next-1)*100+i+1]).filter(Boolean).length:100;
    $('su-room-status').textContent=id?'Orchard '+id+' · Choose one chest.':next?'Orchard '+next+' · '+count+'/100 boards cleared. Finish all 100 to open the room.':'All treasures collected!';
    if(id)['+'+(100+id)+' gold','+'+(2+Math.floor(id/25))+' Giants','4 Harvest + 3 Water'].forEach((label,i)=>{
      const b=actions(label,()=>{
        const payment=G.chest(g,progress,id,i);if(!payment)return;
        reward(payment);chest.querySelectorAll('button').forEach(el=>el.disabled=true);
        $('su-room-status').textContent='Treasure collected · '+label;
        window.sunChest?.(win,label,i);
        if(!motionOff())b.animate?.([{transform:'scale(1)'},{transform:'translateY(-15px) scale(1.1)'},{transform:'none'}],{duration:510});
        setTimeout(()=>{if(view===1&&win.open)prizePanel();},1100);
      });chest.append(b);
    });
  }
  $('su-tour').onclick=()=>{
    if(!g.tour){const from=Math.min(unlocked,9996);if(g.cups.includes(from))return;g.tour={from,next:from};save();}
    win.close();
    if(eligible()&&level.number===g.tour.next&&!activeRun.assist){window.orchardClock.sync(true);updateMeter();return;}
    previewMission(g.tour.next,false,null,true);
  };
  $('su-forfeit').onclick=()=>{g.tour=null;save();prizePanel();updateMeter();};
  $('su-giant').onclick=()=>{
    win.close();previewMission(unlocked,false,null,true);
    const choose=$('brief-giant');
    if(choose.options.length>1){choose.selectedIndex=1;choose.dispatchEvent(new Event('change'));choose.scrollIntoView({block:'center'});}
  };
  $('su-battle').onclick=()=>{win.close();summitOpen(0,Math.ceil(unlocked/50)*50,'guardian');};
  function coach(){
    $('su-person').textContent=profileBook.slots.find(a=>a.id===profileBook.active)?.name+' · '+g.games+' rated boards';
    $('su-rating').textContent=G.tier(g.rating)+' · '+g.rating;
    $('su-skill').textContent='Your first unassisted result on each campaign level sets this rating. Stars, remaining moves, difficulty and booster use affect the change.';
    const plus=G.assist(g,unlocked);
    $('su-recommend').textContent='Level '+unlocked+' · '+(plus?'+'+plus+' moves on the next attempt.':g.failures&&g.failed===unlocked?'Try adaptive help or rehearse a swap.':'Standard rules.');
    showTip($('su-lesson'));
  }
  $('su-plan').onclick=()=>{win.close();previewMission(unlocked,false,null,true);};
  function showTip(box){
    box.replaceChildren();
    const a=teaching;
    if(!a||g.coach==='off')return;
    const title=document.createElement('h3'),description=document.createElement('p');
    const b=a.best,fmt=m=>m.map(expedition.coordinate).join(' ↔ ');
    title.textContent=b.won?'A winning swap was available':'A stronger swap on turn '+(a.turn+1);
    description.textContent=fmt(a.actual.move)+' earned '+a.actual.delta+' points. '+fmt(b.move)+' would earn '+b.delta+' with '+b.combo+' cascade'+(b.combo===1?'':'s')+'. '+a.extra;
    if(g.crown.depth==='two'){
      const r=expedition.replay(a.run);
      if(r)a.plan??=Crown26.plan(r.state,g.coach);
      if(a.plan)description.textContent+=' Best line · '+a.plan.steps.map(fmt).join(' then ')+' · +'+number(a.plan.delta)+' points'+(a.plan.won?' · clears the board':'')+'.';
    }
    box.append(title,description,actions(a.plan?'Practise this line':'Practise that swap',()=>{
      const run={...a.run,practice:true,coached:true};
      delete run.deadline;delete run.startedAt;
      const r=expedition.replay(run);if(!r)return;
      win.close();$('result').close();start(run.id,true,null,false,null,null,null,r,{run});
      hinted=(a.plan?.steps[0]||b.move).slice();window.sunPractice?.(a.plan?.steps);renderBoard();setMessage('Try '+fmt(hinted)+' · practice only.');
    }));
  }
  window.groveCompare=(a,b)=>{
    if(!eligible()||g.coach==='off')return;
    const candidate=G.evaluate(state,[a,b],g.coach,activeRun.actions.length);
    if(!candidate||advice&&advice.diff>=candidate.diff)return;
    const benefits=candidate.best.gains.map((x,i)=>x>candidate.actual.gains[i]?'+'+(x-candidate.actual.gains[i])+' '+goalPresentation(state.goals[i]).name:'').filter(Boolean);
    advice={...candidate,extra:benefits.length?'Extra progress · '+benefits.join(' · '):'',run:{...activeRun,actions:activeRun.actions.slice()}};
  };
  function setExample(){
    const i=fruitId;
    if($('sb-inside'))$('sb-inside').value=g.crown.inside[i];
    $('su-fruit').value=i;$('su-icon').replaceChildren(fruit(i));
    $('su-shine').value=g.skins[i]-1;$('su-gain').value=g.gain[i]-1;$('su-spray').value=g.sprays[i];
  }
  $('su-fruit').replaceChildren(...names.map((n,i)=>new Option(n,i)));
  $('su-fruit').onchange=e=>{fruitId=g.tagged=+e.target.value;save();setExample();};
  for(const [id,key] of [['shine','skins'],['gain','gain'],['spray','sprays']]){
    $('su-'+id).onchange=e=>{g[key][fruitId]=id==='spray'?e.target.value:1+Number(e.target.value);save();window.refreshDew?.(fruitId);};
  }
  for(const key of ['stages','assist','coach','material','glass','speed','style','music','wide']){
    const el=$('su-'+(key==='coach'?'coaching':key));el.value=key==='stages'?g.stages?'on':'off':g[key];
    el.onchange=()=>{g[key]=key==='stages'?el.value==='on':el.value;save();if(view===2)coach();if(key==='material')window.refreshDew?.();updateMeter();win.dataset.style=g.style;};
  }
  $('su-demo').onclick=()=>{OrchardAudio.unlock();window.demoJuice?.(fruitId);};
  $('su-voice').onclick=()=>{win.close();$('v-open').click();};
  function tab(i){
    view=i;tabs.forEach((b,j)=>{b.setAttribute('aria-pressed',i===j);panels[j].hidden=i!==j;});
    $('su-status').textContent='';
    if(i===0)orchard();if(i===1)prizePanel();if(i===2)coach();if(i===3)setExample();if(i===4)window.showWorld25?.();
    win.scrollTop=0;
  }
  tabs.forEach((b,i)=>b.onclick=()=>tab(i));
  function open(i){
    for(const d of [$('home'),$('result')])if(d.open)d.close();
    win.dataset.style=g.style;win.showModal();tab(i);
  }
  window.openGrove25=open;
  $('su-open').onclick=()=>open(0);
  win.oncancel=e=>{e.preventDefault();$('su-close').click();};
  $('su-close').onclick=$('su-return').onclick=()=>{win.close();openHome();};
  function updateMeter(){
    const count=state.counts.reduce((a,b)=>a+b,0),limit=30+(level.number%5)*5;
    const filled=Math.min(1,count/limit);
    meter.hidden=!eligible()||g.glass==='off';
    if(meter.hidden)return;
    const best=state.counts.indexOf(Math.max(...state.counts));
    meter.style.setProperty('--juice',juiceColors[best]);meter.style.setProperty('--fill',filled*100+'%');
    $('su-juice').textContent=filled===1?(g.juiced.includes(level.number)?'Juice collected':'Juice ready · +3 on win'):'Juice · '+count+' / '+limit;
    $('su-live').textContent=g.tour?.next===level.number?'Unbeaten · '+(level.number-g.tour.from+1)+'/5':activeRun.assist?'Assisted · +'+activeRun.assist+' moves':g.rated.includes(level.number)?'Replay · '+G.tier(g.rating):'Harvest for your trees';
    meter.querySelector('progress').value=filled;
  }
  window.groveMeter=updateMeter;
  window.groveStart=()=>{advice=null;updateMeter();home();};
  window.groveReview=(won,payment)=>{
    $('result-mark').classList.remove('su-perfect-win');recap.replaceChildren();recap.hidden=true;lesson.replaceChildren();lesson.hidden=true;
    if(activeRun.full&&!practice){
      teaching=advice;showTip(lesson);lesson.hidden=!lesson.childElementCount;
      const rooms=G.rooms(progress,g.rooms);
      let lines=payment?.lines?.slice()||[];
      if(payment?.rating!==undefined)lines.push(G.tier(g.rating)+' '+g.rating+' ('+(payment.rating>0?'+':'')+payment.rating+')');
      if(lines.length){const p=document.createElement('strong');p.textContent=lines.join(' · ');recap.append(p);}
      if(payment?.perfect){
        const trophy=fruit(state.counts.indexOf(Math.max(...state.counts)));
        trophy.classList.add('su-golden');$('result-mark').prepend(trophy);$('result-mark').classList.add('su-perfect-win');
      }else $('result-mark').classList.remove('su-perfect-win');
      if(rooms.length)recap.append(actions('Open treasure room '+rooms[0],()=>open(1)));
      else if(!won&&g.failures)recap.append(actions('Choose help',()=>open(2)));
      else if(won&&level.number%5===0)recap.append(actions('Visit your trees',()=>open(0)));
      recap.hidden=!recap.childElementCount;
      home();
    }
    if(weeklyWeek!==null&&won&&!practice&&!activeRun.duel){recap.hidden=false;recap.append(actions('Enter World Cup',()=>open(4)));}
    if(won)window.groveFinale?.(payment);
  };
  home();updateMeter();
})();
