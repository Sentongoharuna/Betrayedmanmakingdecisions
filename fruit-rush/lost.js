'use strict';

(() => {
  const storageKey = expedition.extraKeys.lost;
  function load(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }
  const local = profileStorage(storageKey);
  const stats = expedition.extras({ lost: load(local) }).lost ?? {};
  const prefs = stats.settings = {
    animal: 'none', affinity: '0', petStyle: '0', hintSlot: 'auto', dock: 'below', boosterOrder: 'harvest',
    slowFinish: true, finishMotion: 'soft', syncPulses: true, juice: 'full', performance: 'auto',
    parade: true, conflict: true, ...stats.settings
  };
  stats.treasures ??= [];
  stats.restored ??= [];
  stats.weekly ??= [];
  function save() {
    try { localStorage.setItem(local, JSON.stringify(stats)); return true; }
    catch { $('lost-status').textContent = 'Device storage full. Please export your save.'; return false; }
  }
  const node = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  const week = () => expedition.weekOf(FruitJournal.dayNumber());
  const creatures = [
    ['none', '○', 'Solo', 'Play the original board'],
    ['crane', '🪶', 'Kito the crane', 'Crossbeam'],
    ['gecko', '🦎', 'Zuri the gecko', 'Sunburst'],
    ['bee', '🐝', 'Piko the bee', 'Prism']
  ];
  const buildings = [
    ['mill', 'Watermill', 'The wheel turns again above the inlet.'],
    ['market', 'Fruit market', 'The stall is full of ripe fruit.'],
    ['tower', 'Hilltop beacon', 'A golden light guides the ferries.']
  ];
  const stops = engine.lostKinds;
  const routeNames = ['Butterflies', 'Fireflies', 'Market', 'Golden Pass'];
  const stopIcons = ['🦋', '✦', '🍍', '⚿'];
  const positions = [[12,65],[36,32],[61,64],[87,32]];
  const trophies = ['Copper', 'Silver', 'Gold'];
  const goals = [3, 8, 16];
  const gifts = [15, 35, 70];
  const earned = (kind, id) => supplies.expedition.routes.includes(kind + ':' + id);
  const seals = id => stops.slice(0,2).filter(kind => earned(kind,id)).length;
  const wonKind = kind => supplies.expedition.routes.some(key => key.startsWith(kind + ':'));
  const unlockedAnimals = () => [true, true, wonKind('glow'), wonKind('minerals')];
  const rank = id => 1 + Number(talentUnlocked(id)) + Number(journal.fruitBadges.includes(id));
  const timeKey = () => week() + ':';
  let page = 'map', destination = 'flutter', selectedLevel = unlocked;
  let drawing = 0;
  const dialog = $('lost');

  // Distant ridges, lake, ribbon path and the permanent village share one canvas.
  function paintMap(time = 0) {
    const canvas = $('lost-scene'), c = canvas.getContext('2d');
    const village = page === 'village';
    const sky = c.createLinearGradient(0,0,0,352);
    sky.addColorStop(0, '#185276'); sky.addColorStop(.49, '#f3af72'); sky.addColorStop(1,'#284942');
    c.fillStyle = sky; c.fillRect(0,0,960,352);
    function oval(x,y,w,h,paint) {
      c.fillStyle = paint; c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2); c.fill();
    }
    function path(d, fill, width = 0) {
      const p = new Path2D(d);
      if (!width) { c.fillStyle = fill; c.fill(p); }
      else { c.strokeStyle = fill; c.lineWidth = width; c.stroke(p); }
    }
    oval(694,92,75,75,'#ffe8a133'); oval(694,92,52,52,'#ffe39e');
    for (let i=0;i<4;i++) {
      const x = 60 + i * 221 + Math.sin(time / 3800 + i) * 10;
      oval(x,40+i%2*26,52,6,'#ffefc048'); oval(x+9,35+i%2*26,31,9,'#ffefc038');
    }
    path('M0 154L130 55L268 164L402 96L501 154L583 102L702 165L830 70L960 135V352H0Z','#537479');
    path('M0 117Q133 109 234 181T522 165T790 160L960 122V352H0Z','#34645e');
    path('M0 202Q186 113 397 222T960 139V352H0Z','#296050');
    path('M0 244Q188 210 352 241T740 228L960 209V352H0Z','#458d92');
    for (let i=0;i<16;i++) oval((i*169)%952,253+(i*43)%90,14+Math.sin(i+time/1500)*6,1.5,'#cdf3d575');
    path('M0 222Q235 300 413 202Q575 138 752 222T960 173V255Q832 303 655 256T309 271T0 263Z','#69964c');
    for (let i=0;i<22;i++) {
      const x = i*46, y = 180 + (i*69)%54;
      c.fillStyle='#513e2c'; c.fillRect(x-3,y,7,32);
      oval(x,y,20,21,'#134c45'); oval(x-5,y-8,16,16,'#388156'); oval(x-10,y-14,10,6,'#81ae49');
      for(let j=0;j<3;j++) oval(x+Math.sin(i+2*j)*13,y-6+j*6,3.4,3.4,j%2?'#f57439':'#ffbd47');
    }
    for (const [i, [name]] of buildings.entries()) {
      const x = [215, 475, 760][i], y = [260,223,258][i];
      c.save(); c.translate(x,y);
      if (!stats.restored.includes(name)) {
        if (village) { oval(0,0,68,13,'#344f39'); c.fillStyle='#f2d897'; c.fillRect(-44,-7,88,6); }
      } else {
        const h = i === 2 ? 130 : 68;
        oval(0,0,76,11,'#203b34aa');
        c.fillStyle='#efc67e'; c.fillRect(-46,-h,92,h);
        c.fillStyle='#934b39'; c.fillRect(-9,-33,18,33);
        path('M-62 '+-h+'l62 -48 62 48Z', '#9f4536');
        path('M-62 '+-h+'l62 -48 -20 48Z','#ff9950');
        for (const offset of [-30,18]) {
          c.fillStyle='#364747'; c.fillRect(offset,-h+12,15,23);
          c.fillStyle='#fff3a0'; c.fillRect(offset+2,-h+14,11,18);
        }
        if (i === 0) {
          c.translate(-47,-13); c.rotate(time / 2100);
          c.strokeStyle='#7a4327'; c.lineWidth=7; c.beginPath(); c.arc(0,0,34,0,Math.PI*2); c.stroke();
          for(let j=0;j<5;j++) { c.rotate(Math.PI/5); c.fillStyle='#bf7434'; c.fillRect(-35,-3,70,6); }
        } else if (i === 1) {
          for(let j=0;j<9;j++) { c.fillStyle=j%2?'#fff2bd':'#ba413e'; c.fillRect(-54+j*12,-64,12,21); }
          for(let j=0;j<11;j++) oval(-50+j*10,-8,6,7,j%2?'#e94a33':'#f8cf44');
        } else {
          oval(0,-109,33+Math.sin(time/480)*5,33,'#fffea433'); oval(0,-109,16,17,'#fff68a');
        }
      }
      c.restore();
    }
    if (!village) {
      const track = 'M115 229C224 269 211 112 345 112S473 226 585 226S711 112 835 112';
      c.lineCap='round'; path(track,'#11352e98',22); path(track,'#fcd485',14);
      c.setLineDash([6,14]); path(track,'#91593e',3); c.setLineDash([]);
    }
    for(let i=0;i<18;i++) {
      const x=(i*131+20)%960;
      oval(x,322-((i*71)%92)+Math.sin(time/600+i)*4,2.5,2.5,'#fcf68d');
    }
  }
  function scene() {
    cancelAnimationFrame(drawing);
    let before=0;
    function tick(now) {
      if (!dialog.open || document.hidden) return;
      if (now-before > 65) { paintMap(now); before=now; }
      if (!motionOff() && document.body.dataset.graphics !== 'economy') drawing=requestAnimationFrame(tick);
    }
    paintMap();
    tick(performance.now());
  }
  dialog.addEventListener('close', () => cancelAnimationFrame(drawing));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && dialog.open) scene(); });
  const mission = () => engine.generate(selectedLevel);
  const petFor = board => {
    const i = creatures.findIndex(item => item[0] === prefs.animal);
    if (i <= 0 || !unlockedAnimals()[i]) return null;
    const options = engine.fruitChoices(board);
    const fruitId = options.includes(+prefs.affinity) ? +prefs.affinity : options[0];
    return { animal: prefs.animal, rank: rank(fruitId), style: Number(prefs.petStyle), fruit: fruitId };
  };
  function map() {
    const id = selectedLevel;
    const base = mission();
    $('lost-id').value = id;
    $('lost-prev').disabled = id <= 1;
    $('lost-next').disabled = id >= engine.TOTAL;
    $('lost-caption').textContent = 'Orchard ' + base.orchard + '   /   Level ' + number(id);
    $('lost-path').replaceChildren(...stops.map((kind,i) => {
      const button = node('button', earned(kind,id) ? '✓' : kind === 'goldgate' && seals(id)<2 ? '?' : stopIcons[i]);
      button.setAttribute('aria-label', engine.routeModes[kind].title + (earned(kind,id) ? ' cleared' : ''));
      button.setAttribute('aria-pressed', String(destination === kind));
      button.style.left = positions[i][0] + '%'; button.style.top = positions[i][1] + '%';
      button.append(node('span',routeNames[i]));
      button.onclick = () => { destination=kind; map(); };
      return button;
    }));
    const pet = petFor(base.board);
    $('lost-route-title').textContent = engine.routeModes[destination].title + (earned(destination,id) ? '  ✓' : '');
    $('lost-info').textContent = engine.routeModes[destination].help;
    $('lost-helper').textContent = pet ? creatures.find(item => item[0] === pet.animal)[2] + ' · Rank ' +
      pet.rank + ' · ' + nutrition.fruits[pet.fruit].name + (pet.fruit !== +prefs.affinity ? ' (substitute on this board)' : '') :
      'Solo · Choose a helper under Friends.';
    $('lost-seals').textContent = seals(id) + '/2 seals · ' + (stats.treasures.includes(id) ? 'Treasure claimed' :
      seals(id) === 2 ? 'Golden Pass open' : 'Clear Butterflies and Fireflies to open Golden Pass');
    const blocked = destination === 'goldgate' && seals(id)<2;
    $('lost-play').disabled = id>unlocked || blocked;
    $('lost-play').textContent = id>unlocked ? 'Campaign locked' : blocked ? 'Find both seals' : 'Play level ' + number(id);
    $('lost-progress').textContent = stats.treasures.length + ' treasures found · ' + stats.restored.length + '/3 landmarks restored';
  }
  function pets() {
    const unlocks = unlockedAnimals();
    $('lost-animals').replaceChildren(...creatures.map(([id,icon,name,help],i) => {
      const button = node('button',icon + ' ' + name);
      button.disabled = !unlocks[i];
      button.setAttribute('aria-pressed',String(id === prefs.animal));
      button.append(node('small', unlocks[i] ? help : 'Clear ' + (i === 2 ? 'Firefly Grove' : 'Mineral Market')));
      button.onclick = () => { prefs.animal=id; save(); pets(); map(); };
      return button;
    }));
    const id = Number(prefs.affinity);
    $('lost-rank').textContent = 'Rank ' + rank(id) + ' · ' + nutrition.fruits[id].name + ' · ' +
      number(journal.fruitCleared[id]) + ' collected. Rank 2 adds ' +
      nutrition.talents[id].modes[+prefs.petStyle].name + ' on a second fruit at ' + FruitJournal.fruitTarget +
      ' collected. A fruit badge earns the final rank and two extra moves.';
  }
  function village() {
    const remaining = stats.treasures.length - stats.restored.length;
    $('lost-stock').textContent = number(Math.max(0,remaining)) + ' unspent treasures · one per landmark';
    $('lost-build').replaceChildren(...buildings.map(([id,name,story])=>{
      const built = stats.restored.includes(id);
      const button = node('button', built ? '✓ ' + name : 'Restore ' + name);
      button.disabled = built || remaining <= 0;
      if (built) button.append(node('small',story));
      button.onclick = () => {
        if (stats.restored.includes(id) || stats.treasures.length<=stats.restored.length) return;
        stats.restored.push(id); save(); village(); map(); scene();
        $('lost-status').textContent = story; OrchardAudio.play('reward');
      };
      return button;
    }));
  }
  function standings() {
    const prefix = timeKey();
    return profileBook.slots.map(({ id,name }) => {
      const data = id === profileBook.active ? stats : load(storageKey + (id === 'main' ? '' : ':' + id));
      const missions = Array.isArray(data?.weekly) ? data.weekly : [];
      const points = new Set(missions.filter(k => typeof k==='string' && k.startsWith(prefix) && !k.startsWith(prefix+'prize:'))).size;
      return { id,name,points };
    }).sort((a,b)=>b.points-a.points || a.name.localeCompare(b.name));
  }
  function team() {
    const scores = standings(), points = scores.reduce((sum,row)=>sum+row.points,0);
    const mine = scores.find(row=>row.id===profileBook.active)?.points || 0;
    const remaining = (week()+1)*7 - 3 - FruitJournal.dayNumber();
    $('lost-week').textContent = points + ' team points · ' + mine + ' from you · resets in ' + remaining + (remaining===1?' day':' days');
    $('lost-ranks').replaceChildren(...scores.map(({name,points})=>node('li',name + ' · ' + points + (points === 1?' mission':' missions'))));
    $('lost-chests').replaceChildren(...goals.map((goal,i) => {
      const key = timeKey()+'prize:'+i, claimed=stats.weekly.includes(key);
      const button = node('button', trophies[i] + ' · ' + Math.min(goal,points) + '/' + goal);
      const bar=node('progress','');bar.max=goal;bar.value=points;
      button.append(bar,node('small',claimed?'Claimed':(mine?'Claim ':'Play to earn ')+gifts[i]+' gold'));
      button.disabled=claimed || points<goal || !mine;
      button.onclick=()=>{
        if (key !== timeKey()+'prize:'+i || stats.weekly.includes(key) || !mine || points<goal) return team();
        stats.weekly.push(key);
        if (!save()) { stats.weekly.pop(); return; }
        journal.coins+=gifts[i]; recordGold('Harvest cup · '+trophies[i],gifts[i]);
        persistSupplies(); renderStats(); team();
        $('lost-status').textContent = '+'+gifts[i]+' gold added to your balance.';
        OrchardAudio.play('reward'); buzz([15,35,24],'rewardPulse');
      };
      return button;
    }));
  }
  function show(tab) {
    page=tab;
    $('lost-status').textContent='';
    for (const button of $('lost-tabs').children) {
      const active = button.dataset.page===page;
      button.setAttribute('aria-pressed',String(active));
      $('lost-'+button.dataset.page).hidden=!active;
    }
    map(); pets(); village(); team();
    $('lost-path').hidden = page==='village';
    scene();
  }
  for (const button of $('lost-tabs').children) button.onclick=()=>show(button.dataset.page);
  function openTrail(id) {
    selectedLevel=id;
    destination=stops.find(kind=>!earned(kind,id)) ?? (stats.treasures.includes(id)?'flutter':'goldgate');
    dialog.showModal();
    show('map');
    dialog.scrollTop=0;
  }
  $('lost-open').onclick=()=>{ $('home').close(); openTrail(unlocked); };
  $('lost-return').onclick=()=>{ $('result').close(); openTrail(level.number); };
  $('lost-close').onclick=$('lost-home').onclick=()=>{ dialog.close(); openHome(); };
  function select(id) {
    if (!Number.isInteger(id) || id<1 || id>engine.TOTAL) { $('lost-id').value=selectedLevel; return; }
    selectedLevel=id; map();
  }
  $('lost-prev').onclick=()=>select(selectedLevel-1);
  $('lost-next').onclick=()=>select(selectedLevel+1);
  $('lost-current').onclick=()=>select(unlocked);
  $('lost-id').onchange=event=>select(event.target.valueAsNumber);
  function launch(trial) {
    if (!trial && (selectedLevel>unlocked || (destination==='goldgate' && seals(selectedLevel)<2))) return;
    dialog.close();
    start(selectedLevel,trial,null,false,null,null,null,null,{variant:destination,companion:petFor(mission().board)});
  }
  $('lost-play').onclick=()=>launch(false);
  $('lost-practice').onclick=()=>launch(true);
  window.lostRetry=()=>{
    if (!activeRun.companion) return false;
    start(activeRun.id,practice,null,false,null,null,null,null,{variant:activeRun.variant,companion:activeRun.companion});
    return true;
  };
  window.lostRound=()=>{
    const panel=$('lost-board'), pet=activeRun.companion;
    panel.hidden=!engine.lostKinds.includes(state.route?.kind);
    panel.replaceChildren();
    if(panel.hidden) return;
    if(pet) panel.append(node('b',creatures.find(item=>item[0]===pet.animal)?.[2]+' · '+nutrition.fruits[pet.fruit].name+' · Rank '+pet.rank));
    if(state.route.kind==='minerals'){
      const kind=state.route.mineral, values=nutrition.minerals[kind];
      panel.append(node('span',kind+' · mg per tile'));
      values.slice(0,state.colors).forEach((mg,id)=>{
        const chip=node('span',' '+number(mg/10));chip.prepend(fruit(id));chip.title=nutrition.fruits[id].name;
        panel.append(chip);
      });
    } else if(!pet) panel.hidden=true;
  };
  window.lostHome=()=>{
    $('lost-home-note').textContent = stats.treasures.length + ' treasures · ' + stats.restored.length + '/3 landmarks · ' +
      standings().reduce((sum,row)=>sum+row.points,0)+' team points';
  };
  window.lostReview=(won,stars)=>{
    const id=level.number, kind=activeRun.variant;
    const isTrail=stops.includes(kind);
    $('lost-review').hidden=!isTrail;
    let earnedText=practice?'Practice · no rewards':won?'Trail clear':'Try another path';
    if(won && !practice && !activeRun.duel) {
      const prefix=timeKey();
      stats.weekly=stats.weekly.filter(k=>k.startsWith(prefix));
      const key=prefix+(kind??(dailyDay!==null?'daily':weeklyWeek!==null?'weekly':'campaign'))+':'+(dailyDay??id);
      if(!stats.weekly.includes(key)) { stats.weekly.push(key); earnedText+=' · +1 team point'; }
      if(kind==='goldgate' && seals(id)===2 && !stats.treasures.includes(id)){
        stats.treasures.push(id);
        earnedText+=' · treasure found! Visit Village.';
      } else if(isTrail) earnedText+=' · '+seals(id)+'/2 seals';
      save();
    }
    $('lost-earned').textContent=earnedText;
    parade(won,stars);
  };

  const bar = document.querySelector('.toolbelt');
  const barAnchor = document.createComment('default booster position');
  bar.before(barAnchor);
  const originalButtons = [...bar.children];
  const hint = $('hint');
  function controls() {
    if (prefs.dock === 'above') document.querySelector('.board-frame').before(bar);
    else if (prefs.dock === 'side') document.querySelector('.sidebar').prepend(bar);
    else barAnchor.after(bar);
    const first = originalButtons.find(item=>item.id===prefs.boosterOrder);
    if (first) bar.append(first, ...originalButtons.filter(item=>item!==first));
    hint.style.order = prefs.hintSlot==='auto' ? '' : prefs.hintSlot==='start' ? '-10' : '20';
    $('lost-finishMotion').disabled = !prefs.slowFinish;
  }

  // Keep both divergent snapshots without writing to the linked file. Restoring
  // either one uses the existing validated preview, merge and rollback flow.
  const archiveKey = profileStorage('fruit-rush-recovery-v1');
  let reviewing = false;
  function history() {
    const value=load(archiveKey);
    return Array.isArray(value) ? value.filter(pair=>typeof pair?.device==='string' && typeof pair?.incoming==='string').slice(0,3) : [];
  }
  function renderHistory() {
    const host=$('lost-history');
    host.replaceChildren();
    for(const pair of history()){
      const row=node('div','');
      row.append(node('small',new Date(pair.when).toLocaleString()));
      for(const [key,name] of [['device','Device'],['incoming','Other save'],['merged','Recovered merge']]){
        const button=node('button',name);
        button.onclick=()=>{
          const a=expedition.parseBackup(pair.device),b=expedition.parseBackup(pair.incoming);
          if(!a||!b){ $('lost-conflict-note').textContent='This restore point could not be read.'; return; }
          reviewing=true;
          try{
            acceptBackup(key==='merged'?JSON.stringify(expedition.mergeSave(a,b)):pair[key]);
            $('lost-conflict-note').textContent='Reviewing '+name+'. Choose Merge or Replace above to apply it.';
            $('backup-comparison').scrollIntoView({block:'nearest'});
          }catch{ $('lost-conflict-note').textContent='Unable to compare these versions.'; }
          finally{reviewing=false;}
        };
        row.append(button);
      }
      host.append(row);
    }
  }
  window.lostRecover=(current,incoming)=>{
    if(!prefs.conflict || reviewing) return;
    const withoutDate=({savedAt, ...rest})=>JSON.stringify(rest);
    if(withoutDate(current)===withoutDate(incoming))return;
    const device=JSON.stringify(current), other=JSON.stringify(incoming);
    const pairs=[{device,incoming:other,when:Date.now()}, ...history().filter(pair=>pair.incoming!==other)].slice(0,3);
    while(pairs.length){
      try{
        localStorage.setItem(archiveKey, JSON.stringify(pairs));
        $('lost-conflict-note').textContent='Both versions preserved. Select a version or recover the combined achievements.';
        renderHistory();return;
      }catch{pairs.pop();}
    }
    $('lost-conflict-note').textContent='Insufficient space for both versions. Export your current save before replacing it.';
  };
  $('home-backup').addEventListener('click',()=>{ $('lost-conflict-note').textContent=''; renderHistory(); });

  let forecast=-1, sampled=-Infinity, reducing=false;
  function sampleHeat(){
    if(!document.hidden && performance.now()-sampled>=11000 && prefs.performance!=='off') {
      sampled=performance.now();
      forecast=window.OrchardDevice?.thermalForecast?.() ?? -1;
    }
    const threshold=prefs.performance==='early'?65:82;
    const active=prefs.performance!=='off' && forecast>=0 && forecast>=(reducing?threshold-12:threshold);
    if(active!==reducing){reducing=active;refreshSettings();}
    $('lost-heat').textContent=prefs.performance==='off'?'Heat forecast off.':
      forecast<0?'Forecast unavailable. Current heat protection remains available.':
      '15-second forecast · '+(reducing?'Reducing graphics load':'Within graphics budget');
  }
  window.sunForecast=()=>forecast;
  window.lostGraphics=quality=>reducing?'economy':quality;
  setInterval(sampleHeat,12000);
  document.addEventListener('visibilitychange',sampleHeat);
  $('home-harvest').addEventListener('click',sampleHeat);

  $('lost-affinity').replaceChildren(...nutrition.fruits.map((item,id)=>new Option(item.name,id)));
  for(const field of ['affinity','petStyle','hintSlot','dock','boosterOrder','slowFinish','finishMotion',
    'syncPulses','juice','performance','parade','conflict']){
    const input=$(field==='parade'?'lost-parade-toggle':'lost-'+field);
    const flag=input.type==='checkbox';
    if(flag) input.checked=Boolean(prefs[field]);
    else {
      input.value=prefs[field];
      if(input.selectedIndex<0){input.selectedIndex=0;prefs[field]=input.value;}
    }
    input.onchange=()=>{
      prefs[field]=flag?input.checked:input.value;
      save();
      if(['affinity','petStyle'].includes(field)){pets();map();}
      if(field==='performance')sampleHeat();
      if(['dock','boosterOrder','hintSlot','slowFinish'].includes(field))controls();
    };
  }
  // Keep the selected cell and the active tool across Android viewport changes.
  let resizeToken=0;
  window.addEventListener('resize',()=>{
    cancelAnimationFrame(resizeToken);
    resizeToken=requestAnimationFrame(()=>{
      if(dialog.open)scene();
      if(busy||finished)return;
      if(selected>=0 && !document.querySelector('dialog[open]')){
        const rect=cells[selected].getBoundingClientRect();
        if(rect.top<0||rect.bottom>innerHeight)cells[selected].scrollIntoView({block:'nearest'});
      }
      window.valleyTools?.();
      window.designsBoard?.();
    });
  });
  const winLine=$('lost-parade');
  function clearParade(){winLine.replaceChildren();winLine.hidden=true;}
  function parade(won,stars){
    clearParade();
    if(!won || !prefs.parade || motionOff() || supplies.options.winFx==='off' ||
        supplies.options.ceremony!=='full' || document.body.dataset.graphics==='economy') return;
    winLine.hidden=false;
    const best=state.counts.map((count,i)=>[count,i]).filter(([count])=>count>0).sort((a,b)=>b[0]-a[0]).slice(0,3);
    best.forEach(([,i],index)=>{
      const character=node('span','');
      character.className='lost-fruit-friend';
      character.append(fruit(i),node('i',''),node('b',''));
      character.style.setProperty('--wait',index*110*pace()+'ms');
      character.style.setProperty('--hop',1050*pace()+'ms');
      if(index<stars)character.append(node('strong','★'));
      winLine.append(character);
    });
    const last=winLine.lastElementChild;
    if(last)last.addEventListener('animationend',event=>{
      if(event.target===last && last.isConnected)clearParade();
    });
    else clearParade();
  }
  $('review-skip-finale').addEventListener('click',clearParade);
  $('result').addEventListener('close',clearParade);

  window.lostSpeed = (result,frame,index) => {
    if(motionOff() || !prefs.slowFinish || document.body.dataset.graphics==='economy' ||
        !engine.complete(state) || !(result.fusion || result.combo>=3 || result.frames.some(row=>row.blasts.length)))return 1;
    const last=result.frames.findLastIndex?result.frames.findLastIndex(row=>row.hits.length):result.frames.length-2;
    return index>=last ? (prefs.finishMotion==='deep'?2:4/3) : 1;
  };
  window.lostPulse = () => prefs.syncPulses;

  // Render independent ballistic drops on a board-relative transparent layer.
  const paint=document.createElement('canvas');
  paint.className='lost-liquid';
  paint.setAttribute('aria-hidden','true');
  $('effects').append(paint);
  const ink=paint.getContext('2d');
  const drops=[];
  let liquidFrame=0;
  const dyes=['#ff415c','#ffaf23','#bbde4c','#b05bea','#6899ff','#ff9278','#ff586e','#aadc42','#ffcc35','#bb60d1','#e0ca45','#ffdf41','#fe854a','#c2db6e','#ff9212'];
  function drawLiquid(now) {
    liquidFrame=0;
    const width=paint.width, height=paint.height;
    ink.clearRect(0,0,width,height);
    if(!particlesOn() || prefs.juice==='off' || document.body.classList.contains('valley-lowflash') ||
        document.hidden || document.querySelector('dialog[open]')) { drops.length=0;return; }
    for(let i=drops.length-1;i>=0;i--){
      const d=drops[i], t=Math.max(0,(now-d.born)/d.length);
      if(t>=1){drops.splice(i,1);continue;}
      const x=(d.x+d.dx*t)*width,y=(d.y-d.dy*t+.31*t*t)*height;
      const radius=d.r*width*(1-.72*t);
      ink.globalAlpha=Math.min(1,(1-t)*3.1);
      ink.lineCap='round'; ink.strokeStyle=d.color;ink.lineWidth=radius*1.3;
      ink.beginPath();ink.moveTo(x,y);
      ink.quadraticCurveTo(x-d.dx*width*.04,y+(d.dy-.62*t)*height*.04,x-d.dx*width*.11,y+(d.dy-.62*t+.035)*height*.11);
      ink.stroke();
      ink.fillStyle=d.color;ink.beginPath();ink.arc(x,y,radius,0,Math.PI*2);ink.fill();
      ink.fillStyle='#fff7dca6';ink.beginPath();ink.arc(x-radius*.24,y-radius*.37,radius*.36,0,Math.PI*2);ink.fill();
    }
    if(drops.length)liquidFrame=requestAnimationFrame(drawLiquid);
  }
  window.lostLiquid=(frame,scale)=>{
    if(!ink || !particlesOn() || prefs.juice==='off' || document.body.classList.contains('valley-lowflash'))return;
    if(!paint.isConnected)$('effects').append(paint);
    const bounds=paint.getBoundingClientRect();
    if(!bounds.width||!bounds.height)return;
    const width=Math.min(1100,Math.round(bounds.width*Math.min(2,devicePixelRatio)));
    if(paint.width!==width){paint.width=width;paint.height=Math.round(width*bounds.height/bounds.width);}
    const count=prefs.juice==='light'?2:5;
    for(const pos of frame.removed.slice(0,12)){
      const rect=cells[pos].getBoundingClientRect();
      for(let j=0;j<count && drops.length<85;j++){
        const angle=Math.PI*(.08+.84*(j+.35)/count),speed=.085+((pos+j*7)%11)*.011;
        drops.push({x:(rect.x+rect.width*.5-bounds.x)/bounds.width,y:(rect.y+rect.height*.48-bounds.y)/bounds.height,
          dx:Math.cos(angle)*speed,dy:.09+Math.sin(angle)*speed,r:.004+((pos+j*3)%5)*.0014,
          length:(340+pos%7*15)*pace()*scale,born:performance.now(),color:dyes[engine.color(frame.board[pos])]});
      }
    }
    if(!liquidFrame)liquidFrame=requestAnimationFrame(drawLiquid);
  };

  controls();sampleHeat();window.lostRound();window.lostHome();
})();
