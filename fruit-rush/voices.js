'use strict';
(()=>{
  const native=window.OrchardDevice;
  const phrases=['Sweet match!','Excellent work!','What a combo!','Incredible harvest!','You did it!','Level complete!','Sweet cascade!','Brilliant harvest!','Orchard complete. Excellent!','Swap three matching fruits.'];
  Object.assign(praiseLuganda,{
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
    <p>Say the displayed line once. Record up to six seconds per phrase. Clips stay on this phone, separate from shared scores, exported saves and videos.</p>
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
    request++;native?.stopCheer?.();window.speechSynthesis?.cancel();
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
    if(name!==key())return;
    $('v-takes').textContent=copies.map((v,j)=>'Take '+(j+1)+(v?' ✓':' —')).join('     ');
    $('v-delete').disabled=$('v-listen').disabled=!blob||!!rec;
    if(!rec)notice(blob?'Saved on this phone. Record again to replace this take.':'Empty take. Select a saved take or record a new one.');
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
  async function say(phrase,preview=false,clip=false){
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
      let blob=copies[take(i)];
      if(!clip&&usable.length){
        if(prefs.order==='cycle'){blob=usable[pos%usable.length];rotation.set(base,pos+1);}
        else if(prefs.order==='random')blob=usable[Math.floor(Math.random()*usable.length)];
        else blob=blob||usable[0];
      }
      if(ticket!==request)return;
      if(blob){
        if(context)try{
          const decoded=await context.decodeAudioData(await blob.arrayBuffer());
          if(ticket!==request)return;
          const pcm=context.createBuffer(decoded.numberOfChannels,decoded.length,decoded.sampleRate);
          for(let j=0;j<pcm.numberOfChannels;j++)pcm.copyToChannel(VoiceMix.mix(decoded.getChannelData(j),decoded.sampleRate,prefs.clean,prefs.balance),j);
          const gain=context.createGain();gain.gain.value=volume;
          source=context.createBufferSource();source.buffer=pcm;source.connect(gain).connect(context.destination);
          source.start();return;
        }catch{}
        if(ticket!==request)return;
        url=URL.createObjectURL(blob);playing=new Audio(url);playing.volume=volume;
        try{await playing.play();return;}catch{if(preview)notice('The clip cannot play. Try another recording.');}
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
  $('v-delete').onclick=async()=>{stop();await recording(key(),'delete');show();};
  function lockRec(on){
    for(const id of ['line','take','clean','balance','order','import','next','preview','delete','listen'])$('v-'+id).disabled=on;
    $('v-rec').textContent=on?'Stop and save':'Record';
  }
  async function keep(blob,k,index){
    if(!blob||blob.size<150||blob.size>4500000)throw Error();
    const audio=new AudioContext();
    try{
      const clip=await audio.decodeAudioData(await blob.arrayBuffer());
      if(clip.duration>6.6||clip.duration<.18)throw Error();
      await recording(k,'put',blob);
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
      r.ondataavailable=e=>chunks.push(e.data);
      r.onstop=async()=>{
        clearTimeout(timer);stream.getTracks().forEach(t=>t.stop());rec=null;lockRec(false);
        if(r.discard)return;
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
