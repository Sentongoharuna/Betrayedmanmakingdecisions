'use strict';
(()=>{
  const api=World25,world=$('su-world'),week=()=>expedition.weekOf(FruitJournal.dayNumber());
  const key=profileStorage('fruit-world-v25');
  const identity=profileStorage('world');
  const pool=new Map(),inbox=[];
  let storage={},relay=null,own='',connected=false,processing=false,identityPromise,limit=20;
  try{storage=JSON.parse(localStorage.getItem(key))||{};}catch{}
  world.innerHTML=`
    <div class="su-box"><small id="wo-week"></small><h3>World Cup</h3>
    <p id="wo-result"></p><button class="su-row" id="wo-play">Play the weekly board</button></div>
    <label>Division<select id="wo-division"><option value="rookie">Rookie</option><option value="advanced">Advanced</option></select></label>
    <label>Country<select id="wo-nation"></select></label>
    <label>Team code<input id="wo-team" maxlength="10" placeholder="Optional" autocomplete="off"></label>
    <p>Use 4–10 letters or digits. Each country and team counts its best four players. Choose your own country. No location permission is needed.</p>
    <details><summary>How verification works</summary><p>Your phone signs the moves with a private credential for this profile. The game replays every submitted swap and calculates the score. Clearing app data loses your signing identity. A player can have more than one profile.</p></details>
    <p>Connect to fetch public standings. Sharing is separate. A shared replay, division, week, public player code and optional team and country are public on EMQX and can remain in the GitHub archive and future releases permanently. Avoid personal details.</p>
    <div class="su-pair"><button id="wo-connect">Connect</button><button id="wo-share" disabled>Share result</button></div>
    <p id="wo-status" role="status">Offline · showing saved standings</p>
    <label>Standings<select id="wo-table"><option value="week">This week</option><option value="country">Countries</option><option value="team">Teams</option><option value="all">All-time best</option></select></label>
    <button id="wo-parade" class="su-row">Country parade ›</button><ol id="wo-board"></ol><button id="wo-more" hidden>Show more</button>`;
  const note=x=>$('wo-status').textContent=x;
  const nation=$('wo-nation'),team=$('wo-team'),divider=$('wo-division'),mode=$('wo-table');
  let labels;
  try{labels=new Intl.DisplayNames(['en'],{type:'region'});}catch{}
  const country=c=>labels?.of(c)||c;
  nation.replaceChildren(new Option('No country',''),...api.countries.map(c=>new Option(country(c),c)).sort((a,b)=>a.text.localeCompare(b.text)));
  nation.value=api.countries.includes(storage.country)?storage.country:'';
  team.value=/^[A-Z0-9]{4,10}$/.test(storage.team||'')?storage.team:'';
  if(storage.division==='advanced')divider.value='advanced';
  const best=()=>supplies.expedition[divider.value==='advanced'?'advanced':'latest'];
  const persist=()=>{
    try{localStorage.setItem(key,JSON.stringify({country:nation.value,team:team.value,division:divider.value,rows:[...pool.values()]}));}
    catch{note('Storage full · current session only');}
  };
  function account(){
    if(identityPromise)return identityPromise;
    identityPromise=(async()=>{
      const generated=await api.generate();
      const result=await new Promise((resolve,reject)=>{
        const op=indexedDB.open('fruit-rank-v25',1);
        op.onupgradeneeded=()=>op.result.createObjectStore('profiles');op.onerror=reject;
        op.onsuccess=()=>{
          const db=op.result,tx=db.transaction('profiles','readwrite'),store=tx.objectStore('profiles'),q=store.get(identity);
          q.onsuccess=()=>{if(!q.result)store.put(generated,identity);};
          tx.oncomplete=()=>{db.close();resolve(q.result||generated);};
          tx.onabort=tx.onerror=()=>{db.close();reject(Error('profile unavailable'));};
        };
      });
      own=await api.tag(api.hex(await crypto.subtle.exportKey('raw',result.publicKey)));
      return result;
    })();
    return identityPromise;
  }
  function render(){
    const entry=best(),ready=entry?.week===week();
    $('wo-week').textContent='WEEK '+week()+(own?' · '+own.slice(0,10):'');
    $('wo-result').textContent=ready?number(entry.score)+' points · '+entry.moves+' moves left':'Finish the weekly board to submit a score.';
    const prior=own&&pool.get(week()+'/'+divider.value+'/'+own);
    if(prior){team.value=prior.team;nation.value=prior.country;}
    team.disabled=nation.disabled=!!prior;
    $('wo-share').disabled=!connected||!ready||!own||!!team.value&&!/^[A-Z0-9]{4,10}$/.test(team.value);
    const rows=api.table(pool.values(),week(),divider.value,mode.value);
    $('wo-board').replaceChildren(...rows.slice(0,limit).map(r=>{
      const li=document.createElement('li'),label=r.name?(mode.value==='country'?country(r.name):r.name)+' · '+r.count+'/4':(r.tag===own?'You':r.tag.slice(0,10))+(r.country?' · '+country(r.country):'');
      li.textContent=label+' · '+number(r.score)+' pts';return li;
    }));
    if(!rows.length)$('wo-board').textContent='No verified entries in this view.';
    $('wo-more').hidden=limit>=rows.length;championships();
  }
  async function drain(){
    if(processing)return;processing=true;
    try{
      let dirty=false;
      while(inbox.length){
        const batch=inbox.splice(0,6);
        for(const r of batch){
          if(pool.get(api.id(r))?.signature===r.signature)continue;
          const v=await api.check(r,week());
          if(v&&(pool.size<5000||pool.has(api.id(v))))dirty=api.add(pool,v)||dirty;
        }
        if(inbox.length)await new Promise(done=>setTimeout(done,18));
      }
      if(dirty)persist();if(!world.hidden)render();
    }finally{processing=false;}
  }
  function receive(r){if(r&&typeof r==='object'&&inbox.length<5000){inbox.push(r);void drain();}}
  for(const rows of [storage.rows,window.official25])if(Array.isArray(rows))for(const r of rows)receive(r);
  $('wo-connect').onclick=async()=>{
    if(relay){relay.stop();return;}
    $('wo-connect').disabled=true;note('Checking saved scores…');
    try{
      await account();
      relay=CloudCup.connect({signed:true,receive,change(ok,s){
        connected=ok;note(s);if(!ok)relay=null;
        $('wo-connect').textContent=ok?'Disconnect':'Connect';render();
      }});
      $('wo-connect').textContent='Disconnect';
      fetch(api.url,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'}).then(r=>r.ok?r.json():null)
        .then(data=>{if(Array.isArray(data))for(const row of data)receive(row);}).catch(()=>{});
    }catch{identityPromise=null;note('Could not open the local signing profile or relay. Offline play is available.');}
    finally{$('wo-connect').disabled=false;}
  };
  $('wo-share').onclick=async()=>{
    const entry=best();if(!connected||!entry||entry.week!==week())return;
    $('wo-share').disabled=true;
    try{
      const record=await api.sign(await account(),entry,nation.value,team.value);
      const checked=await api.check(record,week());
      if(!checked||!connected||!relay?.send(record))throw Error();
      api.add(pool,checked);persist();note('Signed result sent · saved here. Archiving happens on release builds.');
    }catch{note('Sharing failed. Reconnect and try again.');}finally{render();}
  };
  $('wo-more').onclick=()=>{limit+=20;render();};
  team.oninput=()=>{team.value=team.value.toUpperCase().replace(/[^A-Z0-9]/g,'');persist();render();};
  nation.onchange=divider.onchange=mode.onchange=()=>{limit=20;persist();render();};
  $('wo-parade').onclick=()=>window.harvest27.parade(country,nation.value,api.table(pool.values(),week(),divider.value,'week'));
  $('wo-play').onclick=()=>{$('sun25').close();startWeekly(week(),divider.value);};
  const prize=document.createElement('section');
  prize.id='sun-nation';world.insertBefore(prize,$('wo-board'));
  function championships(){
    if(!own){prize.textContent='Connect once to check your country awards for the last eight weeks.';return;}
    const entries=[...pool.values()],c=supplies.grove.crown;
    prize.replaceChildren();
    for(let back=0;back<=8;back++){
      const w=week()-back,match=Crown26.championship(api,entries,own,w,divider.value);
      if(!match)continue;
      const p=document.createElement('p');
      p.textContent=country(match.country)+' · Week '+w+' · #'+match.rank+' · '+Math.round(100*match.share)+'% of the top four score';
      prize.append(p);
      if(!back){p.textContent+=' · provisional '+match.gold+' gold';continue;}
      if(c.payouts.includes(match.key)){p.textContent+=' · collected';continue;}
      const button=document.createElement('button');button.textContent='Claim '+match.gold+' gold';
      button.onclick=()=>{
        if(!prize.contains(button)||c.payouts.includes(match.key)||w>=week())return;
        c.payouts.push(match.key);journal.coins+=match.gold;recordGold('Country championship '+w,match.gold);
        persistSupplies();renderStats();championships();window.sunChest?.($('sun25'),match.gold+' gold',0);
      };
      prize.append(button);
    }
    if(!prize.childElementCount)prize.textContent='Share a country result to compete. Weekly prizes use the verified scores on this device. Top four shares count, with 5 gold for participating.';
  }
  window.showWorld25=()=>{render();account().then(championships).catch(()=>{identityPromise=null;});};
})();
