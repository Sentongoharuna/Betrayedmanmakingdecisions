'use strict';
(()=>{
  const c=CloudCup,tag=window.pearlTag,week=()=>expedition.weekOf(FruitJournal.dayNumber());
  const store=profileStorage('fruit-rush-cup-24');
  let saved={};
  try{saved=JSON.parse(localStorage.getItem(store))||{};}catch{}
  const rows=new Map(),inbox=[],claims=Pearl.cupClaims;
  let live=false,relay=null,entry=null,timer;
  const team=$('s-teams');
  team.innerHTML=`<h3>Four friends · One harvest</h3>
    <p id="c-name"></p><label>Team code<input id="c-team" maxlength="10" autocomplete="off"></label>
    <p>Use the same 4–10 letters or digits on four phones. Choose a different job on each. Finish your board this week. Your first completed job locks your team and role until the new week.</p>
    <label>Your job<select id="c-role"></select></label>
    <p id="c-role-note"></p><div id="c-seats"></div><button class="m-wide" id="c-play">Play team adventure</button>
    <p>Online play publishes your random code, team code, week, role and swaps to the public EMQX relay. Verified entries may remain in future game builds. Avoid real names.</p>
    <button class="m-wide" id="c-connect">Join online and share</button><p id="c-status" role="status">Offline · Play first and sync later</p>
    <h3>Team treasure</h3><div id="c-chests"></div>
    <label>Standings<select id="c-filter"><option value="team">Weekly teams</option><option value="all">All-time players</option></select></label>
    <ol id="c-board"></ol><button id="c-more" hidden>Show more</button>`;
  const field=$('c-team'),role=$('c-role'),message=s=>$('c-status').textContent=s;
  field.value=c.teamOk(saved.team)?saved.team:tag.slice(-6);
  role.replaceChildren(...c.slots.map((n,i)=>new Option(n,i)));
  if(c.slots[saved.role])role.value=saved.role;
  let limit=20;
  const own=()=>rows.get(week()+'/'+tag);
  function save(){
    try{localStorage.setItem(store,JSON.stringify({team:field.value,role:+role.value,rows:[...rows.values()]}));}
    catch{message('Storage full · progress is held for this session');}
  }
  function render(){
    const id=week(),mine=own(),lists=c.tables(rows.values(),id);
    if(mine){field.value=mine.team;role.value=mine.role;}
    field.disabled=role.disabled=!!mine||!!entry&&entry.run===activeRun&&!finished;
    const name=field.value,ours=lists.teams.find(a=>a.team===name);
    $('c-name').textContent='Week '+id+' · Your code '+tag;
    const k=c.kinds[+role.value];
    $('c-role-note').textContent=engine.routeModes[k].title+' · '+engine.routeModes[k].help;
    $('c-seats').replaceChildren(...c.slots.map((title,i)=>{
      const seat=ours?.seats[i],item=document.createElement('span');
      item.textContent=title+' · '+(seat?seat.tag+' ✓ '+number(seat.score):'Open');return item;
    }));
    $('c-play').disabled=!c.teamOk(name);
    $('c-play').textContent=mine?'Improve your '+c.slots[mine.role]+' score':'Play team adventure';
    $('c-chests').replaceChildren(...['+1 Water','+1 Harvest','+1 Giant'].map((text,i)=>{
      const b=document.createElement('button'),key='cup:'+id+':'+i;
      const got=claims.includes(key),ready=mine&&ours?.size>=i+2;
      b.disabled=got||!ready;b.textContent=(i+2)+' jobs · '+(got?'Claimed':text);
      b.onclick=()=>{
        if(!ready||!mine||got||week()!==id||claims.includes(key))return;
        claims.push(key);if(!Pearl.save()){claims.pop();return;}
        supplies[['water','harvest','giants'][i]]++;persistSupplies();render();OrchardAudio.play('win');message('Collected '+text);
      };return b;
    }));
    const list=$('c-filter').value==='all'?lists.all:lists.teams;
    $('c-board').replaceChildren(...list.slice(0,limit).map(r=>{
      const li=document.createElement('li');li.textContent=(r.tag??r.team)+' · '+number(r.score)+(r.size?' · '+r.size+'/4':' · Week '+r.week);return li;
    }));
    if(!list.length)$('c-board').textContent='No verified scores yet.';
    $('c-more').hidden=list.length<=limit;
  }
  function receive(r){
    if(inbox.length<2000)inbox.push(r);
    if(!timer)timer=setTimeout(drain,20);
  }
  function drain(){
    timer=null;let changed=false;
    for(let i=0;i<8&&inbox.length;i++){
      const r=inbox.shift();
      if(r?.tag===tag&&!rows.has(c.key(r)))continue;
      const value=c.verify(r,week());if(value&&c.add(rows,value))changed=true;
    }
    if(changed){save();if($('summit').open)render();}
    if(inbox.length)timer=setTimeout(drain,40);
  }
  for(const r of Array.isArray(saved.rows)?saved.rows:[])c.add(rows,c.verify(r,week()));
  for(const r of window.cupArchive||[])receive(r);
  $('c-connect').onclick=()=>{
    if(relay){relay.stop();return;}
    message('Connecting…');$('c-connect').textContent='Disconnect';
    relay=c.connect({receive,change(ok,s){
      live=ok;message(s);
      if(ok){for(const r of rows.values())if(r.tag===tag)relay.send(r);}
      else{relay=null;$('c-connect').textContent='Join online and share';}
    }});
  };
  field.oninput=()=>{field.value=field.value.replace(/[^a-z0-9]/gi,'').toUpperCase();save();render();};
  role.onchange=()=>{save();render();};
  $('c-filter').onchange=()=>{limit=20;render();};$('c-more').onclick=()=>{limit+=20;render();};
  $('c-play').onclick=()=>{
    if(!c.teamOk(field.value))return;
    const job={tag,team:field.value,role:+role.value,week:week()};
    $('summit').close();
    start(c.level(job.week,job.role),true,null,false,null,null,null,null,{variant:c.kinds[job.role],modifier:'clean'});
    entry={...job,run:activeRun};$('s-meter').title='Team Cup · boosters off';
    setMessage('Team '+job.team+' · '+c.slots[job.role]+' · Win to contribute');
  };
  window.cupReview=(won,post)=>{
    if(!entry||entry.run!==activeRun)return;
    const {team,role,week:w}=entry;entry=null;
    const row=won&&w===week()?c.verify({team,role,week:w,tag,moves:activeRun.actions.map(m=>m[1]*64+m[2])},week()):null;
    if(row){c.add(rows,row);save();if(live)relay.send(own());}
    const b=document.createElement('button');b.textContent=row?'Team Cup · '+number(row.score)+' pts':'Return to Team Cup';
    b.onclick=()=>summitOpen(2);post.append(b);
  };
  window.cupPanel=render;
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&$('summit').open)render();});
})();
