'use strict';
(() => {
  const shelf=profileStorage('fruit-rush-highlights-23');
  let reels=[];
  try{
    const rows=JSON.parse(localStorage.getItem(shelf));
    if(Array.isArray(rows))reels=rows.filter(r=>r&&Array.isArray(r.frames)&&r.frames.length<=120&&r.frames.every(f=>f?.board?.length===64&&Array.isArray(f.hits))).slice(0,8);
  }catch{}
  const box=document.createElement('details');box.id='p-studio';
  box.innerHTML=`<summary>Victory studio</summary>
    <p id="p-best"></p><button id="p-use">Select best move</button>
    <label>Highlight style <select id="p-metric"><option value="mixed">Biggest moment</option><option value="points">Most points</option><option value="chain">Longest cascade</option></select></label>
    <label>Quality <select id="p-quality"><option value="small">Compact · 12 fps</option><option value="hd">Full HD · 24 fps</option><option value="fast">Full HD · 60 fps</option></select></label>
    <label>Intro and finale <select id="p-ending"><option value="gold">Gold celebration</option><option value="blue">Lake lights</option><option value="off">Off</option></select></label>
    <button id="p-add">Add selected moves</button><ol id="p-reels"></ol>
    <label>Export <select id="p-source"><option value="one">Selected moves</option><option value="all">Saved highlights</option></select></label>
    <button id="p-watch">Preview montage</button><canvas id="p-film" width="360" height="360" hidden></canvas>
    <p id="p-export" role="status"></p>`;
  $('m-mp4').before(box);box.hidden=true;
  const msg=s=>{$('p-export').textContent=s;};
  let stars=0,trail=[],best=0,preview=0;
  for(const [key,pref] of [['ending','ending'],['quality','skin'],['metric','gleam']]){
    const el=$('p-'+key);
    if([...el.options].some(o=>o.value===Pearl.prefs[pref]))el.value=Pearl.prefs[pref];
    el.onchange=()=>{Pearl.prefs[pref]=el.value;Pearl.save();if(key==='metric')selectBest();};
  }
  function selectBest(){
    let max=-1;best=0;
    for(let i=1;i<trail.length;i++){
      const entry=trail[i],waves=entry.cascades||[];if(!waves.length)continue;
      const score=entry.score-trail[i-1].score;
      const bonus=waves.reduce((n,w)=>n+w.hits.length*7+18*(w.crates+w.frost+w.nectar)+20*w.hits.filter(j=>engine.power(w.board[j])).length,0);
      const metric=$('p-metric').value;
      const weight=metric==='chain'?waves.length:metric==='points'?score:score+bonus+waves.length*105;
      if(weight>=max){max=weight;best=i;}
    }
    if(!best)return;
    $('p-best').textContent='Move '+best+' · '+trail[best].cascades.length+' cascades · +'+number(trail[best].score-trail[best-1].score);
    clipFrom.value=best;updateClipRange();clipEnd.value=best;
  }
  $('p-use').onclick=selectBest;
  function list(){
    $('p-reels').replaceChildren(...reels.map((row,i)=>{
      const li=document.createElement('li');li.textContent=row.title;
      for(const [label,dir] of [['↑',-1],['↓',1],['Remove',0]]){
        const btn=document.createElement('button');btn.textContent=label;
        btn.disabled=dir!==0&&!reels[i+dir];
        btn.onclick=()=>{if(!dir)reels.splice(i,1);else [reels[i],reels[i+dir]]=[reels[i+dir],reels[i]];persist();};
        li.append(btn);
      }
      return li;
    }));
    $('p-source').options[1].disabled=!reels.length;
    if(!reels.length)$('p-source').value='one';
  }
  function persist(){
    list();try{localStorage.setItem(shelf,JSON.stringify(reels));}catch{msg('Storage full. These edits are temporary.');}
  }
  $('p-add').onclick=()=>{
    const edit=clipData(activeRun);
    if(!edit||edit.frames.length>120||reels.length>=8){msg('Select a shorter clip or remove a saved highlight.');return;}
    reels.push({title:'Level '+activeRun.id+' · '+clipFrom.value+'–'+clipEnd.value,frames:edit.frames});
    $('p-source').value='all';msg('Saved on this profile. Set the order below.');persist();
  };
  window.pearlCut=()=>{
    const edit=clipData(activeRun);if(!edit)return null;
    const multi=$('p-source').value==='all'&&reels.length>0;
    if(multi)edit.frames=reels.flatMap(row=>row.frames);
    edit.frames=edit.frames.map((s,i)=>({...s,movie:true,phase:i}));
    edit.fast=$('p-quality').value==='fast';edit.hd=edit.fast||$('p-quality').value==='hd';
    const theme=$('p-ending').value;
    if(theme!=='off'){
      const grade=FruitJournal.skillTrack(journal,progress).grade;
      const podium=(title,caption,out)=>({podium:true,hits:[],title,caption,theme,out});
      edit.frames.unshift(podium(grade.name,'Grade '+grade.label+'  •  '+(edit.custom||'Fruit Rush'),false));
      edit.frames.push(podium(multi?'Harvest highlights':'Level '+activeRun.id+' cleared',multi?reels.length+' winning clips':'★'.repeat(stars)+'  •  '+number(state.score)+' points',true));
    }
    return window.filmPrep?.(edit)??edit;
  };
  window.pearlTitle=(g,step,t)=>{
    const w=g.canvas.width,h=g.canvas.height,m=Math.min(w,h),gold=step.theme==='gold';
    const grad=g.createRadialGradient(w*.5,h*.44,2,w*.5,h*.45,Math.max(w,h)*.72);
    grad.addColorStop(0,gold?'#8a4f22':'#077880');grad.addColorStop(1,'#092332');
    g.fillStyle=grad;g.fillRect(0,0,w,h);
    g.save();g.translate(w/2,h/2);
    for(let j=0;j<22;j++){
      const a=(j/22+t*.045)*Math.PI*2,r=m*(.35+.19*(Math.sin(j*8+t*3)+1));
      g.fillStyle=j%2?'#fff0bb':'#f7b545';
      g.beginPath();g.ellipse(Math.cos(a)*r,Math.sin(a)*r,m*.012,m*.02,a+t*8,0,Math.PI*2);g.fill();
    }
    const rise=Math.min(1,t*3),s=.68+.32*rise+.12*Math.sin(rise*Math.PI);
    g.scale(s,s);g.textAlign='center';g.fillStyle=gold?'#ffe387':'#96f8ff';
    g.font='bold '+m*.117+'px sans-serif';g.fillText(step.out?'★ ★ ★':'✦',0,-m*.128,m*.65);
    g.fillStyle='#fff';g.font='bold '+m*.085+'px sans-serif';g.fillText(step.title,0,m*.023,m*.91);
    g.fillStyle='#fff0b1';g.font='bold '+m*.045+'px sans-serif';g.fillText(step.caption,0,m*.142,m*.9);
    g.restore();
  };
  const canvas=$('p-film');
  function stop(){cancelAnimationFrame(preview);preview=0;canvas.hidden=true;$('p-watch').textContent='Preview montage';}
  $('p-watch').onclick=()=>{
    if(preview){stop();return;}
    const e=pearlCut();if(!e)return;
    canvas.hidden=false;canvas.width=e.frame==='landscape'?640:360;canvas.height=e.frame==='portrait'?640:360;
    const ctx=canvas.getContext('2d');const start=performance.now();
    let elapsed=0;
    const sequence=e.frames.map(step=>{const seconds=step.podium?1:(step.hits.length?4:6)/12/e.speed;elapsed+=seconds;return {step,seconds,end:elapsed};});
    msg(elapsed.toFixed(1)+' seconds'+(elapsed>20?' · Shorten to 20 seconds before exporting.':''));
    $('p-watch').textContent='Stop preview';
    function tick(now){
      const t=(now-start)/1000,seg=sequence.find(s=>s.end>=t);
      if(!seg||!$('result').open||!box.open){stop();return;}
      const f=1-(seg.end-t)/seg.seconds;
      if(seg.step.podium)pearlTitle(ctx,seg.step,f);else paintReplay(ctx,seg.step,true,f);
      window.filmFX(ctx,seg.step,f);
      preview=requestAnimationFrame(tick);
    }
    preview=requestAnimationFrame(tick);
  };
  box.ontoggle=()=>{if(box.open)$('keep-review').click();else stop();};
  $('result').addEventListener('close',stop);
  window.studioReview=(won,n)=>{
    box.hidden=!won||$('review-highlight').hidden;box.open=false;stop();if(box.hidden)return;
    stars=n;trail=expedition.replay(activeRun,true)?.trail??[];
    $('p-source').value='one';msg('');list();selectBest();
  };
})();
