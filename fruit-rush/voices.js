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
  const key=()=>slot+'-'+lang()+'-'+select.value;
  const text=i=>lang()==='lg'?praiseLuganda[phrases[i]]:phrases[i];
  const preset=[['auto','Original announcer'],['deep','Deep male · low pitch'],['warm','Warm narrator'],['bright','Bright coach'],['mine','My recordings']];
  const update=()=>{$('v-master').textContent='Spoken praise · '+(supplies.settings.praise&&supplies.sound?'On':'Off');};
  let db,rec=null,playing=null,url='',request=0,voices=[];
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
    const blob=await recording(name).catch(()=>null);
    if(name!==key())return;
    $('v-delete').disabled=$('v-listen').disabled=!blob;
    notice(blob?'Saved on this phone. Record again to replace it.':'No clip yet. Missing clips use the device voice.');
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
      const blob=await recording(slot+'-'+lang()+'-'+i).catch(()=>null);
      if(ticket!==request)return;
      if(blob){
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
    for(const id of ['line','import','next','preview','delete','listen'])$('v-'+id).disabled=on;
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
      $('v-rec').disabled=true;stream=await navigator.mediaDevices.getUserMedia({audio:true});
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
