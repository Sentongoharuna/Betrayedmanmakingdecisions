'use strict';
(()=>{
  const host=$('p-studio'),native=window.OrchardDevice;
  $('p-watch').insertAdjacentHTML('beforebegin',`
    <label>Transition<select id="film-mode"><option value="gold">Gold sweep</option><option value="fade">Fade through midnight</option><option value="off">Straight cut</option></select></label>
    <label>Trophy name<input id="film-name" maxlength="28" placeholder="Champion"></label>
    <div class="s-duo"><button id="film-rec">Record voiceover</button><button id="film-hear" disabled>Play recording</button></div>
    <label>Voice mix<input id="film-level" type="range" min="0" max="100" value="85"></label>
    <button id="film-remove" hidden>Discard voiceover</button>
    <p id="film-note">Optional narration · up to 20 seconds. Included in MP4 only for this review.</p>`);
  let clip=null,rec=null,src='',audio=null;
  const tell=s=>$('film-note').textContent=s;
  const transition=$('film-mode');
  if(['gold','fade','off'].includes(Pearl.prefs.transition))transition.value=Pearl.prefs.transition;
  transition.onchange=()=>{Pearl.prefs.transition=transition.value;Pearl.save();};
  function clear(){
    audio?.pause();if(src)URL.revokeObjectURL(src);src='';clip=null;
    $('film-hear').disabled=true;$('film-remove').hidden=true;
    tell('Optional narration · up to 20 seconds. Included in MP4 only for this review.');
  }
  function cancel(){
    if(rec){rec.drop=true;if(rec.state==='recording')rec.stop();}
    audio?.pause();
  }
  $('film-remove').onclick=clear;
  $('result').addEventListener('close',()=>{cancel();clear();$('film-name').value='';});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
  $('film-rec').onclick=async()=>{
    if(rec){if(rec.state==='recording')rec.stop();return;}
    clear();window.silence24?.();
    let stream;
    try{
      $('film-rec').disabled=true;stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!$('result').open||!host.open||document.hidden){stream.getTracks().forEach(t=>t.stop());return;}
      const r=rec=new MediaRecorder(stream),chunks=[];
      r.ondataavailable=e=>chunks.push(e.data);
      r.onstop=()=>{
        clearTimeout(timer);rec=null;stream.getTracks().forEach(t=>t.stop());
        $('film-rec').textContent='Record voiceover';$('m-mp4').disabled=false;
        if(r.drop)return;
        clip=new Blob(chunks,{type:r.mimeType});src=URL.createObjectURL(clip);
        $('film-hear').disabled=false;$('film-remove').hidden=false;tell('Narration ready. It ends when the movie ends.');
      };
      r.start();$('m-mp4').disabled=true;$('film-rec').textContent='Stop';tell('Recording narrator…');
      const timer=setTimeout(()=>{if(r.state==='recording')r.stop();},20000);
    }catch{stream?.getTracks().forEach(t=>t.stop());rec=null;tell('Allow microphone access to record a voiceover.');}
    finally{$('film-rec').disabled=false;}
  };
  host.addEventListener('toggle',()=>{if(!host.open)cancel();});
  $('film-hear').onclick=()=>{audio?.pause();audio=new Audio(src);audio.volume=+$('film-level').value/100;audio.play().catch(()=>tell('Record the narration again.'));};
  window.filmVoice=async()=>{
    if(!clip)return '';
    const ctx=new OfflineAudioContext(1,480000,24000),source=ctx.createBufferSource();
    source.buffer=await ctx.decodeAudioData(await clip.arrayBuffer());source.connect(ctx.destination);source.start();
    const wave=(await ctx.startRendering()).getChannelData(0);
    const pcm=new Int16Array(Math.min(wave.length,Math.ceil(source.buffer.duration*24000)));
    const gain=+$('film-level').value/100;
    for(let i=0;i<pcm.length;i++)pcm[i]=32767*Math.max(-1,Math.min(1,wave[i]*gain));
    const out=new Uint8Array(pcm.buffer);let s='';
    for(let i=0;i<out.length;i+=16384)s+=String.fromCharCode(...out.subarray(i,i+16384));
    return btoa(s);
  };
  window.filmPrep=edit=>{
    const title=$('film-name').value.trim();
    if(title&&edit.frames.at(-1)?.podium)edit.frames.at(-1).title=title;
    if(title&&!edit.frames.at(-1)?.podium)edit.frames.push({podium:true,title,caption:'Fruit Rush • Champion',out:true,theme:'gold',hits:[]});
    for(const f of edit.frames)f.transition=transition.value;
    return edit;
  };
  window.filmFX=(g,s,t)=>{
    const w=g.canvas.width,h=g.canvas.height;
    g.save();
    if(s.podium&&s.out){
      const a=Math.min(w,h)*.064;
      g.translate(w/2,h*.76);g.scale(a*(.94+.06*Math.sin(t*6.28)),a);
      g.fillStyle='#ffcf57';g.strokeStyle='#fff5b8';g.lineWidth=.16;
      g.beginPath();g.moveTo(-.82,-.9);g.bezierCurveTo(-.76,.76,.76,.76,.82,-.9);g.closePath();g.fill();g.stroke();
      g.beginPath();g.moveTo(-.74,-.68);g.bezierCurveTo(-1.65,-1,-1.14,0,-.42,.01);g.moveTo(.74,-.68);g.bezierCurveTo(1.65,-1,1.14,0,.42,.01);g.stroke();g.fillRect(-.1,.27,.2,.52);g.fillRect(-.54,.71,1.08,.19);
    }
    g.restore();g.save();
    if(s.transition==='fade'){g.fillStyle='#031927';g.globalAlpha=Math.max(0,1-6*Math.min(t,1-t));g.fillRect(0,0,w,h);}
    if(s.transition==='gold'&&t<.33){
      const x=w*(t*4.2-.25),d=w*.22,glow=g.createLinearGradient(x-d,0,x+d,0);
      glow.addColorStop(0,'#ffb83f00');glow.addColorStop(.55,'#ffe39488');glow.addColorStop(1,'#fffce000');g.fillStyle=glow;g.fillRect(0,0,w,h);
    }g.restore();
  };
})();
