'use strict';
(()=>{
  const native=window.OrchardDevice;
  const phrases=['Sweet match!','Excellent work!','What a combo!','Incredible harvest!','You did it!','Level complete!','Sweet cascade!','Brilliant harvest!','Orchard complete. Excellent!','Swap three matching fruits.','Last move victory!','Perfect harvest!','Guardian defeated!','A thousand levels conquered!'];
  Object.assign(praiseLuganda,{
    'Last move victory!':'Owangudde ku mulundi ogusembayo!','Perfect harvest!':'Amakungula agatuukiridde!',
    'Guardian defeated!':'Owangudde omukuumi!','A thousand levels conquered!':'Owangudde emitendera lukumi!',
    'Sweet match!':'Okwataganya okulungi!','Excellent work!':'Okoze bulungi nnyo!','What a combo!':'Bibadde birungi nnyo!',
    'Incredible harvest!':'Amakungula amalungi!','You did it!':'Okikoze!','Level complete!':'Omutendera guwedde!'
  });
  const slot=profileStorage('fruit-voice-24');
  let prefs={};
  try{prefs=JSON.parse(localStorage.getItem(slot))||{};}catch{}
  const save=()=>{try{localStorage.setItem(slot,JSON.stringify(prefs));}catch{notice('Cannot save preferences. Storage full.');}};
  const dialog=document.createElement('dialog');dialog.id='voices';
  dialog.innerHTML=`
    <div class="dialog-head"><h2>Praise voices</h2><button id="v-close" aria-label="Close voices">×</button></div>
    <button id="v-master" class="m-wide"></button>
    <label>Voice for all phrases<select id="v-speaker"></select></label>
    <div class="s-duo"><button id="v-all">Use for all</button><button id="v-none">Mute all</button></div>
    <p id="v-note">Choose an installed speaker or use your own saved clips. Pitch and speed tune the device voices.</p>
    <label>Pitch <input type="range" min="65" max="145" id="v-pitch"><output></output></label>
    <label>Speed <input type="range" min="70" max="140" id="v-rate"><output></output></label>
    <label>Volume <input type="range" min="0" max="100" id="v-volume"><output></output></label>
    <h3>My voice</h3>
    <label>Phrase <select id="v-line"></select></label>
    <div id="v-script"></div>
    <label>My take<select id="v-take"><option value="0">1 · Everyday</option><option value="1">2 · Excited</option><option value="2">3 · Big win</option></select></label>
    <label>Take selection<select id="v-order"><option value="cycle">Rotate saved takes</option><option value="fixed">Selected take</option><option value="random">Shuffle</option></select></label>
    <label>Noise reduction<select id="v-clean"><option value="gentle">Gentle</option><option value="strong">Strong</option><option value="off">Off</option></select></label>
    <label>Level balance<select id="v-balance"><option value="steady">Automatic</option><option value="soft">Soft</option><option value="raw">Original</option></select></label>
    <small id="v-takes"></small>
    <label>For this phrase<select id="v-choice"></select></label>
    <div class="s-duo"><button id="v-rec">Record</button><button id="v-import">Import audio</button>
    <button id="v-listen">Play my clip</button><button id="v-preview">Test phrase</button></div>
    <input type="file" accept="audio/*" hidden id="v-upload">
    <p id="v-status" role="status"></p>
    <p>Say the displayed line once. Record up to six seconds per phrase. Only an encrypted voice backup includes these clips. They stay out of shared scores, game saves and videos.</p>
    <div class="s-duo"><button id="v-delete">Delete clip</button><button id="v-next">Next phrase ›</button></div>`;
  document.body.append(dialog);
  $('summit-open').insertAdjacentHTML('afterend','<button class="m-wide" id="v-open">♫  Praise voices · Record my voice</button>');
  const notice=s=>$('v-status').textContent=s;
  const choose=$('v-choice'),speaker=$('v-speaker'),select=$('v-line');
  const line=()=>phrases[+select.value],lang=()=>supplies.options.language;
  const baseKey=i=>slot+'-'+lang()+'-'+i;
  const take=i=>prefs['take'+lang()+i]||0;
  const key=()=>VoiceMix.key(baseKey(select.value),take(select.value));
  const rotation=new Map();
  $('v-status').insertAdjacentHTML('afterend',`
    <section id="v-care"><strong>Keep my voice</strong><p id="v-date"></p>
      <div class="s-duo"><button id="v-protect">Protect take</button><button id="v-pin">Use for final film</button>
      <button id="v-compare">Play previous</button><button id="v-undo">Undo retake</button></div>
      <button id="v-unpin" hidden>Clear final voice</button>
      <label>Snap cuts and fade edges<input type="checkbox" id="v-smooth"></label>
      <label>Lower music during my voice<input type="checkbox" id="v-duck"></label></section>
    <div id="va-meter"><meter min="0" max="1" high=".85" optimum=".5" value="0"></meter><small>Record a line to check the level</small></div>
    <details id="va-edit"><summary>Waveform and trim</summary>
      <canvas width="740" height="152" id="va-wave"></canvas>
      <label>Start <input type="range" id="va-from" min="0" max="999" value="0"><output></output></label>
      <label>End <input type="range" id="va-to" min="1" max="1000" value="1000"><output></output></label>
      <div class="s-duo"><button id="va-auto">Trim silence</button><button id="va-reset">Use full clip</button>
      <button id="va-hear">Play selection</button><button id="va-save">Save edit</button></div>
      <label>New takes<select id="va-policy"><option value="off">Keep full clip</option><option value="auto">Trim silence</option></select></label>
      <small>Only the playback range changes. The original recording stays intact.</small>
    </details>
    <details id="va-vault"><summary>Encrypted voice backup</summary>
      <p>Export this profile’s original recordings and trim ranges. Keep the file outside the app and remember your passphrase. There is no password recovery.</p>
      <p>For two copies, export twice to different locations. Choose A or B and use Check file only for each file. Checking the same file twice counts once.</p>
      <label>Copy to check<select id="va-place"><option>A</option><option>B</option></select></label>
      <p id="va-history"></p>
      <label>Export<select id="va-scope"><option value="all">Both languages</option><option value="language">This language</option><option value="phrase">This phrase</option></select></label>
      <input type="password" autocomplete="new-password" id="va-pass" maxlength="160" aria-label="Voice backup passphrase" placeholder="Passphrase · 10 or more characters">
      <label>Restore<select id="va-conflict"><option value="keep">Fill empty takes</option><option value="check">Check file only</option><option value="replace">Replace matching takes</option></select></label>
      <div class="s-duo"><button id="va-export">Export voices</button><button id="va-import">Restore voices</button></div>
      <small>Check file only tests every recording without changing your saved takes.</small>
      <input hidden type="file" accept="application/octet-stream" id="va-file">
      <p role="status" id="va-msg">Private · audio stays out of game saves and leaderboards.</p>
    </details>`);
  const meter=$('va-meter'),va=Vault26,wave=$('va-wave'),from=$('va-from'),to=$('va-to');
  const meterText=msg=>meter.lastElementChild.textContent=msg;
  const report=pcm=>{
    const v=va.signal(pcm);
    meter.firstElementChild.value=Math.max(0,Math.min(1,(v.db+55)/55));
    meterText(v.label+' · '+Math.round(v.db)+' dBFS');meter.classList.toggle('hot',!!v.clipped);
  };
  function monitor(stream){
    const ac=new AudioContext(),a=ac.createAnalyser(),input=ac.createMediaStreamSource(stream);
    input.connect(a);a.fftSize=2048;const buffer=new Float32Array(a.fftSize);let clipped=false;
    const timer=setInterval(()=>{a.getFloatTimeDomainData(buffer);report(buffer);clipped||=meter.classList.contains('hot');
      if(clipped)meterText('Clipping detected · step back');},65);
    ac.resume().catch(()=>{});
    return ()=>{clearInterval(timer);input.disconnect();ac.close();};
  }
  let selectedKey='',buffer=null,range=[0,1],editing=0,locked=false;
  const controls=['va-from','va-to','va-hear','va-save','va-auto','va-reset'];
  const cutFor=async k=>{const cut=await recording(k+'-cut').catch(()=>null);return va.valid(cut)?cut:[0,1];};
  function drawRange(){
    const p=wave.getContext('2d'),w=wave.width,h=wave.height;
    p.fillStyle='#0d2323';p.fillRect(0,0,w,h);
    if(!buffer)return;
    const data=buffer.getChannelData(0);
    for(let x=0;x<w;x+=4){
      let max=0;
      for(let i=Math.floor(x*data.length/w);i<Math.floor((x+4)*data.length/w);i++)max=Math.max(max,Math.abs(data[i]));
      const z=Math.min(70,2+Math.sqrt(max)*77);
      p.fillStyle=x/w<range[0]||x/w>range[1]?'#5a6e68':max>.985?'#ff6267':'#b9ed86';
      p.fillRect(x,h/2-z,2.8,2*z);
    }
    for(const x of range){p.fillStyle='#ffcc6b';p.fillRect(Math.max(0,x*(w-5)),0,5,h);}
    from.value=range[0]*1000;to.value=range[1]*1000;
    for(const el of [from,to])el.nextElementSibling.value=(buffer.duration*el.value/1000).toFixed(2)+'s';
  }
  async function inspect(k,blob){
    const stamp=++editing;buffer=null;selectedKey='';drawRange();
    controls.forEach(id=>$(id).disabled=true);
    if(!blob){meter.firstElementChild.value=0;meterText('Record a line to check the level');return;}
    try{
      const ctx=new OfflineAudioContext(1,1,24000),b=await ctx.decodeAudioData(await blob.arrayBuffer());
      const cut=await cutFor(k);
      if(stamp!==editing||k!==key()||rec)return;
      selectedKey=k;range=cut;buffer=b;
      report(b.getChannelData(0));drawRange();controls.forEach(id=>$(id).disabled=false);
    }catch{meterText('Select a playable clip.');}
  }
  $('va-policy').value=prefs.trim==='auto'?'auto':'off';
  $('va-policy').onchange=e=>{prefs.trim=e.target.value;save();};
  from.oninput=to.oninput=e=>{
    if(!buffer)return;
    const min=Math.ceil(100/buffer.duration);
    if(e.target===from)from.value=Math.min(+from.value,+to.value-min);
    else to.value=Math.max(+to.value,+from.value+min);
    range=[from.value/1000,to.value/1000];drawRange();
  };
  $('va-auto').onclick=()=>{if(buffer){range=va.ends(buffer.getChannelData(0),buffer.sampleRate);drawRange();}};
  $('va-reset').onclick=()=>{range=[0,1];drawRange();};
  $('va-hear').onclick=()=>{if(selectedKey===key())say(line(),true,true,range.slice());};
  $('va-save').onclick=async()=>{
    if(!buffer||selectedKey!==key()||!va.valid(range))return;
    try{await recording(key()+'-cut','put',range.slice());notice('Playback selection saved.');}catch{notice('Could not save the edit.');}
  };
  const info=t=>$('va-msg').textContent=t;
  window.voiceFile26=info;
  function lockVault(v){
    locked=v;
    for(const id of ['v-protect','v-undo','v-compare','v-pin','va-export','va-import','va-pass','va-conflict','va-scope','v-rec','v-import','v-delete','va-save'])$(id).disabled=v;
    if(!v)show();
  }
  // Keep protection, metadata and the one-step undo in the same transaction as the clip.
  const protectedKey=k=>k+'-protected',undoKey=k=>k+'-undo',dateKey=k=>k+'-date';
  function editTake(k,op,row,replace=true,store){
    const q=store.get(k),guard=store.get(protectedKey(k)),cut=store.get(k+'-cut'),date=store.get(dateKey(k)),old=store.get(undoKey(k));
    old.onsuccess=()=>{
      const current=q.result;
      if(op==='lock'){if(current)store.put(true,protectedKey(k));return;}
      if(op==='unlock'){store.delete(protectedKey(k));return;}
      if(guard.result || current&&!replace)return;
      if(op==='delete'){
        for(const id of [k,k+'-cut',undoKey(k),dateKey(k)])store.delete(id);
        return;
      }
      if(op==='undo'){
        if(!old.result)return;
        row=old.result;store.delete(undoKey(k));
      }else if(current)store.put({clip:current,cut:cut.result||[0,1],date:date.result||0},undoKey(k));
      store.put(row.clip,k);store.put(row.cut,k+'-cut');store.put(row.date??Date.now(),dateKey(k));row.applied=true;
    };
  }
  async function edit(op,k){
    if(locked||rec)return;
    stop();await recording(k);
    await new Promise((yes,no)=>{
      const t=db.transaction('clips','readwrite');t.oncomplete=yes;t.onabort=t.onerror=no;
      editTake(k,op,null,true,t.objectStore('clips'));
    });
    await show();
  }
  let unlockKey='',unlockTime=0;
  $('v-protect').onclick=async()=>{
    const k=key(),held=await recording(protectedKey(k));if(k!==key())return;
    if(held&&(unlockKey!==k||Date.now()>unlockTime)){
      unlockKey=k;unlockTime=Date.now()+5000;notice('Tap Unlock again within five seconds to allow changes.');return;
    }
    unlockKey='';await edit(held?'unlock':'lock',k);
  };
  $('v-undo').onclick=()=>edit('undo',key());
  $('v-compare').onclick=async()=>{
    const k=key(),saved=await recording(undoKey(k));
    if(saved&&k===key())say(line(),true,true,saved.cut,saved.clip);
  };
  $('v-pin').onclick=()=>{prefs.ending=key().slice(slot.length+1);save();show();};
  $('v-unpin').onclick=()=>{delete prefs.ending;save();show();};
  window.voiceEnding27=async()=>{
    if(!supplies.sound||!supplies.settings.praise||!prefs.ending||document.hidden)return;
    const [l,ix]=prefs.ending.split('-');if(prefs['mode'+ix]==='off')return;
    const k=slot+'-'+prefs.ending,token=request,blob=await recording(k);
    if(!blob)return;
    const cut=await cutFor(k);
    if(token===request&&supplies.sound&&supplies.settings.praise&&!document.hidden)await say(phrases[+ix],false,true,cut,blob);
  };
  for(const id of ['smooth','duck']){
    $('v-'+id).checked=prefs[id]!==false;
    $('v-'+id).onchange=e=>{prefs[id]=e.target.checked;save();if(id==='duck'&&!prefs.duck)OrchardAudio.duck(false);};
  }
  const stampDate=v=>v?new Date(v).toLocaleString():'Earlier take · date unavailable';
  async function digest(blob){
    const bytes=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
    return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  }
  const fingerprint=async(blob,cut)=>(await digest(blob))+'-'+cut.join('/');
  async function verifyHistory(rows,file){
    const name=$('va-place').value,code=await digest(file),when=Date.now(),clips={};
    for(const row of rows)clips[row.id]=await fingerprint(row.clip,row.cut);
    prefs.copies??={};prefs.copies[name]={when,clips,code};save();
    await history();
  }
  let historyId=0;
  async function history(){
    if(!$('va-vault').open)return;
    const token=++historyId,lines=[],copies=prefs.copies||{};
    for(const place of ['A','B']){
      const r=copies[place];
      lines.push('Copy '+place+' · '+(r?'Checked '+stampDate(r.when):'No file checked'));
    }
    for(const l of ['en','lg']){
      let count=0,missing=0,single=0;
      for(let i=0;i<phrases.length;i++)for(let n=0;n<3;n++){
        const id=VoiceMix.key(l+'-'+i,n),k=slot+'-'+id,blob=await recording(k);
        if(token!==historyId)return;if(!blob)continue;
        count++;
        const print=await fingerprint(blob,await cutFor(k));
        const found=new Set(Object.values(copies).filter(v=>v.clips[id]===print).map(v=>v.code));
        if(!found.size)missing++;else if(found.size===1)single++;
      }
      lines.push((l==='en'?'English':'Luganda')+' · '+count+' takes · '+missing+' new or changed · '+single+' need a second copy');
    }
    if(token===historyId)$('va-history').textContent=lines.join('\n');
  }
  $('va-vault').ontoggle=()=>history().catch(()=>{$('va-history').textContent='Unable to check local takes.';});
  function transaction(rows,replace){
    return new Promise((resolve,reject)=>{
      const t=db.transaction('clips','readwrite'),store=t.objectStore('clips');
      t.oncomplete=()=>resolve(rows.filter(row=>row.applied).length);t.onerror=t.onabort=()=>reject(Error('Voice storage failed.'));
      for(const row of rows)editTake(slot+'-'+row.id,'put',row,replace,store);
    });
  }
  async function writeFile(file){
    if(native?.voiceBegin){
      if(!native.voiceBegin(file.size))throw Error('Wait for the previous export to finish.');
      try{
        const buf=new Uint8Array(await file.arrayBuffer());
        for(let off=0;off<buf.length;off+=24576){
          if(!native.voiceBlock(btoa(String.fromCharCode(...buf.subarray(off,off+24576)))))throw Error('Transfer failed.');
        }
        if(!native.voiceFinish())throw Error('Cannot open destination.');
      }catch(e){native.voiceCancel();throw e;}
    }else{
      const link=document.createElement('a');link.href=URL.createObjectURL(file);link.download='Fruit-Rush-Voices.frv';
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    }
  }
  const password=()=>{const value=$('va-pass').value;if(value.length<10){info('Enter a passphrase of at least 10 characters.');return '';}return value;};
  $('va-export').onclick=async()=>{
    const pass=password(),scope=$('va-scope').value;if(!pass||rec||locked)return;
    const index=+select.value;lockVault(true);info('Encrypting recordings…');
    try{
      const rows=[];
      for(const l of scope==='all'?['en','lg']:[lang()])for(let i=0;i<phrases.length;i++)for(let j=0;j<3;j++){
        if(scope==='phrase'&&index!==i)continue;
        const id=VoiceMix.key(l+'-'+i,j),k=slot+'-'+id,clip=await recording(k);
        if(clip)rows.push({id,clip,cut:await cutFor(k),date:await recording(dateKey(k))||0});
      }
      const file=await va.pack(pass,rows);
      info('Encrypted '+rows.length+' takes. Choose a safe location.');await writeFile(file);
    }catch(e){info(e.message||'Export failed.');}
    finally{$('va-pass').value='';lockVault(false);}
  };
  const restoreMode=$('va-conflict');
  restoreMode.onchange=()=>{$('va-import').textContent=restoreMode.value==='check'?'Check backup':'Restore voices';};
  $('va-import').onclick=()=>{if(!locked&&!rec&&password())$('va-file').click();};
  $('va-file').onchange=async e=>{
    const file=e.target.files[0],pass=password(),mode=restoreMode.value;e.target.value='';
    if(!file||!pass||rec||locked)return;
    lockVault(true);info('Checking passphrase and file…');
    try{
      const rows=await va.unpack(pass,file),ctx=new OfflineAudioContext(1,1,24000);
      for(const row of rows){
        const decoded=await ctx.decodeAudioData(await row.clip.arrayBuffer());
        if(decoded.duration>6.6||decoded.duration<.18)throw Error();
      }
      if(mode==='check'){
        const en=rows.filter(row=>row.id.startsWith('en-')).length;
        await verifyHistory(rows,file);
        info('Backup verified · '+en+' English · '+(rows.length-en)+' Luganda. All takes playable. Saved recordings unchanged.');
        return;
      }
      await recording(key());const n=await transaction(rows,mode==='replace');
      info(n+(n===1?' take restored · ':' takes restored · ')+(rows.length-n)+' kept. Choose My recordings to use them.');
    }catch{info('Could not open this backup. Check your passphrase, file and available space. Existing takes unchanged.');}
    finally{$('va-pass').value='';lockVault(false);}
  };
  dialog.addEventListener('close',()=>{$('va-pass').value='';});

  for(const name of ['order','clean','balance']){
    const el=$('v-'+name);
    if([...el.options].some(x=>x.value===prefs[name]))el.value=prefs[name];
    prefs[name]=el.value;
    el.onchange=()=>{stop();prefs[name]=el.value;save();};
  }
  $('v-take').onchange=e=>{stop();prefs['take'+lang()+select.value]=+e.target.value;save();show();};
  const text=i=>lang()==='lg'?praiseLuganda[phrases[i]]:phrases[i];
  const preset=[['auto','Original announcer'],['deep','Deep male · low pitch'],['warm','Warm narrator'],['bright','Bright coach'],['mine','My recordings']];
  const update=()=>{$('v-master').textContent='Spoken praise · '+(supplies.settings.praise&&supplies.sound?'On':'Off');};
  let db,rec=null,playing=null,url='',request=0,voices=[],context,source;
  const recording=(k,op='get',blob)=>new Promise((resolve,reject)=>{
    const use=()=>{
      const tx=db.transaction('clips',op==='get'?'readonly':'readwrite'),clips=tx.objectStore('clips');
      const q=op==='put'?clips.put(blob,k):clips[op](k);
      tx.oncomplete=()=>resolve(q.result);tx.onabort=tx.onerror=()=>reject(Error('Storage failed'));
    };
    if(db)return use();
    const d=indexedDB.open('fruit-audio-24',1);d.onupgradeneeded=()=>d.result.createObjectStore('clips');
    d.onerror=reject;d.onsuccess=()=>{db=d.result;use();};
  });
  function stop(){
    request++;OrchardAudio.duck(false);native?.stopCheer?.();window.speechSynthesis?.cancel();
    if(source){try{source.stop();}catch{}source=null;}
    if(playing){playing.pause();playing=null;}
    if(url){URL.revokeObjectURL(url);url='';}
  }
  function options(){
    const list=[...preset,...voices.filter(([,locale])=>locale.split('-')[0]===lang()).map(([id,locale])=>[id,locale+' · '+id])];
    speaker.replaceChildren(...list.map(([id,title])=>new Option(title,id)));
    choose.replaceChildren(new Option('Follow overall voice',''),new Option('Off','off'),...list.map(([id,title])=>new Option(title,id)));
    speaker.value=list.some(([k])=>k===prefs.voice)?prefs.voice:'auto';
    choose.value=prefs['mode'+select.value]||'';
    if(choose.selectedIndex<0)choose.value='';
    $('v-note').textContent=(list.length-preset.length)+' local '+lang()+' voices. Low and bright presets tune the available speaker. Pitch and speed affect speech synthesis.';
  }
  window.fruitVoices=data=>{voices=JSON.parse(data);options();};
  async function show(){
    const name=key();options();update();$('v-script').textContent=text(+select.value);
    $('v-take').value=take(select.value);
    const copies=await Promise.all([0,1,2].map(j=>recording(VoiceMix.key(baseKey(select.value),j)).catch(()=>null)));
    const blob=copies[take(select.value)];
    const [held,prior,when]=await Promise.all([protectedKey(name),undoKey(name),dateKey(name)].map(k=>recording(k).catch(()=>null)));
    if(name!==key())return;
    if(!rec)void inspect(name,blob);
    $('v-takes').textContent=copies.map((v,j)=>'Take '+(j+1)+(v?' ✓':' —')).join('     ');
    const busy=!!rec||locked;
    $('v-listen').disabled=$('v-protect').disabled=$('v-pin').disabled=!blob||busy;
    $('v-compare').disabled=!prior||busy;$('v-undo').disabled=!prior||busy||!!held;
    $('v-protect').textContent=held?'Unlock take':'Protect take';
    $('v-date').textContent=(blob?stampDate(when):'Empty take')+(held?' · Protected':'')+(prefs.ending===name.slice(slot.length+1)?' · Final film':'');
    $('v-unpin').hidden=!prefs.ending;
    $('v-delete').disabled=!blob||busy||!!held;
    if(!rec)$('v-rec').disabled=$('v-import').disabled=locked||!!held;
    history().catch(()=>{});
    if(!rec)notice(held?'Protected against retakes, deletion and bulk replacement.':blob?'Saved on this phone. Record again to replace this take.':'Empty take. Select a saved take or record a new one.');
  }
  function master(on){
    if(on&&!supplies.sound)toggleSetting('sound');
    if(supplies.settings.praise!==on)toggleSetting('praise');
    if(!on)stop();update();
  }
  $('v-open').onclick=()=>{
    $('home').close();dialog.showModal();
    select.replaceChildren(...phrases.map((_,i)=>new Option((i+1)+' · '+text(i),i)));
    show();native?.listCheerVoices?.();
  };
  $('v-master').onclick=()=>master(!(supplies.settings.praise&&supplies.sound));
  $('v-all').onclick=()=>{prefs.voice=speaker.value;phrases.forEach((_,i)=>delete prefs['mode'+i]);master(true);save();show();};
  $('v-none').onclick=()=>master(false);
  $('v-close').onclick=()=>{dialog.close();openHome();};
  for(const [k,defaultValue] of [['pitch',100],['rate',100],['volume',90]]){
    const slider=$('v-'+k);slider.value=prefs[k]??defaultValue;
    slider.oninput=()=>{prefs[k]=+slider.value;slider.nextElementSibling.value=slider.value+'%';save();};
    slider.oninput();
  }
  speaker.onchange=()=>{prefs.voice=speaker.value;save();};
  choose.onchange=()=>{prefs['mode'+select.value]=choose.value;save();stop();};
  select.onchange=()=>{stop();show();};
  $('v-next').onclick=()=>{select.value=(+select.value+1)%phrases.length;select.onchange();};
  async function say(phrase,preview=false,clip=false,selection=null,override=null){
    const i=phrases.indexOf(phrase);if(i<0)return;
    const name=prefs['mode'+i]||prefs.voice||'auto';
    if(!clip&&name==='off'){if(preview)notice('This phrase is muted.');return;}
    stop();const ticket=request;
    const volume=prefs.volume/100*(preview?1:supplies.options.effectsVolume/100*(supplies.options.voiceFx==='soft'?.55:1));
    if(clip||name==='mine'){
      const base=baseKey(i);
      const audio=window.AudioContext||window.webkitAudioContext;
      if(audio){try{context??=new audio();context.resume().catch(()=>{});}catch{}}
      const copies=await Promise.all([0,1,2].map(j=>recording(VoiceMix.key(base,j)).catch(()=>null)));
      const usable=copies.filter(Boolean),pos=rotation.get(base)||0;
      let blob=override||copies[take(i)];
      if(!clip&&usable.length){
        if(prefs.order==='cycle'){blob=usable[pos%usable.length];rotation.set(base,pos+1);}
        else if(prefs.order==='random')blob=usable[Math.floor(Math.random()*usable.length)];
        else blob=blob||usable[0];
      }
      if(ticket!==request)return;
      if(blob){
        if(context)try{
          const decoded=await context.decodeAudioData(await blob.arrayBuffer());
          const chosen=selection||await cutFor(VoiceMix.key(base,copies.indexOf(blob)));
          if(ticket!==request)return;
          const pcm=context.createBuffer(decoded.numberOfChannels,decoded.length,decoded.sampleRate);
          for(let j=0;j<pcm.numberOfChannels;j++)pcm.copyToChannel(VoiceMix.mix(decoded.getChannelData(j),decoded.sampleRate,prefs.clean,prefs.balance),j);
          const gain=context.createGain();gain.gain.value=volume;
          source=context.createBufferSource();source.buffer=pcm;source.connect(gain).connect(context.destination);
          const [start,end]=prefs.smooth===false?chosen:VoiceMix.snap(pcm.getChannelData(0),pcm.sampleRate,chosen);
          const duration=(end-start)*decoded.duration,at=context.currentTime;
          if(prefs.smooth!==false){
            const fade=Math.min(.007,duration/3);
            gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(volume,at+fade);
            gain.gain.setValueAtTime(volume,at+duration-fade);gain.gain.linearRampToValueAtTime(0,at+duration);
          }
          source.onended=()=>{if(request===ticket)OrchardAudio.duck(false);};
          source.start(at,start*decoded.duration,duration);
          if(prefs.duck!==false&&volume)OrchardAudio.duck(true);return;
        }catch{}
        if(ticket!==request)return;
        url=URL.createObjectURL(blob);playing=new Audio(url);playing.volume=volume;
        playing.onended=playing.onerror=()=>{if(request===ticket)OrchardAudio.duck(false);};
        try{await playing.play();if(request===ticket&&prefs.duck!==false&&volume)OrchardAudio.duck(true);return;}catch{if(preview)notice('The clip cannot play. Try another recording.');}
      }
      if(clip)return;
    }
    const tone=({auto:1.1,deep:.73,warm:.92,bright:1.24})[name]??1;
    if(native?.cheerStyle){
      native.cheerStyle(name,tone*prefs.pitch/100,prefs.rate/100);
      native.cheerLocalized(phrase,lang(),volume);
      if(preview&&!voices.some(v=>v[1].startsWith(lang())))notice('No matching device voice detected yet. Record a clip or install an offline voice.');
    }else if(window.speechSynthesis){
      const sample=new SpeechSynthesisUtterance(text(i));
      sample.lang=lang();sample.pitch=tone*prefs.pitch/100;sample.volume=volume;sample.rate=prefs.rate/100;
      speechSynthesis.speak(sample);
    }
  }
  window.voice24=say;
  $('v-listen').onclick=()=>say(line(),true,true);
  $('v-preview').onclick=()=>{master(true);say(line(),true);};
  $('v-delete').onclick=()=>edit('delete',key()).catch(()=>notice('Could not delete this take.'));
  function lockRec(on){
    for(const id of ['line','take','clean','balance','order','import','next','preview','delete','listen'])$('v-'+id).disabled=on;
    for(const id of ['v-protect','v-undo','v-compare','v-pin','va-export','va-import','va-save'])$(id).disabled=on;
    $('v-rec').textContent=on?'Stop and save':'Record';
  }
  async function keep(blob,k,index){
    if(!blob||blob.size<150||blob.size>4500000)throw Error();
    const audio=new AudioContext();
    try{
      const clip=await audio.decodeAudioData(await blob.arrayBuffer());
      if(clip.duration>6.6||clip.duration<.18)throw Error();
      const cut=prefs.trim==='auto'?va.ends(clip.getChannelData(0),clip.sampleRate):[0,1];
      await recording(k);if(!await transaction([{id:k.slice(slot.length+1),clip:blob,cut}],true)){notice('Unlock this take first.');return;}
      if(k===key()){prefs['mode'+index]='mine';save();master(true);await show();}
    }finally{audio.close();}
  }
  function cancel(){
    stop();if(rec){rec.discard=true;if(rec.state==='recording')rec.stop();}
  }
  dialog.addEventListener('close',cancel);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
  $('v-rec').onclick=async()=>{
    if(rec){if(rec.state==='recording')rec.stop();return;}
    stop();const k=key(),index=select.value;
    let stream;
    try{
      $('v-rec').disabled=true;stream=await navigator.mediaDevices.getUserMedia({audio:{noiseSuppression:prefs.clean!=='off',echoCancellation:true,autoGainControl:false}});
      if(!dialog.open||document.hidden||k!==key()){stream.getTracks().forEach(t=>t.stop());return;}
      const r=rec=new MediaRecorder(stream),chunks=[];
      let endMeter;
      try{endMeter=monitor(stream);}catch{meterText('Live meter unavailable.');}
      r.ondataavailable=e=>chunks.push(e.data);
      r.onstop=async()=>{
        endMeter?.();clearTimeout(timer);stream.getTracks().forEach(t=>t.stop());rec=null;lockRec(false);
        if(r.discard){show();return;}
        try{await keep(new Blob(chunks,{type:r.mimeType}),k,index);}catch{notice('Try a clear recording between 1 and 6 seconds.');}
      };
      r.start();lockRec(true);notice('Recording · read the line now');
      const timer=setTimeout(()=>{if(r.state==='recording')r.stop();},6000);
    }catch{rec=null;stream?.getTracks().forEach(t=>t.stop());notice('Microphone unavailable. Import a short clip instead.');}
    finally{$('v-rec').disabled=false;}
  };
  $('v-import').onclick=()=>$('v-upload').click();
  $('v-upload').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    try{await keep(file,key(),select.value);}catch{notice('Choose playable audio up to six seconds long.');}
  };
  window.silence24=stop;
})();
