'use strict';
(()=>{
  const c=supplies.grove.crown,tau=2*Math.PI;
  const tone=['#ec2142','#ff9c09','#fc696a','#ffad45','#9fb854','#ff9832','#fa2740','#acd532','#ffbf14','#fc9804','#ffbf16','#ffd442','#ff6824','#abd648','#ff8200'];
  const rind=['#b30924','#e88809','#96b924','#732461','#3b4498','#de5727','#218238','#7aa01a','#ba720d','#71225a','#869918','#eaa516','#d7730e','#385821','#f87000'];
  const seeds=[0,0,26,1,10,1,10,2,0,48,7,5,46,1,0];
  const seedColour=['#ffe9a4','#ffe26c','#fff6bd','#973916','#563456','#9b481f','#261826','#886530','#fff09a','#361d32','#db751d','#91471c','#241729','#873b1c','#ffe998'];
  function oval(p,x,y,r,s,a,fill){p.fillStyle=fill;p.beginPath();p.ellipse(x,y,r,s,a,0,tau);p.fill();}
  function ramp(p,x,y,r,stops){
    const f=p.createRadialGradient(x,y,.1,x,y,r);
    stops.forEach((s,i)=>f.addColorStop(i/(stops.length-1),s));return f;
  }
  // An optical cut surface. Radial fibres, membrane, pith and seeds are separate
  // layers so highlights follow the flesh instead of brightening the whole sprite.
  window.sunFlesh=(p,id)=>{
    p.save();p.translate(50,50);p.shadowColor='transparent';
    p.scale([1,6,11,12,13].includes(id)?.84:1,id===6?.83:1);
    const radius=id===11?34:42,hue=tone[id],high=c.inside[id]===2;
    oval(p,0,1,radius+3,radius+3,0,rind[id]);
    oval(p,0,0,radius+1,radius+1,0,'#fff1ae');
    const r=radius-([6,9,14].includes(id)?4:1);
    oval(p,0,0,r,r,0,ramp(p,-6,-9,r*1.38,['#fffda2',hue,hue,rind[id]]));
    p.save();p.beginPath();p.arc(0,0,r,0,tau);p.clip();
    for(let j=0;j<(high?460:100);j++){
      const a=j*2.399963,b=r*Math.sqrt((j*83%467)/467);
      oval(p,b*Math.sin(a),b*Math.cos(a),.2+j%4*.093,Math.min(7,.6+(j%9)*.42),-a,j%3?'#fffabe33':'#99270118');
    }
    if(id===14||id===8||id===0||id===11){
      const count=id===14?10:id===8?24:id===0?13:5;
      for(let j=0;j<count;j++){
        p.rotate(tau/count);
        p.beginPath();p.moveTo(0,0);p.quadraticCurveTo(1.8,-r*.64,0,-r);
        p.strokeStyle=id===14||id===11?'#fff7ce':'#fff7c16d';p.lineWidth=id===14?1.14:.72;p.stroke();
      }
    }
    if([0,8,14].includes(id))oval(p,0,0,id===0?8:10,id===0?26:10,0,ramp(p,-1,0,14,['#fffecd','#ffeb9544']));
    if(id===10)for(let i=0;i<9;i++){p.rotate(tau/9);oval(p,1,-22,7,13,.06,ramp(p,0,-26,12,['#fff9a2','#ffbf16','#d77509']));}
    const n=seeds[id];
    if(id===12)oval(p,0,1,17,29,0,'#efaa58');
    for(let j=0;j<n;j++){
      const a=2.399963*j,b=Math.sqrt((j+.4)/n)*([9,6].includes(id)?r*.94:r*.59);
      const x=n===1?0:b*Math.cos(a)*(id===12?.61:1),y=n===1?3:b*Math.sin(a)*(id===12?1.08:1);
      const z=n===1?(id===13?20:12):id===9?2.46:id===6?2.1:id===12?2.9:id===2?1.44:2;
      if(id===9)oval(p,x,y,z*1.82,z*2.4,a,'#fff385b3');
      oval(p,x,y,z,z*(id===13?1.02:1.29),a,ramp(p,x-z*.22,y-z*.5,z*1.44,[n===1?'#e59b54':'#ffe7a6',seedColour[id],seedColour[id]]));
      oval(p,x-z*.3,y-z*.45,z*.22,z*.32,a,'#ffffe592');
    }
    if(c.light==='glow'){
      p.globalCompositeOperation='screen';
      oval(p,0,0,r,r,0,ramp(p,0,1,r,['#ffde4600','#ffde4606','#ffde4615','#fff795a5']));
      oval(p,-12,-21,18,5,-.45,'#ffefbc50');
      for(let j=0;j<25;j++)oval(p,(j*19%45)-28,(j*7%23)-27,.38+j%3*.2,.45,-.45,'#fffcebca');
    }
    p.restore();p.restore();
  };
  window.sunPulp=(id,w,density)=>{
    if(c.pulp==='off')return null;
    const count=Math.ceil((c.pulp==='full'?25:9)*density);
    return (p,x,y,t)=>{
      for(let i=0;i<count;i++){
        const a=i*2.4+id,seed=seeds[id]>1&&i%3===0, fibre=!seed&&i%2;
        const dist=(1.17+i%8*.29)*w*t;
        const dx=x+dist*Math.cos(a),dy=y+dist*Math.sin(a)+w*t*(t*3.1-1.08);
        const z=w*(seed?.022:fibre?.009:.034)*(1-t*.59);
        oval(p,dx,dy,z,z*(seed?1.5:fibre?6:1.34),a+t*(i%5),seed?seedColour[id]:fibre?'#ffebaa':tone[id]);
        oval(p,dx-z*.28,dy-z*.49,z*.43,z*.28,a,'#ffffca');
      }
    };
  };
  function layer(host,ms,draw,done){
    const el=document.createElement('canvas');el.className='sb-fx';el.setAttribute('aria-hidden','true');host.append(el);
    const w=innerWidth,h=innerHeight,scale=Math.min(devicePixelRatio||1,window.sunDensity()<.5?1:2);
    el.width=Math.round(w*scale);el.height=Math.round(h*scale);
    const p=el.getContext('2d');p.scale(scale,scale);
    const from=performance.now();
    function frame(now){
      window.harvest27?.sample(now);
      const t=Math.min(1,Math.max(0,(now-from)/ms));
      if(t>=1||!el.isConnected||document.hidden||!host.open||motionOff()||innerWidth!==w||innerHeight!==h){
        const active=el.isConnected;el.remove();if(active)done?.();return;
      }
      p.clearRect(0,0,w,h);p.save();draw(p,t,w,h);p.restore();requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);return el;
  }
  function type(p,title,x,y,size,width,color='#fff3ca'){
    p.font='900 '+size+'px system-ui,sans-serif';p.textAlign='center';p.textBaseline='middle';
    p.fillStyle='#301232';p.fillText(title,x,y+2,width);p.fillStyle=color;p.fillText(title,x,y,width);
  }
  function gold(p,x,y,r,t){
    p.save();p.translate(x,y);p.rotate(.31*Math.sin(5*t));
    const b=Math.abs(Math.cos(t*13.6)),q=r*Math.max(.09,b),d=r*.28*Math.sqrt(1-b*b);
    const card=window.prizeShow?.mint.card;
    if(card){
      const mint=window.prizeShow.mint;
      mint.halo(p,1,r*2.32,t*8);
      mint.spin(p,true,r*2.32,t*9.3);
      mint.halo(p,1,r*2.32,t*8,true);
      p.restore();return;
    }
    for(let i=5;i>0;i--)oval(p,i/5*d,0,q,r,0,i%2?'#ffbd25':'#9e4800');
    const shade=p.createLinearGradient(-q,-r,q,r);
    ['#fff782','#fb9a11','#fff184','#dc660a','#ffda45'].forEach((col,j)=>shade.addColorStop(j/4,col));
    oval(p,0,0,q,r,0,shade);oval(p,0,0,q*.81,r*.81,0,'#9e4707');oval(p,0,.04*r,q*.76,r*.76,0,shade);
    p.scale(q/r,1);p.fillStyle='#fff9ae';p.beginPath();
    for(let j=0;j<=10;j++){const a=j*Math.PI/5,z=(j%2?.26:.61)*r;p.lineTo(z*Math.sin(a),-z*Math.cos(a));}
    p.fill();p.restore();
  }
  const allowed=()=>particlesOn()&&!document.body.classList.contains('valley-lowflash');
  function fireworks(p,x,y,hue,t,size,i){
    if(t<=0||t>=1||c.fire==='off')return;
    p.save();p.globalAlpha*=Math.min(1,3-3*t);
    const count=Math.ceil(35*window.sunDensity());
    for(let j=0;j<count;j++){
      const a=tau*j/count+i,dist=size*(.58+(j*17%19)*.024);
      const point=v=>[x+Math.cos(a)*dist*v*(2-v),y+Math.sin(a)*dist*v*(2-v)+size*.48*v*v];
      const [dx,dy]=point(t),[bx,by]=point(Math.max(0,t-.12));
      p.beginPath();p.lineCap='round';p.lineWidth=2.6-1.7*t;p.moveTo(bx,by);p.lineTo(dx,dy);
      p.strokeStyle=j%3===0?'#fff9b4':c.fire==='gold'?'#ffb01e':hue;p.stroke();
      oval(p,dx,dy,1.68,1.68,0,'#fff9e1');
    }
    p.restore();
  }
  // Cut-gold stars share the exact rating shown on the results card.
  function star(p,x,y,r,turn){
    p.save();p.translate(x,y);p.rotate(turn);
    const vertex=j=>{const a=j*Math.PI/5,q=j%2?r*.5:r;return [q*Math.sin(a),-q*Math.cos(a)];};
    const rim=(dy,fill)=>{
      p.beginPath();for(let j=0;j<10;j++){const [dx,b]=vertex(j);p.lineTo(dx,b+dy);}
      p.closePath();p.fillStyle=fill;p.fill();
    };
    rim(r*.16,'#7b300d');rim(r*.09,'#e47814');rim(0,'#ffec85');
    p.scale(.91,.91);
    const facets=['#fffde1','#fcb01f','#fff15a','#ed8c11','#ffda49','#d9780a','#ffed78','#ffad23','#fffab3','#ffe244'];
    for(let j=0;j<10;j++){
      p.beginPath();p.moveTo(0,0);p.lineTo(...vertex(j));p.lineTo(...vertex(j+1));
      p.fillStyle=facets[j];p.fill();
    }
    p.restore();
  }
  function ring(p,x,y,d,t,goldHue){
    p.save();p.translate(x,y);
    const band=p.createLinearGradient(-d,-d,d,d);
    ['#da8925','#fff7bd','#eca239','#fff3a3','#a44c11'].forEach((a,i)=>band.addColorStop(i/4,a));
    p.lineCap='round';p.strokeStyle=band;
    for(const side of [-1,1]){
      p.save();p.scale(side,1);
      p.beginPath();p.arc(0,0,d*.622,-1.04,.99);p.lineWidth=d*.01;p.stroke();
      for(let j=0;j<10;j++){
        const a=.93-j*.194,dist=d*.667;
        oval(p,dist*Math.cos(a),dist*Math.sin(a),d*(.041-j*.0014),d*.013,a-1,band);
      }
      const a=.86-1.84*t;
      oval(p,d*.622*Math.cos(a),d*.622*Math.sin(a),d*.016,d*.016,0,goldHue);
      p.restore();
    }
    p.restore();
  }
  // Bake specular highlights into an alpha mask once per ceremony.
  function highlight(canvas){
    const mask=document.createElement('canvas');mask.width=mask.height=canvas.width;
    const p=mask.getContext('2d');p.drawImage(canvas,0,0);p.globalCompositeOperation='source-in';
    const n=mask.width,g=p.createLinearGradient(0,0,n,n*.55);
    ['#fff5b000','#fffce211','#fffde0a8','#fffddc00','#ffcc5b00','#ffca6550'].forEach((a,i)=>g.addColorStop([0,.17,.29,.36,.72,1][i],a));
    p.fillStyle=g;p.fillRect(0,0,n,n);
    return mask;
  }
  let offset=0;
  window.sunFilm=(host,id,num,milestone=false,preview=false,arr=[],stars=3)=>{
    const on=allowed()&&(preview||supplies.options.ceremony==='full'&&supplies.options.winFx!=='off');
    offset=0;
    if(!on){if(preview)$('sb-heat').textContent='Enable motion and particles in Home and leave economy mode to see a preview.';return;}
    const big=c.film!=='off',soft=supplies.options.winFx==='soft',wide=milestone&&!soft;
    if(!big&&c.fire==='off')return;
    host.querySelectorAll('.sb-film,.sb-skip').forEach(el=>el.remove());
    const duration=soft?940:wide&&big?3500:c.film==='short'?980:1720;
    const lead=big&&!preview&&!soft&&c.film!=='short'&&window.harvest27?.canReplay()?3000:0;
    const ms=duration+lead;
    if(big&&!preview)offset=lead+duration*.56;
    const ids=[...new Set([id,...arr])].slice(0,3);
    const art=ids.map(n=>FruitArt.sprite(n,window.sunDensity()<.5?260:512));
    const glints=art.map(highlight);
    const start=host===uiResult()?$('result-mark').getBoundingClientRect():host.getBoundingClientRect();
    const dest=start.top+start.height/2;
    if(wide&&!preview){buzz([36,48,40,52,78],'rewardPulse');if(supplies.sound)note([392,494,587,784,988,1175]);}
    const skip=document.createElement('button');
    skip.className='sb-skip';skip.textContent=preview?'Close preview':'Skip celebration';
    skip.onclick=()=>{if(preview){host.querySelectorAll('.sb-film,.sb-skip').forEach(el=>el.remove());}else stopFinale();};
    let sounded=0;
    const film=layer(host,ms,(p,t,w,h)=>{
      if(lead&&t*ms<lead){window.harvest27.paintReplay(p,t*ms/lead,w,h);return;}
      t=(t*ms-lead)/duration;
      const x=w/2,y=h*.43,size=Math.min(260,w*.51,h*.266),fade=Math.min(1,t*8,(1-t)*4.5);
      const s=Math.min(1,t*3.4),exit=Math.max(0,(t-.67)/.33)**2;
      p.globalAlpha=fade*(soft?.64:1);
      if(big){
        const sky=p.createRadialGradient(x,y,8,x,y,Math.hypot(x,h*.57));
        sky.addColorStop(0,wide?'#a63b44':'#864225');sky.addColorStop(.58,'#282042');sky.addColorStop(1,'#061725');p.fillStyle=sky;p.fillRect(0,0,w,h);
        p.save();p.translate(x,y);p.rotate(.5*t);
        const glow=ramp(p,0,0,size*1.62,['#ffeb99cd','#ffc34234','#faa34100']);
        p.fillStyle=glow;
        for(let j=0;j<24;j++){p.rotate(tau/24);p.beginPath();p.moveTo(0,0);p.lineTo(size*1.6,-19);p.lineTo(size*1.6,21);p.fill();}
        p.restore();
      }
      if(c.fire!=='off')for(let i=0;i<(wide?9:4);i++){
        const pos=(big?.24:.15)+(i*23%47)*.009;
        fireworks(p,w*(i%2?.83:.17),h*pos,tone[ids[i%ids.length]],(t-i*(wide?.078:.125))*(wide?3.3:1.67),Math.min(w*.32,143),i);
      }
      if(!big)return;
      const z=size*(.42+.58*(1-(1-s)**3)+Math.sin(s*Math.PI)*.12)*(1-.66*exit);
      const center=y+(dest-y)*exit;
      const font=Math.min(35,w*.073,h*.054);
      p.save();p.globalAlpha*=1-exit;
      ring(p,x,y,z,t,'#fff8c6');
      const motes=Math.ceil((wide?52:24)*window.sunDensity());
      for(let j=0;j<motes;j++){
        const a=j*2.4+t*.34,r=z*(.69+(j%11)*.048);
        const dx=x+Math.cos(a)*r,dy=y+Math.sin(a)*r;
        if(Math.abs(dx-x)<z*.49&&Math.abs(dy-y)>z*.63)continue;
        const q=1.28+.93*Math.sin(j*7+t*12);
        oval(p,dx,dy,q,q,0,j%2?'#ffda68':'#fffad7');
      }
      for(let j=0;j<stars;j++){
        const i=j-(stars-1)/2;
        const u=Math.min(1,Math.max(0,(t-.135*j-.04)*6));
        if(!u)continue;
        if(!preview&&j>=sounded&&u>=.62){sounded=j+1;window.harvest27?.star(j,stars,num);}
        const sizeStar=z*(i===0?.148:.112)*(1-(1-u)**3+.19*Math.sin(u*Math.PI));
        star(p,x+i*z*.29,y-z*(.675-.086*Math.abs(i))-(1-u)*z*.34,sizeStar,i*.21+(u-1)*.9);
      }
      p.restore();
      for(const i of [-1,1,0]){
        const ix=i===-1?1:i===1?2:0;
        if(!art[ix])continue;
        const swing=Math.sin(t*Math.PI*2);
        p.save();p.translate(x+i*z*(.485+.025*swing),center+(i?z*.163:-z*.008*swing));
        p.rotate(i*(.35+.08*Math.sin(t*8))+.22*(s-1)-swing*.046);
        const d=i?z*.52:z*(art.length===1?1.08:.98);
        p.shadowBlur=16;p.shadowColor='#1b0d24af';p.shadowOffsetY=8;
        p.drawImage(art[ix],-d/2,-d/2,d,d);
        p.shadowColor='transparent';p.globalAlpha*=.23+.58*Math.sin(t*Math.PI);
        p.drawImage(glints[ix],-d/2,-d/2,d,d);p.restore();
      }
      const caption=wide?(num===10000?'All 10,000 levels!':number(num)+' levels cleared!'):praiseText();
      type(p,wide?'SUNBURST   /   '+String(num/1000).padStart(2,'0')+' OF 10':namesFor(id).toUpperCase(),x,y-size*.99,font*.62,w*.84,'#ffdb68');
      type(p,caption,x,y+size*.78,font,w*.89);
      type(p,preview?'Milestone preview':wide?'Crown '+Math.floor(num/1000)+'  •  '+namesFor(id):'Level '+number(num)+'  •  '+number(state.score)+' points',x,y+size*.78+font*1.34,font*.59,w*.83,'#ffdd90');
      if(wide){
        for(let j=0;j<14;j++){
          const side=j%2?.895:.105;
          gold(p,(side+.072*Math.sin(j*1.76+t*8))*w,((t*1.6+j*.37)%1)*h,7+j%5,t*2+j);
        }
      }
    },()=>skip.remove());
    if(lead)film.dataset.replay='yes';
    film.classList.add('sb-film');
    if(big){
      host.append(skip);
      film.style.pointerEvents='auto';
      film.onclick=skip.onclick;
    }
  };
  function namesFor(i){return Pearl.names[i]||'Fruit Rush';}
  function praiseText(){const line=window.sunPhrase?.()||'Beautiful match!';return supplies.options.language==='lg'?(praiseLuganda[line]||'Okoze bulungi!'):line;}
  function uiResult(){return $('result');}
  window.sunCoins=(amount,prior)=>{
    if(c.coin!=='spin'||!allowed())return false;
    const host=uiResult(),text=$('review-gold-value'),top=$('review-gold').getBoundingClientRect(),mark=$('result-mark').getBoundingClientRect();
    const count=Math.min(amount,supplies.options.coinsFx==='soft'?4:Math.ceil(16*window.sunDensity()));
    const total=amount+prior,bx=mark.left+mark.width/2,by=mark.top+mark.height/2,dx=top.left+top.width*.32,dy=top.top+top.height*.5;
    let settled=0;const ms=offset+1120+(count-1)*34,wait=offset;
    const tick=n=>{if(journal.coins===total)text.textContent=number(prior+Math.round(amount*n/count));};
    tick(0);
    layer(host,ms,(p,t,w,h)=>{
      const elapsed=t*ms-wait;
      for(let j=0;j<count;j++){
        const v=(elapsed-34*j)/1120;if(v<0)continue;
        if(v>=1){
          if(settled<=j){settled=j+1;tick(settled);if(supplies.sound&&j%4===0)note([440*2**(j/18)]);}
          continue;
        }
        const side=(j%2?1:-1)*(47+j*11%Math.min(114,w*.28)),floor=by+Math.min(h*.29,182);
        const u=Math.min(1,v/.48),a=Math.max(0,(v-.48)/.52);
        const x=bx+(side*u)*(1-a)+(dx-bx)*a;
        const y=v<.48?by+(floor-by)*u*u-72*Math.sin(Math.PI*u):floor+(dy-floor)*a-.4*(floor-dy)*Math.sin(Math.PI*a);
        gold(p,x,y,(10+j%6)*(1-.55*a),v*1.45+j*.1);
      }
    },()=>{if(host.open){tick(count);if(supplies.sound)note([659,880,1175]);}});
    return true;
  };
  window.sunChest=(host,label,choice)=>{
    if(!allowed()||c.vault==='quiet'||supplies.options.ceremony==='instant'||supplies.options.winFx==='off')return;
    const icon=FruitArt.sprite([14,1,7][choice]??14,150);
    layer(host,1580,(p,t,w,h)=>{
      const x=w*.5,y=h*.48,v=Math.min(1,Math.max(0,(t-.16)*3)),size=Math.min(w/380,h/530,1.37);
      p.globalAlpha=Math.min(1,t*9,(1-t)*5);
      p.fillStyle='#0b1525b2';p.fillRect(0,0,w,h);p.translate(x,y);p.scale(size,size);
      const plank=(x,y,w,h)=>{const gr=p.createLinearGradient(0,y,0,y+h);gr.addColorStop(0,'#d97722');gr.addColorStop(.54,'#883117');gr.addColorStop(1,'#4c1717');p.fillStyle=gr;p.fillRect(x,y,w,h);p.strokeStyle='#ffcb56';p.lineWidth=6;p.strokeRect(x,y,w,h);};
      p.save();p.translate(-79,0);p.rotate(-v*.66);plank(0,-49,158,48);p.restore();
      oval(p,0,0,79,14,0,'#ffc343');
      for(let i=0;i<Math.ceil(18*window.sunDensity());i++){
        const u=Math.max(0,t-.15);if(!u)continue;
        const dx=(i%2?1:-1)*(i%7*36+12)*u,dy=-u*(446+i%6*66)+650*u*u;
        if(i%4)gold(p,dx,dy,12,t+i);else p.drawImage(icon,dx-27,dy-27,54,54);
      }
      plank(-79,0,158,83);p.fillStyle='#ffd461';for(let j of [-60,-14,49])p.fillRect(j,0,j===-14?28:10,j===-14?32:83);
      oval(p,0,12,6,6,0,'#502018');
      type(p,label,0,126,25,320);
    });
  };
})();
