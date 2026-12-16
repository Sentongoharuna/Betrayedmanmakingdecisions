'use strict';
(()=>{
  const album=journal.album27,crown=supplies.grove.crown,api=Collection27;
  const ui=document.createElement('dialog');
  ui.id='h27';ui.setAttribute('aria-labelledby','h27-title');
  ui.innerHTML=`
    <header><div><small>FRUIT RUSH  /  1.27</small><h2 id="h27-title">Orchard studio</h2></div><button id="h27-close" aria-label="Close studio">×</button></header>
    <nav><button id="h27-fruit">Fruit</button><button id="h27-cup">Trophies</button><button id="h27-fx">Showtime</button></nav>
    <div id="h27-body"></div>`;
  document.body.append(ui);
  const box=$('h27-body'),label=i=>nutrition.fruits[i].name,fullFX=()=>particlesOn()&&!document.body.classList.contains('valley-lowflash');
  let tick=0,frame=0,selectedId=1,current=null,win=null,quality=1,lastTime=0,intervals=[],canvasFX,filmTimer;
  const sprites=new Map();
  const small=i=>{if(!sprites.has(i))sprites.set(i,FruitArt.sprite(i,108));return sprites.get(i);};
  function sample(now){
    if(now===lastTime)return;
    const delta=now-lastTime;lastTime=now;
    if(!album.adaptive||document.hidden||delta<=0||delta>240){intervals=[];return;}
    intervals.push(delta);
    if(intervals.length<12)return;
    const mean=intervals.reduce((a,b)=>a+b)/intervals.length;intervals=[];
    quality=mean>34?.45:mean>22?.7:Math.min(1,quality+.15);
  }
  const budget=()=>album.adaptive?quality:1;
  function star(i,count,num){
    if(supplies.sound&&album.theme)OrchardAudio.starTheme(api.chapter(num),i,i===count-1);
    if(album.pulse)buzz([[16],[14,45,14],[62]][i].map((v,n)=>n===1?v:Math.round(v*[0,.48,1,1.55][album.pulse])),'rewardPulse');
  }
  function node(tag,text,cls){
    const x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;
  }
  function stop(){cancelAnimationFrame(frame);tick++;clearTimeout(filmTimer);}
  function start(){
    stop();current=win=null;canvasFX?.remove();sprites.clear();
    board.style.setProperty('--ripe27',crown.ripening==='on'?Math.min(1,crown.chain/5):0);
    $('h27-recap').hidden=true;$('h27-quiet').replaceChildren();
  }
  function skin(cell,id){
    const piece=cell.firstChild;
    const detail=album.detail[id];
    const kind=!detail||!fullFX()||cell.classList.contains('prism')?'':id===7?'wax':id===1&&crown.ripening==='on'?'ripe':[14,8,13].includes(id)?'peel':'';
    if(piece.dataset.skin27===kind&&piece.dataset.light27===String(detail))return;
    piece.dataset.skin27=kind;piece.dataset.light27=detail;
    if(kind&&!piece.querySelector('.skin27'))piece.append(node('i',null,'skin27'));
  }
  function swap(result,a,b){
    if(!fullFX())return;
    const frame=result.frames.find(f=>f.hits.length);
    if(!frame)return;
    for(const pos of [a,b]){
      const wax=cells[pos].querySelector('[data-skin27="wax"] .skin27');
      wax?.animate([{backgroundPosition:'0% 0%'},{backgroundPosition:'100% 0%',opacity:.05}],{duration:360});
    }
    if(!result.fusion||!album.trails)return;
    const colours=[a,b].map(i=>juiceColors[engine.color(frame.board[i])]||'#ffe898');
    const host=$('effects'),r=host.getBoundingClientRect();
    if(!r.width)return;
    canvasFX?.remove();
    const c=canvasFX=node('canvas',null,'h27-fusion');c.width=r.width*2;c.height=r.height*2;
    host.append(c);
    const ctx=c.getContext('2d'),t0=performance.now();
    ctx.scale(2,2);ctx.lineCap='round';ctx.lineJoin='round';
    const point=n=>{const q=cells[n].getBoundingClientRect();return [q.left-r.left+q.width/2,q.top-r.top+q.height/2];};
    const [x,y]=point(b),paths=frame.hits.map(point).map(([X,Y])=>[X-x,Y-y]);
    function draw(now){
      const t=(now-t0)/(720*pace());sample(now);
      if(t>=1||!c.isConnected||!fullFX()||document.hidden){c.remove();return;}
      ctx.clearRect(0,0,r.width,r.height);ctx.globalAlpha=Math.min(.86,(1-t)*3);
      for(const [dx,dy] of paths){
        const len=Math.hypot(dx,dy);if(!len)continue;
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(dy,dx));
        colours.forEach((color,j)=>{
          ctx.strokeStyle=color;ctx.lineWidth=3.5;
          ctx.beginPath();
          for(let k=0;k<=24;k++){
            const s=Math.max(0,t*1.7-.7)+(Math.min(1,t*1.7)-Math.max(0,t*1.7-.7))*k/24;
            ctx.lineTo(len*s,Math.sin(s*len*.09-t*10+j*Math.PI)*4.8);
          }
          ctx.stroke();
        });ctx.restore();
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }
  function lens(p,s,x,y,r,t){
    const h=y+Math.min(.14,t*.22)*r*10+Math.pow(Math.max(0,t-.64),2)*r*63;
    p.save();p.translate(x,h);
    const grad=p.createRadialGradient(0,0,1,0,0,r);
    grad.addColorStop(0,'#f5ffff08');grad.addColorStop(.72,'#f0fbff1a');grad.addColorStop(.93,'#67331370');grad.addColorStop(1,'#ffffffe0');
    p.beginPath();p.arc(0,0,r,0,7);p.clip();
    const scale=s.width/400,side=r*scale;
    p.drawImage(s,x*scale-side*.5,Math.min(h,240)*scale-side*.5,side,side,-r,-r,r*2,r*2);
    p.fillStyle=grad;p.fillRect(-r,-r,r*2,r*2);p.fillStyle='#fffdee';
    p.beginPath();p.ellipse(-r*.38,-r*.49,r*.31,r*.135,-.7,0,7);p.fill();p.restore();
  }
  // Segment boundaries and core stay opaque. Only the juicy wedges catch transmitted light.
  function flesh(p,id,pic,size,t,studio=false){
    const d=album.detail[id],ripe=crown.ripening==='on'?Math.min(1,crown.chain/5):0;
    p.save();p.scale(size/400,size/400);
    if(id===1&&d)p.scale(1+.052*ripe,1+.018*ripe);
    p.drawImage(pic,-200,-200,400,400);
    if(id===1&&d&&ripe){
      p.globalAlpha*=.26*ripe;p.fillStyle='#ff6500';p.beginPath();p.ellipse(0,3,112,98,-.43,0,7);p.fill();
    }
    if(id===14&&d){
      const g=p.createRadialGradient(32*Math.sin(t*6.28),0,15,0,0,106);
      g.addColorStop(0,'#fffc99');g.addColorStop(.68,'#ffbf1d');g.addColorStop(1,'#ff8e0000');
      p.globalCompositeOperation='screen';p.globalAlpha*=(studio?.39:.24)*d*(.78+.2*Math.sin(t*6.28));p.fillStyle=g;
      for(let j=0;j<10;j++){
        p.rotate(Math.PI/5);p.beginPath();p.arc(0,0,104,.036,.59);
        p.arc(0,0,15,.59,.036,true);p.closePath();p.fill();
      }
    }
    p.restore();
  }
  function open(tab){
    stop();box.replaceChildren();
    for(const b of ui.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.id==='h27-'+tab));
    if(!ui.open)ui.showModal();ui.scrollTop=0;
  }
  function fruitView(i){
    selectedId=i;open('fruit');
    const notes=['A bead enlarges each seed.','The cut warms and fills out over five wins.','Look through the juice at the seed bed.','A clear lens catches the purple skin.','A bead reveals the blue bloom.','Watch the soft blush in the lens.','Follow the light over the rind.','A swap wipes an arc through the bloom.','Light passes over individual scales.','A bead catches the dimpled skin.','See the raised points through a droplet.','A bead follows the yellow curve.','A bead magnifies the speckled skin.','A thin highlight traces the rough peel.','Light shines between the pith and rind.'];
    box.innerHTML=`<div class="h27-wall"><div class="h27-label"><small>FRUIT ${String(i+1).padStart(2,'0')} / 15</small><h3>${label(i)}</h3></div>
      <canvas width="650" height="425" id="h27-art" aria-label="${label(i)} in close-up"></canvas></div>
      <div class="h27-strip" id="h27-picker"></div>
      <label>Detail for ${label(i)}<select id="h27-detail"><option>Original</option><option>Soft</option><option>Full</option></select></label>
      <p>${notes[i]} ${i===1?'Current streak · '+number(crown.chain):''}</p>
      <h3>${number(journal.fruitCleared[i])} cleared</h3>`;
    nutrition.fruits.forEach((f,n)=>{
      const b=node('button');b.id='h27-pick-'+n;b.setAttribute('aria-label',f.name);b.append(fruit(n));b.setAttribute('aria-pressed',String(n===i));b.onclick=()=>fruitView(n);$('h27-picker').append(b);
    });
    const pick=$('h27-picker');pick.scrollLeft=$('h27-pick-'+i).offsetLeft-pick.clientWidth/2+25;
    nutrition.talents[i].modes.forEach((m,n)=>{
      const card=node('section');card.append(node('small',journal.talentWins.includes(2*i+n)?'✓ TALENT EARNED':'WIN WITH THIS TALENT'),node('strong',m.name),node('p',m.help));box.append(card);
    });
    $('h27-detail').selectedIndex=album.detail[i];
    $('h27-detail').onchange=e=>{album.detail[i]=e.target.selectedIndex;persistSupplies();fruitView(i);};
    const p=$('h27-art').getContext('2d'),source=FruitArt.sprite(i,560),cut=FruitArt.interior(i);
    const plate=node('canvas');plate.width=plate.height=400;
    const q=plate.getContext('2d'),t0=performance.now(),d=album.detail[i];
    const staticMode=!fullFX()||!d;
    function paint(now){
      if(!ui.open||!p.canvas.isConnected)return;
      const t=staticMode?.35:((now-t0)/3650+.21)%1;
      q.clearRect(0,0,400,400);
      q.save();
      const ripe=d&&i===1&&crown.ripening==='on'?Math.min(1,crown.chain/5):0;
      q.translate(200,200);q.scale(1+ripe*.056,1+ripe*.016);q.drawImage(source,-200,-200,400,400);q.restore();
      q.save();q.globalCompositeOperation='source-atop';
      if(d&&i===7){
        q.fillStyle='#d9f5ef44';q.beginPath();q.rect(0,0,400,400);
        q.arc(199,100,148,.85,.85+1.48*Math.min(1,t*2.7));q.arc(199,100,91,.85+1.48*Math.min(1,t*2.7),.85,true);q.fill('evenodd');
      }
      if(d&&[8,13,14].includes(i)){
        const bar=520*t-60;
        for(let j=0;j<1250;j++){
          const x=(j*73.345)%400,y=(j*21.79+Math.sin(j)*17)%400;
          if(Math.abs(x+y*.24-bar)>46)continue;
          q.fillStyle='#fffee8a0';q.beginPath();q.ellipse(x,y,i===8?3:1.25,1,-.45,0,7);q.fill();
        }
      }
      if(d){
        const hi=590*t-126,glow=q.createLinearGradient(hi,0,hi+115,40);
        glow.addColorStop(0,'#fff8d000');glow.addColorStop(.55,d===2?'#fffde048':'#fffde025');glow.addColorStop(1,'#fff8d000');
        q.fillStyle=glow;q.fillRect(0,0,400,400);
      }
      q.restore();
      p.clearRect(0,0,650,425);p.save();p.translate(95,34);
      p.shadowColor='#051b20bb';p.shadowBlur=22;p.shadowOffsetY=16;
      p.drawImage(plate,0,0);p.shadowBlur=0;p.shadowColor='transparent';
      if(d&&crown.dew!=='off')lens(p,plate,182,170,d===2?26:17,t);
      p.translate(365,249);p.rotate(.19);flesh(p,i,cut,352,t,true);p.restore();
      if(!staticMode&&fullFX())frame=requestAnimationFrame(paint);
    }
    paint(t0);
  }
  function verify(item){
    if(!item)return null;
    try{
      const replay=expedition.replay(item.run,true);
      return replay?.won&&replay.state.score===item.score?replay:null;
    }catch{return null;}
  }
  function settle(won,stars,gold){
    current=win=null;
    if(!activeRun.full||practice||activeRun.coached)return;
    const goals=state.goals.map(g=>({value:engine.goalValue(state,g),target:g.amount}));
    const clean=!activeRun.assist&&!state.extended&&!review.boosted;
    const medal=api.earn(album,level.number,won,clean,goals);
    if(medal){supplies.harvest++;renderTools();}
    if(!won)return;
    const item={run:activeRun,stars,score:state.score,gold,medal,reward:activeRun.treasure,
      hero:state.counts.indexOf(Math.max(...state.counts))};
    const before=album.last;
    api.save(album,item);
    if(before!==album.last){win=album.last;current=verify(win);}
  }
  function title(p,str,x,y,f,max,color='#fff5db'){
    p.fillStyle=color;p.font='800 '+f+'px system-ui,sans-serif';p.textAlign='center';p.textBaseline='middle';p.fillText(str,x,y,max);
  }
  function paintReplay(p,t,w,h,data=current,item=win,step=data?.trail.length-1){
    if(!data)return;
    const row=data.trail[step],before=data.trail[step-1]?.board||row.board;
    const [kind,a,b]=item.run.actions[step-1]||[],swap=kind==='swap',u=Math.min(1,Math.max(0,(t-.12)/.19));
    const cascades=row.cascades||[],pop=(t-.32)/.59*cascades.length;
    const cascade=cascades[Math.floor(pop)];
    const values=t<.32?before:cascade?.board||row.board;
    const size=Math.min(w*.89,h*.58,570),x=(w-size)/2,y=(h-size)*.47,d=size/8,sz=size/20;
    const g=p.createRadialGradient(w*.75,y,1,w/2,h*.4,h*.8);g.addColorStop(0,'#155655');g.addColorStop(1,'#07182a');p.fillStyle=g;p.fillRect(0,0,w,h);
    title(p,'LEVEL '+number(item.run.id)+'    /    '+(step===data.trail.length-1?'WINNING MOVE':'MOVE '+step+' OF '+(data.trail.length-1)),w/2,y-sz*2.55,sz*.76,w*.9,'#8fe9d2');
    title(p,row.label,w/2,y-sz*1.05,sz*1.4,w*.92);
    const cx=n=>x+(n%8+.5)*d,cy=n=>y+(Math.floor(n/8)+.5)*d;
    for(let i=0;i<64;i++){
      const hot=cascade?.hits.includes(i);
      p.fillStyle=hot?'#c38032':(a===i||b===i)&&t<.32?'#5d8159':(i+Math.floor(i/8))%2?'#244758':'#17384b';
      p.fillRect(cx(i)-d*.48,cy(i)-d*.48,d*.96,d*.96);
    }
    for(let i=0;i<64;i++){
      const id=engine.color(values[i]);if(id<0)continue;
      const moving=swap&&t<.32&&(a===i||b===i),to=moving?i===a?b:a:i;
      const x1=cx(i)+(cx(to)-cx(i))*u,y1=cy(i)+(cy(to)-cy(i))*u;
      const s=d*(cascade?.hits.includes(i)?1.08-.75*(pop%1)**3:1.04);
      p.drawImage(small(id),x1-s/2,y1-s/2,s,s);
      if(engine.power(values[i])||t<.32&&(a===i||b===i)){
        p.lineWidth=Math.max(1,d*.05);p.strokeStyle=engine.power(values[i])?'#a3faff':'#ffda61';
        p.strokeRect(x1-d*.45,y1-d*.45,d*.9,d*.9);
      }
    }
    title(p,cascade?'Cascade '+(1+Math.floor(pop))+' / '+cascades.length+'   +'+number(cascade.points):number(row.score)+' points   ·   '+row.moves+' moves left',w/2,y+size+1.45*sz,sz*.94,w*.95,'#ffd777');
  }
  function medalText(item,data){
    if(!item.medal)return '';
    const m=item.medal,g=data.state.goals[m.goal];if(!g)return '';
    return 'Comeback medal  ·  '+goalPresentation(g).name+' '+number(m.was)+' → '+number(m.now)+' of '+number(g.amount)+'  ·  +1 Harvest';
  }
  function poster(item,data,cheer){
    const el=node('div',null,'h27-poster'),c=node('canvas');c.width=720;c.height=430;
    const p=c.getContext('2d'),last=data.trail.at(-1),before=data.trail.at(-2)?.board;
    const [kind,a,b]=item.run.actions.at(-1);
    const g=p.createRadialGradient(360,145,4,360,145,400);g.addColorStop(0,'#a26930');g.addColorStop(.63,'#353148');g.addColorStop(1,'#191b33');p.fillStyle=g;p.fillRect(0,0,720,430);
    for(let j=0;j<64;j++){
      const x=10+j*107%700,y=8+j*j*29%405;
      p.fillStyle='#ffffdb99';p.fillRect(x,y,j%4+1,j%4+1);
    }
    title(p,'★'.repeat(item.stars),360,57,70,450,'#ffde65');
    if(kind==='swap'){
      p.drawImage(FruitArt.sprite(engine.color(before[a]),220),93,90,204,204);
      p.drawImage(FruitArt.sprite(engine.color(before[b]),220),423,90,204,204);
      title(p,'⇄',360,186,92,125);
    }else p.drawImage(FruitArt.sprite(item.hero,240),252,73,216,216);
    title(p,cheer,360,316,46,668);
    title(p,'Level '+number(item.run.id)+'   ·   '+last.label+'   ·   '+number(item.score)+' pts',360,379,29,665,'#ffe68f');
    c.setAttribute('aria-label',cheer+' '+item.stars+' stars. '+last.label+'. '+number(item.score)+' points.');
    el.append(c,node('strong','+'+number(item.gold)+' gold  ·  '+number(item.reward.silver)+' silver  ·  '+number(item.reward.bars)+' bars'),
      node('span',number(item.reward.diamonds)+' diamonds  ·  '+number(item.reward.smiles)+' smiles'));
    return el;
  }
  function reviewWin(won){
    const rec=$('h27-recap');rec.hidden=true;
    if(!activeRun.full||practice||activeRun.coached)return;
    const msg=$('h27-message'),b=$('h27-review');
    msg.textContent='';b.hidden=!won;$('h27-quiet').replaceChildren();
    if(!won){
      if(album.losses[level.number]?.count===2){
        rec.hidden=false;msg.textContent='Comeback challenge · Win this level without boosts or extra moves to earn one Harvest. Turn off adaptive help for this attempt.';
      }
      return;
    }
    if(!current)return;
    rec.hidden=false;msg.textContent=medalText(win,current);b.onclick=()=>watch(win);
    if(motionOff()||!supplies.sound||album.poster||supplies.options.winFx==='off'){
      $('h27-quiet').append(poster(win,current,window.sunPhrase?.()||'Wonderful harvest!'));
    }
    const run=activeRun;
    if(level.number===10000&&fullFX()&&crown.film!=='off'&&supplies.options.ceremony==='full'&&supplies.options.winFx!=='off'){
      filmTimer=setTimeout(()=>{
        if($('result').open&&activeRun===run&&!ui.open&&!document.hidden&&!motionOff())journey();
      },album.lead?6700:3700);
    }
  }
  function museum(){
    open('cup');const total=album.chapters.filter(Boolean).length;
    box.innerHTML=`<section class="h27-banner"><small>CHAPTER COLLECTION</small><h3>${total} of 10 trophies</h3>
    <p>Each chapter keeps your best star result, then the highest score. Win a campaign level here to record its moves.</p>
    <button id="h27-film" ${total?'':'disabled'}>Play my journey</button></section>
    <p>${number(album.medals.length)} comeback medals · Win without help after two losses to earn one Harvest per level.</p>`;
    if(album.last){
      const b=node('button','Last win   ·   Level '+number(album.last.run.id)+'   ›','h27-wide');b.id='h27-recent';b.onclick=()=>watch(album.last);box.append(b);
    }
    album.chapters.forEach((item,i)=>{
      const b=node('button',null,'h27-trophy');b.id='h27-chapter-'+i;
      const icon=node('div');icon.append(fruit(item?.hero??i));
      const text=node('div');text.append(node('small','CHAPTER '+(i+1)),node('strong',regions[i]),node('span',item?'Level '+number(item.run.id)+'  ·  '+number(item.score)+' pts':'Levels '+number(i*1000+1)+'–'+number(i*1000+1000)));
      b.append(icon,text,node('b',item?'★'.repeat(item.stars):'—'));b.disabled=!item;b.onclick=()=>watch(item);box.append(b);
    });
    $('h27-film').onclick=journey;
  }
  function watch(item){
    open('cup');const data=verify(item);
    if(!data){box.append(node('p','This saved board cannot be replayed with this version.'));return;}
    const talentNames=[...data.review.talents].map(id=>nutrition.talents[Math.floor(id/2)].modes[id%2].name);
    box.innerHTML=`<div class="h27-row"><button id="h27-return">‹ All trophies</button><button id="h27-card">Quiet poster</button></div>
      <div id="h27-display"><canvas id="h27-replay" width="630" height="825"></canvas></div>
      <div class="h27-row"><button id="h27-prev">‹ Move</button><button id="h27-play">Play all</button><button id="h27-next">Move ›</button></div>
      <h3>Level ${number(item.run.id)} · ${'★'.repeat(item.stars)}</h3>
      <p>Score ${number(item.score)} · Best ${number(Math.max(item.score,journal.scores[item.run.id]||0))}</p>
      <p>Talents · ${talentNames.join(' · ')||'No fruit talents used'}</p>`;
    if(item.medal)box.append(node('strong',medalText(item,data)));
    const c=$('h27-replay'),p=c.getContext('2d'),end=data.trail.length-1;
    const prev=$('h27-prev'),next=$('h27-next'),play=$('h27-play'),btn=$('h27-card');
    $('h27-return').onclick=museum;
    let k=end,playing=false,still=false;
    function show(j,t=0){
      k=j;prev.disabled=k<=1;next.disabled=k>=end;
      c.setAttribute('aria-label',data.trail[k].label+' · '+number(data.trail[k].score)+' points');
      paintReplay(p,t,c.width,c.height,data,item,k);
    }
    function pause(){
      stop();playing=still=false;play.textContent='Play all';btn.textContent='Quiet poster';
      $('h27-display').replaceChildren(c);
    }
    prev.onclick=()=>{pause();show(Math.max(1,k-1));};next.onclick=()=>{pause();show(Math.min(end,k+1));};
    btn.onclick=()=>{
      if(still){pause();return;}
      pause();still=true;btn.textContent='Back to replay';
      $('h27-display').replaceChildren(poster(item,data,'Wonderful harvest!'));
    };
    play.onclick=()=>{
      if(playing){pause();return;}
      pause();playing=true;play.textContent='Pause';
      const t0=performance.now();
      function loop(now){
        const u=(now-t0)/1250;
        if(u>=end){pause();show(end,1);return;}
        show(Math.floor(u)+1,motionOff()?0:u%1);
        frame=requestAnimationFrame(loop);
      }
      frame=requestAnimationFrame(loop);
    };
    show(end);
  }
  function journey(){
    open('cup');
    const items=album.chapters.filter(Boolean).map(item=>({item,data:verify(item)})).filter(v=>v.data);
    if(!items.length){museum();return;}
    box.innerHTML=`<h3 id="h27-name"></h3><div id="h27-moment"></div><button class="h27-wide" id="h27-end">Back to trophies</button>
      <p>Choose a final recording in Praise voices. It plays on this device when sound and spoken praise are on.</p>`;
    $('h27-end').onclick=museum;
    let n=-1;const t0=performance.now();
    function loop(now){
      const j=Math.floor((now-t0)/2700);
      if(j!==n){
        n=j;
        if(j>=items.length){
          $('h27-name').textContent=items.length===10?'All ten chapters':'Your journey so far';
          window.voiceEnding27?.();return;
        }
        const {item,data}=items[j],i=api.chapter(item.run.id);
        $('h27-name').textContent=(j+1)+' / '+items.length+'   ·   '+regions[i];
        $('h27-moment').replaceChildren(poster(item,data,regions[i]));
        if(!motionOff())$('h27-moment').animate([{opacity:.4,transform:'scale(.94)'},{opacity:1,transform:'scale(1)'}],{duration:410});
        if(supplies.sound&&album.theme)OrchardAudio.starTheme(i,0,true);
      }
      frame=requestAnimationFrame(loop);
    }
    loop(t0);
  }
  function showtime(){
    open('fx');box.innerHTML=`<section class="h27-banner"><small>SHOWTIME</small><h3>Winning move</h3>
      <p>With a full celebration, see the final move and its cascades for three seconds before the fruit and stars arrive.</p></section>`;
    for(const [k,name] of [['lead','Winning move replay'],['trails','Two-fruit fusion trails'],['theme','Chapter music'],['adaptive','Smooth celebrations'],['poster','Always show the quiet poster']]){
      const l=node('label',name),el=node('input');el.id='h27-'+k;el.type='checkbox';el.checked=album[k];el.onchange=()=>{album[k]=el.checked;persistSupplies();};
      l.append(el);box.append(l);
    }
    const l=node('label','Star vibration'),el=node('select');el.id='h27-pulse';
    for(const s of ['Off','Light','Standard','Strong'])el.add(new Option(s));
    el.selectedIndex=album.pulse;el.onchange=()=>{album.pulse=el.selectedIndex;persistSupplies();star(2,3,1);};
    l.append(el);box.append(l);
    box.append(node('p','Music and vibration follow the main sound and haptic controls. Smooth mode adjusts background particles to recent frame times. Quiet posters also appear with sound or motion off.'));
    const b=node('button','Preview chapter stars','h27-wide'),themes=node('select'),theme=node('label','Chapter');
    regions.forEach(s=>themes.add(new Option(s)));theme.append(themes);box.append(theme,b);
    b.onclick=async()=>{
      const seq=++tick;
      for(let i=0;i<3&&seq===tick;i++){star(i,3,themes.selectedIndex*1000+1);b.textContent='★'.repeat(i+1);await delay(390);}
      if(seq===tick)b.textContent='Preview chapter stars';
    };
  }
  function parade(country,own,rows){
    open('cup');const groups=[...new Set(rows.map(r=>r.country).filter(Boolean))];
    box.innerHTML='<h3>Country parade</h3><p>The four highest verified scores in this week’s division fill the basket.</p>';
    if(!groups.length){box.append(node('p','No country entries saved for this week. Connect in World Cup to check the standings.'));return;}
    const sel=node('select'),l=node('label','Country'),basket=node('div');
    groups.forEach(c=>sel.add(new Option(country(c),c)));if(groups.includes(own))sel.value=own;
    l.append(sel);box.append(l,basket);
    function draw(){
      const all=rows.filter(r=>r.country===sel.value),leaders=all.slice(0,4),total=leaders.reduce((s,x)=>s+x.score,0);
      basket.replaceChildren();
      const pic=node('canvas');pic.width=660;pic.height=440;pic.id='h27-basket';basket.append(pic);
      const p=pic.getContext('2d');
      leaders.forEach((r,i)=>basket.append(node('p',(i+1)+'   ·   '+r.tag+'   ·   '+number(r.score)+' points')));
      basket.append(node('strong','Thank you to all '+all.length+' players'),node('p',all.map(r=>r.tag).join(' · ')));
      const from=performance.now();
      function drawFruit(now){
        if(!pic.isConnected)return;
        const t=motionOff()?1:Math.min(1,(now-from)/3500);
        p.clearRect(0,0,660,440);let count=0;
        leaders.forEach((r,i)=>{
          const x=660*(i+.5)/leaders.length;
          title(p,'#'+(i+1),x,26,23,125);
          const n=Math.max(1,Math.round(28*r.score/Math.max(1,total)));
          for(let j=0;j<n;j++){
            const u=Math.max(0,Math.min(1,t*2.15-i*.23-.43*j/n));
            const slot=i*7+j;
            const x1=x+(215+slot*83%234-x)*u,y=82+u*u*(215-(slot*19%67));
            p.drawImage(small((i*3+j)%15),x1-35,y-34,70,70);
            if(u>=1)count+=r.score/n;
          }
        });
        const g=p.createLinearGradient(163,0,472,0);g.addColorStop(0,'#9c4e21');g.addColorStop(.48,'#ffca69');g.addColorStop(1,'#af5c22');
        p.fillStyle=g;p.beginPath();p.moveTo(152,281);p.lineTo(508,281);p.lineTo(462,373);p.lineTo(198,373);p.fill();
        p.strokeStyle='#68350f66';p.lineWidth=5;
        for(let y=295;y<373;y+=16){p.beginPath();p.moveTo(154+(y-281)/2,y);p.lineTo(506-(y-281)/2,y);p.stroke();}
        title(p,country(sel.value)+'   ·   '+number(t===1?total:Math.round(count)),330,410,30,630,'#ffdb7c');
        if(t<1)frame=requestAnimationFrame(drawFruit);
      }
      drawFruit(from);
    }
    sel.onchange=draw;draw();
  }
  $('h27-close').onclick=()=>ui.close();ui.onclose=stop;
  $('h27-fruit').onclick=$('h27-open').onclick=()=>fruitView(selectedId);
  $('h27-cup').onclick=$('h27-museum').onclick=museum;
  $('h27-fx').onclick=$('h27-stage').onclick=showtime;
  window.harvest27={skin,swap,sample,budget,star,flesh,parade,start,settle,review:reviewWin,canReplay:()=>!!(album.lead&&current),paintReplay};
})();
