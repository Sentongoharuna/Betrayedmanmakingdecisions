'use strict';
(()=>{
  const g=supplies.grove;
  const on=()=>particlesOn()&&!document.body.classList.contains('valley-lowflash');
  window.comboScoreMode=()=>g.music;
  const juice=['#ff1e46','#ffae08','#fd5167','#ba38bc','#5257ea','#ff7c4c','#ff2945','#b0d834','#ffbc0d','#ff9211','#f9c321','#ffd950','#ff7041','#9cb936','#ff8c0d'];
  const cut=[.42,.76,-.72,.1,-.86,.19,1.27,-.52,.02,-.44,.68,1.14,.23,-.73,.05];
  const skin=new Map(),inside=new Map();
  window.clearCutCache=()=>{inside.clear();skin.clear();};
  function pair(id){
    if(!skin.has(id)){
      skin.set(id,FruitArt.sprite(id,220));inside.set(id,FruitArt.interior(id));
    }
    return [skin.get(id),inside.get(id)];
  }
  function effect(parent){
    const c=document.createElement('canvas');c.className='su-fx';c.setAttribute('aria-hidden','true');
    parent.append(c);const r=parent.getBoundingClientRect();
    const ratio=Math.min(2,window.devicePixelRatio||1),ctx=c.getContext('2d');
    c.width=Math.max(1,Math.ceil(r.width*ratio));c.height=Math.max(1,Math.ceil(r.height*ratio));
    ctx.scale(ratio,ratio);
    return {c,ctx,r};
  }
  function paintHalf(ctx,id,w,t,j){
    const [outer,flesh]=pair(id);
    ctx.save();ctx.rotate(cut[id]);ctx.translate(j*w*.62*t,w*(1.65*t*t-t*1.24));ctx.rotate(j*t*.94);
    ctx.save();ctx.beginPath();ctx.rect(j<0?-w:0,-w,w,w*2);ctx.clip();
    ctx.rotate(-cut[id]);ctx.drawImage(outer,-w*.5,-w*.5,w,w);
    ctx.restore();
    const face=Math.min(1,t*4),size=w*.81;
    ctx.scale(.08+face*.66,1);
    if(window.harvest27)window.harvest27.flesh(ctx,id,flesh,size,t);else ctx.drawImage(flesh,-size/2,-size/2,size,size);
    ctx.restore();
  }
  function burst(parent,id,x,y,w,obstacles,speed,preview=false){
    if(!on()||g.sprays[id]==='off'||!parent.offsetWidth)return;
    if(!preview&&parent.querySelectorAll('.su-fx').length>=2)return;
    const {c,ctx,r}=effect(parent),t0=performance.now(),colour=juice[id];
    const density=window.sunDensity?.()??1;
    const pulp=window.sunPulp?.(id,w,density);
    const drops=Array.from({length:Math.ceil((15+id%5)*density)},(_,j)=>{
      const angle=j*2.4+id*.32,v=w*(1.62+(j%5)*.53);
      return {x,y,vx:v*Math.cos(angle),vy:v*Math.sin(angle)-w*.73,size:w*(.027+(j%4)*.015),hit:false};
    });
    const duration=(preview?1270:650)*Math.min(speed,1.65)*pace()*({short:.66,medium:1,long:1.4}[g.speed]);
    let prior=0;
    function loop(now){
      const t=Math.max(0,Math.min(1,(now-t0)/duration)),dt=Math.min(.065,t-prior);
      prior=t;
      if(t>=1||!c.isConnected||document.hidden||!on()){c.remove();return;}
      ctx.clearRect(0,0,r.width,r.height);
      ctx.globalAlpha=Math.min(1,(1-t)*2.4);
      if(g.sprays[id]!=='splash'){
        ctx.save();ctx.translate(x,y);
        for(const j of [-1,1])paintHalf(ctx,id,w,t,j);
        ctx.restore();
      }
      if(g.sprays[id]!=='slice'){
        pulp?.(ctx,x,y,t);
        ctx.lineCap='round';
        for(const d of drops){
          if(d.fixed){
            const u=Math.min(1,(t-d.hitTime)*3),v=d.size*(1-u*.47);
            const ly=d.y+w*.38*u*u;
            ctx.strokeStyle=colour+'9d';ctx.lineWidth=v;ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x,ly);ctx.stroke();
            ctx.fillStyle=colour;ctx.beginPath();ctx.ellipse(d.x,ly,v,v*1.42,0,0,7);ctx.fill();
            ctx.fillStyle='#fffadd';ctx.beginPath();ctx.arc(d.x-v*.32,ly-v*.3,v*.4,0,7);ctx.fill();
            continue;
          }
          const ox=d.x,oy=d.y;d.vy+=w*5.1*dt;d.x+=dt*d.vx;d.y+=dt*d.vy;
          if(!d.hit)for(const b of obstacles){
            const dx=d.x-b.x,dy=d.y-b.y,len=Math.hypot(dx,dy);
            if(len<.4*w+d.size&&len>.0001){
              const nx=dx/len,ny=dy/len,dot=d.vx*nx+d.vy*ny;
              if(dot>=0)continue;
              d.vx=(d.vx-1.75*dot*nx)*.64;d.vy=(d.vy-1.75*dot*ny)*.64;
              d.hit=true;d.fixed=g.crown.dew==='cling'&&d.size>.04*w;d.hitTime=t;
              if(!b.tapped){
                b.tapped=true;
                b.el.animate?.([{translate:'0 0'},{translate:(-nx*w*.086)+'px '+(-ny*w*.086)+'px'},{translate:'0 0'}],{duration:190});
              }
              break;
            }
          }
          const size=d.size*(1-t*.5);
          ctx.strokeStyle=colour;ctx.lineWidth=size*1.93;ctx.beginPath();
          ctx.moveTo(ox,oy);ctx.lineTo(d.x,d.y);ctx.stroke();
          ctx.fillStyle='#fffad3';ctx.beginPath();ctx.arc(d.x-size*.23,d.y-size*.3,size*.41,0,7);ctx.fill();
        }
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }
  function pouring(origin,id){
    const target=$('su-glass-icon');if(g.glass!=='full'||!target.offsetWidth||!on()||document.querySelector('.su-stream'))return;
    const dest=target.getBoundingClientRect(),x1=origin.left+origin.width*.5,y1=origin.top+origin.height*.5,x2=dest.left+dest.width*.5,y2=dest.top+8;
    if(y2<0||y2>innerHeight)return;
    const layer=document.createElement('div');layer.className='su-stream';document.body.append(layer);
    const {c,ctx,r}=effect(layer),t0=performance.now();
    const point=u=>[x1+(x2-x1)*u+Math.min(100,innerWidth*.19)*Math.sin(u*Math.PI),y1+(y2-y1)*u-55*Math.sin(Math.PI*u)];
    function draw(now){
      const t=(now-t0)/630;if(t>=1||document.hidden||!on()||finished||!target.offsetWidth){layer.remove();return;}
      ctx.clearRect(0,0,r.width,r.height);ctx.lineCap='round';
      for(let i=0;i<16;i++){
        const u=t*1.63-i*.038;if(u>1||u<0)continue;
        const [x,y]=point(u),[x0,y0]=point(Math.min(1,u+.038));
        ctx.lineWidth=1+7*(1-i/16);ctx.strokeStyle=juice[id];
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x0,y0);ctx.stroke();
        ctx.strokeStyle='#fffc';ctx.lineWidth=1;ctx.stroke();
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }
  function audio(id,cell,beat,power){
    const pos=cell==null?0:window.gardenPan?.([cell])??0;
    OrchardAudio.layer(id,pos*(g.wide==='wide'?2.05:1),beat,power,g.wide==='off'?0:(g.gain[id]-1)/100,g.music);
  }
  window.groveSplash=(frame,beat,speed)=>{
    if(!frame.removed.length)return;
    const hit=frame.removed[Math.floor(frame.removed.length*.5)],id=engine.color(frame.board[hit]);
    if(!nutrition.fruits[id])return;
    audio(id,hit,beat,frame.blasts.length);
    if(!on()||g.sprays[id]==='off'||window.summitSlices?.()==='off'||(window.summitSlices?.()==='power'&&!frame.blasts.length))return;
    const layer=$('effects'),rect=layer.getBoundingClientRect(),tile=cells[hit].getBoundingClientRect();
    const nearby=[];
    for(const d of [-9,-8,-7,-1,1,7,8,9]){
      const n=hit+d;
      if(!cells[n]||Math.abs(n%8-hit%8)>1||frame.removed.includes(n)||frame.board[n]===engine.VOID)continue;
      const el=cells[n].firstElementChild,b=el.getBoundingClientRect();
      nearby.push({x:b.left+b.width*.5-rect.left,y:b.top+b.height*.5-rect.top,el});
    }
    burst(layer,id,tile.left+tile.width*.5-rect.left,tile.top+tile.height*.5-rect.top,tile.width,nearby,speed);
    if(beat===1||beat%3===0)pouring(tile,id);
  };
  // Isolate the foliage and berries from the atlas; animate them about their attachment points.
  function flutter(el,id,wait){
    if(!on()||!el?.animate||g.sprays[id]==='off'||el.querySelector('.su-piece'))return;
    const clips=id===8?['polygon(7% 0,92% 0,90% 34%,70% 40%,49% 45%,32% 39%,8% 35%)']:
      ['circle(12% at 30% 55%)','circle(12% at 58% 39%)','circle(12% at 49% 76%)','circle(11% at 77% 53%)'];
    clips.forEach((clip,j)=>{
      const part=fruit(id);part.classList.add('su-piece');el.append(part);
      part.style.clipPath=clip;part.style.transformOrigin=id===8?'50% 42%':'48% 30%';
      const unit=id===8?12:4,anim=part.animate([{transform:'none'},{transform:'rotate('+unit+'deg)'},{transform:'rotate(-'+unit*.63+'deg)'},{transform:'rotate('+unit*.25+'deg)'},{transform:'none'}],{duration:530+25*j,delay:wait+j*41,easing:'ease-out'});
      anim.onfinish=anim.oncancel=()=>part.remove();
    });
  }
  window.groveDrop=frame=>{
    if(!on())return;let i=0;
    for(const [to] of frame.moved){
      const id=engine.color(frame.board[to]);
      if((id===7||id===8)&&cells[to]){flutter(cells[to].firstElementChild,id,95);if(++i===3)break;}
    }
  };
  window.demoJuice=id=>{
    const host=$('su-sample');host.querySelectorAll('canvas').forEach(c=>c.remove());
    if([7,8].includes(id))flutter($('su-icon').firstElementChild,id,0);
    audio(id,null,3,true);
    burst(host,id,host.offsetWidth/2,host.offsetHeight/2,Math.min(116,host.offsetHeight*.68),[],1,true);
    $('su-status').textContent=!on()?'Animations are off for these device settings.':!supplies.sound?'Turn on sound effects in Home to hear this fruit.':'Preview · '+Pearl.names[id];
  };
  window.groveFinale=prize=>{
    if(!on()||supplies.options.ceremony==='instant'||supplies.options.winFx==='off')return;
    const mark=$('result-mark'),s=$('result-sparks'),len=supplies.options.winFx==='soft'?8:22;
    for(let i=0;i<len;i++){
      const dot=document.createElement('i');dot.className='su-star';s.append(dot);
      const a=i*2.4,r=65+(i*17)%95;
      dot.style.top=(mark.offsetTop+mark.offsetHeight/2)+'px';
      dot.style.background=i%3===0?'#fffad0':i%3===1?'#ffd44b':'#dffca2';
      const anim=dot.animate([{opacity:0,transform:'scale(.1)'},{opacity:1,offset:.24},{opacity:1,offset:.64},{transform:'translate('+Math.cos(a)*r+'px,'+(Math.sin(a)*r+42)+'px) rotate(285deg) scale(.48)',opacity:0}],{duration:740+i%6*80,delay:16*i,easing:'cubic-bezier(.15,.72,.34,1)'});
      anim.onfinish=anim.oncancel=()=>dot.remove();
    }
    if(prize?.perfect)mark.querySelector('.su-golden')?.animate([{transform:'scale(.55) rotate(-42deg)'},{transform:'scale(1.25) rotate(9deg)'},{transform:'scale(1)'}],{duration:800,easing:'ease-out'});
  };
})();
