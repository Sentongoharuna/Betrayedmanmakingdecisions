'use strict';
(() => {
  const modal=$('market'), key=profileStorage(expedition.extraKeys.market);
  let data={};
  try { data=expedition.extras({market:JSON.parse(localStorage.getItem(key))}).market||{}; }catch{}
  const album=data.stamps??=[];
  const prefs=data.settings={lighting:'gloss',motion:'natural',slice:'all',pool:'thin',musicDrive:'full',...data.settings};
  function remember(){
    try{localStorage.setItem(key,JSON.stringify(data));}catch{setMessage('Storage full. Export your progress.');}
  }
  const places=['Kampala','Jinja','Entebbe','Fort Portal'];
  const scenes=['City market','River landing','Lakeside pier','Highland orchards'];
  const names=['Honey Lane','River Roots','Pier Crates','Monkey Trail'];
  const button=(label,fn)=>{
    const el=document.createElement('button');el.textContent=label;el.onclick=fn;return el;
  };
  const count=()=>nutrition.fruits.filter((_,i)=>album.includes('c'+i)).length;
  let city=0, id=unlocked, focus=11;
  $('market-cover').append(fruit(11),fruit(14),fruit(13));
  window.marketHome=()=>{
    $('market-next').textContent=count()+'/15 cards · Nearby play · World league';
  };
  function banner(){
    const canvas=$('m-banner').querySelector('canvas'), c=canvas.getContext('2d');
    const sky=c.createLinearGradient(0,0,0,336);
    sky.addColorStop(0,['#76365d','#17457a','#076991','#254345'][city]);
    sky.addColorStop(.67,['#ffab66','#edb367','#85dacc','#cea252'][city]);
    sky.addColorStop(1,'#ffd996');
    c.fillStyle=sky;c.fillRect(0,0,1100,336);
    function circle(x,y,r,fill){c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
    circle(609,108,77,'#fff1a735');circle(609,108,56,'#fff1bc');
    const path=(d,color)=>{c.fillStyle=color;c.fill(new Path2D(d));};
    path('M0 144 L186 42 L298 115 L423 61 L576 182 L730 108 L920 168 L1100 90 V336H0Z','#34545fa1');
    path('M0 215 Q165 83 362 178 T770 166 T1100 158 V336H0Z','#376351');
    if(city===0){
      for(let j=0;j<21;j++){
        const x=j*54,y=73+j*73%133;
        c.fillStyle=j%3?'#2a4047':'#425659';c.fillRect(x,y,50,240);
        for(let r=0;r<5;r++)for(let k=0;k<4;k++){
          c.fillStyle=(r+j+k)%3?'#feb65f':'#192e38';c.fillRect(x+5+k*11,y+9+r*19,6,10);
        }
      }
      for(let j=0;j<24;j++){
        c.fillStyle=j%2?'#a23938':'#ffd58a';c.fillRect(j*48,247,48,51);
        circle(j*48+24,296,24,c.fillStyle);
      }
    }else if(city===3){
      for(let j=0;j<7;j++)path('M0 '+(175+j*22)+' Q335 '+(320+j*20)+' 670 '+(184+j*27)+'T1100 '+(152+j*24)+'V350H0Z',j%2?'#568451':'#93b740');
      for(let j=0;j<26;j++){const x=48*j,y=185+Math.cos(j)*19;circle(x,y,25,'#234e3b');circle(x-8,y-9,12,'#4e8548');circle(x+4,y,5,'#ffc535');}
    }else{
      c.fillStyle=city===1?'#369da2':'#15749b';c.fillRect(0,196,1100,140);
      for(let i=0;i<56;i++){c.fillStyle=i%3?'#fff5ce45':'#e0f8daa5';c.fillRect(i*137%1100,204+(i*37)%132,28+i%25,3);}
      if(city===1){
        for(const x of [425,715]){
          c.fillStyle='#f9ca94';c.fillRect(x,64,9,176);c.lineWidth=2;
          for(let j=-4;j<=4;j++){c.beginPath();c.moveTo(x,66);c.lineTo(x+j*34,183);c.strokeStyle='#f8d9a1';c.stroke();}
        }
        c.fillStyle='#473c38';c.fillRect(0,183,1100,11);
      }else{
        path('M425 254H631L595 282H468Z','#873b2a');path('M531 240L530 78L438 235Z','#ffefcf');path('M540 239V131L616 239Z','#ffb542');
      }
    }
    const shade=c.createLinearGradient(0,0,740,0);shade.addColorStop(0,'#071e26ee');shade.addColorStop(1,'#0d242400');
    c.fillStyle=shade;c.fillRect(0,0,765,336);
    $('m-hero').replaceChildren(fruit(11+city));
    $('m-title').textContent=names[city];
    $('m-region').textContent=scenes[city]+' · '+number(id);
  }
  function plan(){
    const kind=engine.markets[city], board=engine.routeLevel(engine.generate(id),kind);
    $('m-places').replaceChildren(...places.map((p,i)=>{
      const el=button(p,()=>{city=i;plan();});
      el.setAttribute('aria-pressed',String(city===i));
      el.prepend(fruit(11+i));return el;
    }));
    $('m-id').value=id;
    $('m-help').textContent=engine.routeModes[kind].help;
    const cleared=supplies.expedition.routes.includes(kind+':'+id);
    const goals=board.goals.map(g=>number(g.amount)+' '+(g.type==='score'?'points':['traps','roots','crates','fruit'][city]));
    $('m-objective').textContent=(cleared?'✓ Cleared · ':'')+goals.join(' + ')+' · '+board.moves+' moves · '+
      nutrition.talents[11+city].modes[(id-1)%2].name;
    $('m-start').disabled=id>unlocked;
    $('m-start').textContent=id>unlocked?'Campaign locked':'Play level '+number(id);
    $('m-fruit').textContent=nutrition.fruits[11+city].name+' · talents and benefits';
    $('m-host').textContent='Host level '+number(id);
    banner();
  }
  function cards(){
    const rare=nutrition.fruits.filter((_,i)=>album.includes('r'+i)).length;
    $('m-count').textContent=count()+'/15 collected · '+rare+' rare';
    $('m-album').replaceChildren(...nutrition.fruits.map((f,i)=>{
      const has=album.includes('c'+i), special=album.includes('r'+i);
      const el=button(special?'★':has?'✓':'○',()=>{focus=i;cards();});
      el.className=special?'rare':has?'found':'missing';el.prepend(fruit(i));
      el.setAttribute('aria-label',f.name+(special?' rare':has?' collected':' missing'));
      el.setAttribute('aria-pressed',String(focus===i));return el;
    }));
    const item=nutrition.fruits[focus],group=nutrition.groups[item.group],badge=FruitJournal.fruitBadges[focus];
    $('m-detail').textContent=item.name+' · '+group.name+' '+item.amount+' '+group.unit+' per 100 g · Grade '+item.grade+'. '+group.benefit+' '+badge[0]+' · '+badge[1]+'.';
  }
  function navigate(name){
    for(const btn of $('m-tabs').children){
      const active=name===btn.dataset.market;
      btn.setAttribute('aria-pressed',String(active));
      $('m-'+btn.dataset.market).hidden=!active;
    }
    if(name==='cities')plan();
    if(name==='cards')cards();
    if(name==='play')window.leaguePanel?.(id,city);
    if(name==='studio')$('m-master').textContent='Home switches · Music '+(supplies.settings.music?'on':'off')+' · Vibration '+(supplies.settings.haptics?'on':'off');
    modal.scrollTop=0;
  }
  for(const b of $('m-tabs').children)b.onclick=()=>navigate(b.dataset.market);
  function open(name){modal.showModal();navigate(name);}
  $('market-open').onclick=()=>{$('home').close();id=unlocked;open('cities');};
  $('market-close').onclick=$('market-home').onclick=()=>{modal.close();openHome();};
  $('m-id').onchange=()=>{const n=$('m-id').valueAsNumber; if(Number.isInteger(n)&&n>0&&n<=engine.TOTAL)id=n;plan();};
  $('m-current').onclick=()=>{id=unlocked;plan();};
  function guide(n){modal.close();$('talent-fruit').value=n;openGuide();renderTalent();$('talent-fruit').scrollIntoView({block:'center'});}
  $('m-drill').onclick=()=>guide(focus);
  $('m-fruit').onclick=()=>guide(city+11);
  for(const practice of [true,false])$('m-'+(practice?'practice':'start')).onclick=()=>{
    if(id>unlocked&&!practice)return;
    modal.close();start(id,practice,null,false,null,null,null,null,{variant:engine.markets[city]});
  };
  $('m-return').onclick=()=>{
    $('result').close();
    const stop=engine.markets.indexOf(activeRun.variant);
    if(stop>=0){id=activeRun.id;city=stop;}
    open(window.leagueRace?.()?'play':stop>=0?'cities':'cards');
  };
  window.marketReview=won=>{
    OrchardAudio.drive(0);
    const messages=[];
    const market=engine.markets.includes(activeRun.variant);
    if(won&&!practice&&!activeRun.duel){
      const newCards=[];
      nutrition.fruits.forEach(({name},i)=>{
        if((state.counts[i]||journal.fruitCleared[i]||journal.fruitBadges.includes(i))&&!album.includes('c'+i)){
          album.push('c'+i);newCards.push(name);
        }
        if(journal.fruitBadges.includes(i)&&!album.includes('r'+i)){
          album.push('r'+i);messages.push('★ Rare '+name);
        }
      });
      if(newCards.length)messages.unshift('Cards · '+newCards.join(', '));
      for(let row=0;row<3;row++)for(const type of ['c','r']){
        const key='row'+type+row;
        if(!album.includes(key)&&Array.from({length:5},(_,j)=>album.includes(type+(5*row+j))).every(Boolean)){
          album.push(key);supplies[type==='c'?'harvest':'giants']++;
          messages.push('Set complete · +1 '+(type==='c'?'Harvest':'Giant'));
        }
      }
      remember();persistSupplies();renderStats();
    }
    const race=window.leagueFinish?.(won);
    $('m-recap').hidden=!market&&!race&&!messages.length;
    if(market||race)$('lost-review').after($('m-recap'));
    else $('result').append($('m-recap'));
    $('m-earned').textContent=race||messages.join(' · ')||(won?'Market cleared':'Try the market again');
    $('m-return').textContent=race?'Race results':market?'Return to markets':'Open cards';
    $('m-mp4').hidden=!won||$('review-highlight').hidden||!window.OrchardDevice?.beginMontage;
    if(won&&!practice)window.marketSync?.(true);
  };
  for(const field of ['motion','slice','lighting','pool','musicDrive']){
    const input=$('m-'+field);
    if([...input.options].some(o=>o.value===prefs[field]))input.value=prefs[field];
    else prefs[field]=input.value;
    input.onchange=()=>{prefs[field]=input.value;remember();apply();};
  }
  const choice=$('m-touch'), slider=$('m-power');
  choice.replaceChildren(...nutrition.fruits.map((item,i)=>new Option(item.name,i)));
  function syncSlider(){
    slider.value=prefs['touch'+choice.value]??70;
    $('m-test').textContent='Test '+nutrition.fruits[choice.value].name+' · '+slider.value+'%';
  }
  choice.onchange=syncSlider;
  slider.oninput=()=>{prefs['touch'+choice.value]=+slider.value;remember();syncSlider();};
  $('m-test').onclick=()=>window.marketPulse(+choice.value,null,true);
  syncSlider();
  function apply(){
    document.body.dataset.reflection=prefs.lighting;
    document.body.dataset.landing=prefs.motion;
    if(prefs.musicDrive==='off')OrchardAudio.drive(0);
  }
  const playing=()=>!motionOff()&&document.body.dataset.graphics!=='economy'&&!document.body.classList.contains('valley-lowflash');
  window.summitStrength=c=>(prefs['touch'+c]??70)/70;
  window.summitSlices=()=>prefs.slice;
  window.marketPulse=(color,mode,preview=false)=>{
    const strength=(prefs['touch'+color]??70)/70;
    if(!strength)return true;
    const pattern=mode==null?[7+color,12+color%3*5,6+(color*5)%13]:nutrition.talents[color].haptic[mode];
    buzz(pattern.map((n,i)=>i%2?n:Math.max(1,Math.round(n*strength))),mode==null?'matchPulse':'powerPulse',preview);
    return true;
  };
  window.marketTouch=frame=>{
    if(frame.blasts.length||!frame.removed.length)return false;
    return window.marketPulse(engine.color(frame.board[frame.removed[0]]),null);
  };
  const mass=[.44,.82,.57,.58,.24,.6,1.2,.48,1.15,.54,1.32,.66,.94,.8,.62];
  window.marketDrop=frame=>{
    if(!playing()||prefs.motion==='classic')return;
    for(const [cell,rows] of frame.moved){
      const img=cells[cell].firstChild;
      if(!img.animate)continue;
      const weight=mass[engine.color(frame.board[cell])], jump=(prefs.motion==='spring'?19:10)*Math.sqrt(rows)/(weight+.65);
      const land=.61+weight*.09, squash=1+.11*weight;
      const timing=[{translate:'0 '+(-rows*110)+'%',easing:'cubic-bezier(.4,0,.9,.52)'},{translate:'0 0',scale:squash+' '+(2-squash),offset:land},
        {translate:'0 -'+jump+'%',scale:'.97 1.03',offset:land+(1-land)*.4},{translate:'0 0',scale:'1 1',offset:1}];
      img.animate(timing,{duration:pace()*(176+Math.min(7,rows)*6),easing:'linear'});
    }
  };
  const layer=document.createElement('canvas'),ctx=layer.getContext('2d');
  layer.className='lost-liquid';layer.ariaHidden='true';
  const inners=new Map(),pieces=[],streams=[];
  let tick=0;
  function flow(now){
    tick=0;
    const w=layer.width,h=layer.height;
    ctx.clearRect(0,0,w,h);
    if(document.hidden||document.querySelector('dialog[open]')||!playing()){pieces.length=streams.length=0;return;}
    for(let i=streams.length-1;i>=0;i--){
      const s=streams[i],t=Math.max(0,(now-s.time)/s.duration);
      if(t>=1){streams.splice(i,1);continue;}
      const x=s.x*w, y=s.y*h,depth=h*(prefs.pool==='full'?.024:.012)*Math.sin(t*Math.PI);
      const fall=Math.min(1,t*t*9);
      ctx.globalAlpha=.77*(1-t*t);ctx.lineCap='round';ctx.strokeStyle=s.dye;ctx.lineWidth=w*.008;
      const base=h-depth;
      if(t<.56){
        ctx.beginPath();ctx.moveTo(x,y+(base-y)*Math.max(0,t*3.5-1));
        ctx.quadraticCurveTo(x+Math.sin(t*18)*7,(base-y)*fall*.5+y,x,y+(base-y)*fall);ctx.stroke();
      }
      if(t>.30){
        const width=w*Math.min(.22,(t-.29)*.66);
        ctx.fillStyle=s.dye;ctx.beginPath();ctx.moveTo(x-width,h);
        for(let j=-10;j<=10;j++)ctx.lineTo(x+width*j/10,h-depth*Math.sqrt(1-(j/10)**2)*(1+.2*Math.sin(j+24*t)));
        ctx.lineTo(x+width,h);ctx.fill();
        ctx.fillStyle='#fffad8b9';ctx.fillRect(x-width*.35,h-depth*.65,width*.65,1.5);
      }
    }
    for(let i=pieces.length-1;i>=0;i--){
      const p=pieces[i],t=Math.max(0,(now-p.time)/p.duration);
      if(t>=1){pieces.splice(i,1);continue;}
      ctx.globalAlpha=Math.min(1,(1-t)*2.7);
      ctx.save();ctx.translate(w*(p.x+p.sign*t*.083),h*(p.y-.20*t+.31*t*t));
      ctx.rotate(p.sign*(t*1.9-.17));
      ctx.beginPath();ctx.rect(p.sign<0?-p.r:0,-p.r,p.r,p.r*2);ctx.clip();
      ctx.drawImage(p.img,-p.r,-p.r,p.r*2,p.r*2);ctx.restore();
    }
    ctx.globalAlpha=1;
    if(pieces.length||streams.length)tick=requestAnimationFrame(flow);
  }
  window.marketSplash=(frame,beat,speed)=>{
    const goal=state.goals.reduce((sum,g)=>sum+Math.min(1,engine.goalValue(state,g)/g.amount),0)/state.goals.length;
    OrchardAudio.drive(({off:0,soft:.55,full:1}[prefs.musicDrive])*Math.min(1,.13+beat*.14+goal*.52));
    if(!ctx||!playing()||!particlesOn())return;
    if(!layer.isConnected)$('effects').append(layer);
    const bounds=layer.getBoundingClientRect();
    if(!bounds.width)return;
    const size=Math.min(1200,Math.round(bounds.width*devicePixelRatio));
    if(size!==layer.width){layer.width=size;layer.height=Math.round(size*bounds.height/bounds.width);}
    const time=performance.now(),duration=480*pace()*speed;
    for(const cell of frame.removed.slice(0,4)){
      const box=cells[cell].getBoundingClientRect(),x=(box.left+box.width/2-bounds.left)/bounds.width,y=(box.top+box.height/2-bounds.top)/bounds.height;
      const color=engine.color(frame.board[cell]);
      if(prefs.pool!=='off'&&streams.length<10)streams.push({time,x,y,dye:juiceColors[color],duration:duration*2.35});
      if(prefs.slice==='off'||(prefs.slice==='power'&&!frame.blasts.length)||pieces.length>=16)continue;
      if(!inners.has(color))inners.set(color,FruitArt.interior(color));
      for(const sign of [-1,1])pieces.push({img:inners.get(color),r:layer.width*.064,time,duration,sign,x,y});
    }
    for(const cell of frame.blasts){
      const color=engine.color(frame.board[cell]);
      if(color!==14&&color!==12)continue;
      const wave=document.createElement('span');wave.className=color===14?'m-ring':'m-seeds';
      wave.style.left=((cell%8+.5)*12.5)+'%';wave.style.top=((Math.floor(cell/8)+.5)*12.5)+'%';
      $('effects').append(wave);setTimeout(()=>wave.remove(),700);
    }
    if(!tick)tick=requestAnimationFrame(flow);
  };
  window.marketRound=()=>{OrchardAudio.drive(0);pieces.length=streams.length=0;window.leagueRound?.();};
  apply();window.marketHome();
})();

// Sample the selected range, including every selected move and the final board.
$('m-mp4').onclick=async()=>{
  const device=window.OrchardDevice, edit=window.pearlCut?.()??clipData(activeRun);
  if(!device?.beginMontage||!edit)return;
  const canvas=document.createElement('canvas'), notify=window.fruitHighlightStatus;
  const rate=edit.fast?60:edit.hd?24:12;
  canvas.width=edit.frame==='landscape'?768:512;canvas.height=edit.frame==='portrait'?768:512;
  if(edit.hd){canvas.width=edit.frame==='landscape'?1920:1080;canvas.height=edit.frame==='portrait'?1920:1080;}
  const ink=canvas.getContext('2d');
  const sequence=[];
  for(const step of edit.frames){
    const ticks=step.podium?rate:Math.max(2,Math.round(rate/12*(step.hits.length?4:6)/edit.speed));
    for(let n=0;n<ticks;n++)sequence.push([step,n/ticks]);
  }
  if(sequence.length>rate*20){notify('This cut exceeds 20 seconds. Shorten the range or increase playback speed.');return;}
  $('keep-review').click();
  $('m-mp4').disabled=true;
  try{
    notify('Preparing montage…');
    if(edit.fast&&!device.canFilm60(canvas.width,canvas.height)){notify('60 fps unavailable for this frame. Choose 24 fps or change orientation.');return;}
    const pcm=await window.filmVoice();
    if(!(device.filmStart?device.filmStart(canvas.width,canvas.height,sequence.length,edit.music,edit.fast,pcm):device.beginMontage(canvas.width,canvas.height,sequence.length,edit.music)))throw Error();
    for(let i=0;i<sequence.length;i++){
      if(!$('result').open){device.abortMontage();return;}
      const [step,t]=sequence[i];
      ink.save();
      const zoom=1+.035*Math.sin(Math.PI*t)*(step.hits.length?1:.25);
      ink.translate(canvas.width*(1-zoom)/2,canvas.height*(1-zoom)/2);
      ink.scale(zoom,zoom);
      if(step.podium)window.pearlTitle(ink,step,t);else paintReplay(ink,step,true,t);ink.restore();
      window.filmFX(ink,step,t);
      if(!device.montageFrame(canvas.toDataURL('image/jpeg',.91).split(',')[1]))throw Error();
      if(i%3===0){notify('Rendering MP4 · '+Math.round(100*(i+1)/sequence.length)+'%');await new Promise(r=>setTimeout(r,1));}
    }
    if(!device.endMontage())throw Error();
    notify('Choose a folder for your MP4.');
  }catch{device.abortMontage();notify('MP4 could not be encoded. Try Compact quality, a shorter range, silent audio or GIF.');}
  finally{$('m-mp4').disabled=false;}
};
