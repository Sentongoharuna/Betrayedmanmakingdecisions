'use strict';

(() => {
  const R=FruitRewards, keys=R.keys, tau=Math.PI*2, stage=$('prize-stage'), vault=$('prize-vault');
  const tr=(a,b)=>supplies.options.language==='lg'?b:a;
  const label=()=>[tr('Silver coins','Ennusu za ffeeza'),tr('Gold bars','Zaabu'),tr('Diamonds','Dayimondi'),tr('Smiles','Essanyu')];
  const clip=v=>Math.min(1,Math.max(0,v));
  const tint=['#e2f2ff','#ffda62','#80f1ff','#ffbb95'];
  function poly(c,pts,fill,stroke,width=1){
    c.beginPath();c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.closePath();c.fillStyle=fill;c.fill();
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
  }
  function circle(c,x,y,r,fill,stroke,width=1){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill();
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
  }
  function grad(c,x,y,u,v,...cols){
    const g=c.createLinearGradient(x,y,u,v);cols.forEach((s,i)=>g.addColorStop(i/(cols.length-1),s));return g;
  }
  function star(c,x,y,r,fill,points=4,ratio=.29){
    const pts=[];
    for(let i=0;i<points*2;i++){
      const a=(i/points-.5)*Math.PI,d=i%2?r*ratio:r;
      pts.push(x+Math.cos(a)*d,y+Math.sin(a)*d);
    }
    poly(c,pts,fill);
  }
  function heart(c,x,y,r,fill){
    c.save();c.translate(x,y);c.scale(r/12,r/12);c.beginPath();
    c.moveTo(0,10);c.bezierCurveTo(-22,-4,-8,-16,0,-7);
    c.bezierCurveTo(9,-16,21,-4,0,10);c.fillStyle=fill;c.fill();
    c.strokeStyle='#a8271966';c.lineWidth=1;c.stroke();c.restore();
  }
  // High resolution, locally drawn pieces. A narrow metallic edge remains visible mid-turn.
  function die(index){
    const tile=document.createElement('canvas');tile.width=tile.height=192;
    const c=tile.getContext('2d');c.scale(2,2);c.translate(48,48);c.lineJoin='round';
    if(index===0){
      const chrome=grad(c,-31,-36,31,36,'#fff','#95b9db','#fff','#94abc7','#f6feff','#788fb6');
      circle(c,0,3,40,grad(c,-40,0,40,6,'#3e537e','#adc9e1','#45527d','#b2cedb'),'#1a3155',3);
      circle(c,0,-1,40,chrome,'#e6ffff',2);
      for(let i=0;i<32;i++){c.rotate(tau/32);c.fillStyle='#536e8f';c.fillRect(-1.4,-38,2.8,4);}
      circle(c,0,-1,31,grad(c,-18,-23,18,24,'#718bb1','#e3f6ff','#6c8fb2'),'#496888',2);
      star(c,0,2,26,'#456389',5,.53);star(c,0,-2,26,chrome,5,.53);star(c,-21,-25,13,'white');
    }else if(index===1){
      c.rotate(-.14);
      const gold=grad(c,-36,-26,33,20,'#ff9a00','#fff177','#fffac2','#ffc11b','#fff69a','#ffbd12');
      poly(c,[-41,-3,2,-29,35,-14,43,10,-4,38,-45,19],'#a55503','#612e0d',3);
      poly(c,[-41,-3,-6,12,-4,38,-45,19],grad(c,-45,0,0,17,'#ffb300','#fff177','#ed8410'),'#ffcf47',1.7);
      poly(c,[-6,12,35,-14,43,10,-4,38],grad(c,-4,0,43,12,'#a94d01','#f88f00','#ffce31','#bd5a00'),'#ffbb27',1.5);
      poly(c,[-41,-3,2,-29,35,-14,-6,12],gold,'#fff491',2.4);
      poly(c,[-23,-4,0,-18,18,-12,-5,2],'#d9870c','#fffbba',1.5);
      star(c,-4,-8,8,'#fff4a3',5,.59);star(c,24,-20,16,'#fffef0');
    }else if(index===2){
      poly(c,[-44,-10,-25,-32,25,-32,44,-10,0,40],'#0daafa','#123369',6);
      poly(c,[-43,-10,-25,-32,-17,-10],'#a7ffff');
      poly(c,[-25,-32,0,-32,-17,-10],'#34cdfd');
      poly(c,[-17,-10,0,-32,17,-10],'#edffff');
      poly(c,[0,-32,25,-32,17,-10],'#91ffff');
      poly(c,[25,-32,43,-10,17,-10],'#1595ff');
      poly(c,[-44,-10,-17,-10,0,40],'#1775e1');
      poly(c,[-17,-10,0,-10,0,40],'#89faff');
      poly(c,[0,-10,17,-10,0,40],'#1bcef6');
      poly(c,[17,-10,44,-10,0,40],'#114fcb');
      poly(c,[-44,-10,-25,-32,25,-32,44,-10,0,40],'#fff0','#b6fbff',2.6);
      c.fillStyle='#ebffff';c.fillRect(-41,-12,82,3);star(c,-21,-24,18,'white');
    }else if(index===3){
      const g=c.createRadialGradient(-12,-16,2,0,0,42);
      ['#ffffae','#ffe954','#ffbf04','#f17e06'].forEach((s,i)=>g.addColorStop(i/3,s));
      circle(c,0,1,40,g,'#ffdf52',2);
      for(const side of [-1,1]){
        c.save();c.translate(side*17,-10);c.rotate(side*.19);
        heart(c,0,0,15,grad(c,0,-13,0,10,'#ff6281','#ff163e','#b50737'));circle(c,-6,-6,2.5,'#ffe0da');c.restore();
      }
      c.beginPath();c.moveTo(-21,9);c.quadraticCurveTo(0,15,21,9);c.bezierCurveTo(17,35,-17,35,-21,9);
      c.closePath();c.fillStyle='#671d21';c.fill();c.save();c.clip();circle(c,0,33,14,'#ff656a');c.restore();
    }else if(index===4){
      heart(c,0,4,43,grad(c,-15,-32,12,34,'#ffffcc','#ffed34','#ffad04','#f26700'));star(c,-16,-17,12,'#fff');
    }else{star(c,0,0,42,'#ffdd47');star(c,0,0,28,'#fffeec');}
    return tile;
  }
  const dies=Array.from({length:6},(_,i)=>die(i));
  const mint=FruitMint.install(dies),icon=mint.icon;
  function line(id,wallet,animate=false){
    const host=$(id),names=label();
    if(!host.children.length)keys.forEach((_,i)=>{
      const el=document.createElement('span');el.append(icon(i),document.createElement('b'));host.append(el);
    });
    const values=R.read(wallet);
    keys.forEach((k,i)=>{
      const el=host.children[i],prev=el.dataset.value,v=values[k];
      el.dataset.value=String(v);el.setAttribute('aria-label',names[i]+' '+number(v));
      el.lastChild.textContent=v>99999?(v/1000000>=1?Math.floor(v/1000000)+'M':Math.floor(v/1000)+'K'):number(v);
      if(animate && prev!==String(v) && !motionOff() && journal.shower!=='off'){
        el.firstChild.animate?.([{transform:'scale(.88)'},{transform:'scale(1.32) rotate(-7deg)'},{transform:'none'}],{duration:380,delay:i*40});
      }
    });
  }
  const quiet=()=>motionOff()||!supplies.settings.particles||supplies.options.coinsFx==='off'||journal.shower==='off';
  const light=()=>journal.shower==='soft'||supplies.options.coinsFx==='soft'||!particlesOn()||document.body.classList.contains('valley-lowflash');
  let flying=[],raf=0,screen=null;
  function clearFlight(){
    cancelAnimationFrame(raf);raf=0;flying.length=0;screen?.remove();screen=null;
  }
  function flightLayer(host){
    if(screen?.parentNode===host && screen.width===Math.round(innerWidth*screen.dpr) && screen.height===Math.round(innerHeight*screen.dpr))return;
    clearFlight();
    screen=document.createElement('canvas');screen.className='prize-air';screen.setAttribute('aria-hidden','true');
    screen.dpr=Math.min(light()?1:1.75,devicePixelRatio||1);
    screen.width=Math.round(innerWidth*screen.dpr);screen.height=Math.round(innerHeight*screen.dpr);
    screen.getContext('2d').scale(screen.dpr,screen.dpr);host.append(screen);
  }
  function fly(t){
    window.harvest27?.sample(t);
    if(!screen||!screen.isConnected||document.hidden||quiet()||
      (screen.parentNode!==document.body&&!screen.parentNode.open)){clearFlight();return;}
    const ctx=screen.getContext('2d');ctx.clearRect(0,0,innerWidth,innerHeight);
    const active=[];
    for(const p of flying){
      const u=(t-p.born)/p.ms;
      if(u>=1)continue;
      active.push(p);
      if(u<0)continue;
      const a=clip(u/.41),b=clip((u-.41)/.59),ease=b*b*(3-2*b);
      // A decelerating fan leaves the match. Each piece then arcs to its own counter.
      const x=(p.x+p.dx*(2*a-a*a))*(1-ease)+p.tx*ease+p.bend*Math.sin(b*Math.PI);
      const y=(p.y+p.dy*a+43*a*a)*(1-ease)+p.ty*ease-50*Math.sin(b*Math.PI);
      const size=p.size*(.48+.52*Math.min(1,u*10))*(1-.54*ease);
      ctx.save();ctx.translate(x,y);
      ctx.globalAlpha=Math.min(1,(1-u)*9,5*u+.3);
      if(b>0 && p.type<4){
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo((p.lastX??x)-x,(p.lastY??y)-y);
        ctx.strokeStyle=tint[p.type]+'8f';ctx.lineWidth=size*.22;ctx.lineCap='round';ctx.stroke();
      }
      p.lastX=x;p.lastY=y;
      ctx.rotate(p.turn*Math.sin(u*Math.PI)*.65+(p.type===5?u*4:0));
      const phase=u*tau*1.4+p.angle;
      if(p.type<4)mint.halo(ctx,p.type,size,phase);
      // Cards and bars fly to the same counter and share a single payout.
      if(p.type===0||p.card){
        const angle=p.turn*.53+tau*u*(p.card ? .91 : 1.19)*(1+.13*p.turn);
        mint.spin(ctx,p.card,size,angle);
      }else ctx.drawImage(dies[p.type],-size/2,-size/2,size,size);
      if(p.type<4)mint.halo(ctx,p.type,size,phase,true);
      ctx.restore();
    }
    flying=active;
    if(flying.length)raf=requestAnimationFrame(fly);else clearFlight();
  }
  let serial=0;
  function shower(host,strip,x,y,w,power=1,finish=false){
    if(quiet()||document.hidden)return;
    flightLayer(host);
    const targets=Array.from($(strip).children,el=>el.firstChild.getBoundingClientRect());
    const soft=light(),n=soft?8:Math.round((finish?38:Math.min(34,18+Math.floor(power)*3))*(window.harvest27?.budget()??1)),t=performance.now();
    const sequence=[0,1,2,3,0,2,4,5,1,0,5,2,3,1,0,5];
    const range=Math.min(w*.41,192);
    for(let i=0;i<n;i++){
      const j=i+serial*13,a=(j*2.399963),type=sequence[i%sequence.length];
      const tw=type===5?14:Math.min(52,Math.max(25,w*(finish ? .118 : .103)));
      const target=targets[type<4?type:3],rad=range*(.37+((j*37)%61)/100);
      const dx=Math.min(innerWidth-22-x,Math.max(22-x,Math.cos(a)*rad));
      const dy=Math.min(innerHeight-y-68,Math.max(-y+24,Math.sin(a)*rad-77));
      flying.push({type,card:type===1 && (i+serial)%2===1,angle:a,x,y,dx,dy,bend:Math.sin(a)*27,turn:Math.cos(j*9.4),
        tx:target.left+target.width/2,ty:target.top+target.height/2,
        born:t+(i%8)*(soft?8:19),ms:(soft?610:finish?1020:835)+(j%7)*24,size:tw*(.76+(j*31%43)/100)});
    }
    serial++;
    if(flying.length>(soft?26:112))flying=flying.slice(soft?-26:-112);
    if(!raf)raf=requestAnimationFrame(fly);
  }
  function start(){
    clearFlight();line('prize-strip',activeRun.treasure);line('prize-home',journal.treasure);
    $('prize-strip').hidden=!!(practice||activeRun.duel||activeRun.coached);
    $('prize-title').textContent=tr('Reward vault','Ebirabo');
  }
  function burst(frame,beat,fusion){
    line('prize-strip',activeRun.treasure,beat===1);
    line('prize-home',journal.treasure);
    if(quiet())return;
    const r=board.getBoundingClientRect(),k=frame.hits[Math.floor(frame.hits.length/2)],tile=cells[k].getBoundingClientRect();
    const x=tile.left+tile.width/2,y=tile.top+tile.height/2;
    shower(document.body,'prize-strip',x,y,r.width,beat+Number(!!fusion)*2+Number(!!frame.blasts.length));
  }
  function receipt(bonus){
    clearFlight();
    const amount=R.read(activeRun.treasure);
    $('prize-receipt').hidden=!keys.some(k=>amount[k]);
    line('prize-review',amount);line('prize-home',journal.treasure);line('prize-strip',amount);
    $('prize-label').textContent=tr('Round rewards','Ebirabo')+(bonus&&state.moves&&campaignRound()?' · '+state.moves+tr(' bonus moves',' enkyusa ezongezeddwa'):'');
  }

  const sprites=new Map();
  function paintBoard(turn,t){
    const ctx=$('prize-game').getContext('2d'),[a,b]=turn.pair;
    const tile=90,xx=i=>i%8*tile+45,yy=i=>Math.floor(i/8)*tile+45;
    ctx.fillStyle='#091d25';ctx.fillRect(0,0,720,720);
    for(let i=0;i<64;i++){
      ctx.fillStyle=(i+Math.floor(i/8))%2?'#153b40':'#20464b';
      ctx.fillRect(xx(i)-43,yy(i)-43,86,86);
      if(t<.62 && (i===a||i===b)){
        ctx.fillStyle='#997527';ctx.fillRect(xx(i)-43,yy(i)-43,86,86);
        ctx.strokeStyle='#ffe491';ctx.lineWidth=6;ctx.strokeRect(xx(i)-41,yy(i)-41,82,82);
      }
    }
    function draw(v,x,y,scale){
      if(v<0||scale<.025)return;
      const id=engine.color(v);
      if(!sprites.has(id))sprites.set(id,FruitArt.sprite(id,112));
      ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
      ctx.drawImage(sprites.get(id),-42,-42,84,84);
      if(engine.power(v)){
        ctx.strokeStyle='#fffcd0';ctx.lineWidth=5;
        ctx.beginPath();ctx.arc(0,0,37,0,tau);ctx.stroke();
        star(ctx,23,-23,16,'white');
      }
      ctx.restore();
    }
    const s=clip((t-.07)/.37),q=s*s*(3-2*s),pop=clip((t-.46)/.23),fall=clip((t-.69)/.31);
    if(t<.69){
      for(let i=0;i<64;i++){
        if(i===a||i===b)continue;
        draw(turn.before[i],xx(i),yy(i),turn.hits.includes(i)?1-pop*pop:1);
      }
      for(const [i,j,d] of [[a,b,1],[b,a,-1]]){
        const lift=Math.sin(q*Math.PI)*17*d;
        draw(turn.before[i],xx(i)+(xx(j)-xx(i))*q+(b-a===8?lift:0),yy(i)+(yy(j)-yy(i))*q+(b-a===1?lift:0),
          (turn.hits.includes(j)?1-pop*pop:1)*(1+.1*Math.sin(q*Math.PI)));
      }
      if(pop>0)for(const i of turn.hits)star(ctx,xx(i),yy(i),42*pop,'#fff2af');
    }else{
      for(let i=0;i<64;i++){
        const moved=turn.before[i]!==turn.after[i]||turn.hits.includes(i);
        const drop=moved?Math.min(1,fall*1.16):1;
        draw(turn.after[i],xx(i),yy(i)-59*(1-drop*drop),.6+.4*drop);
      }
    }
  }

  let abortLap;
  async function finale(source,preview=false){
    clearFlight();
    const speed=journal.bonusSpeed;
    if(!preview && (!source.moves||motionOff()||speed==='instant'||supplies.options.ceremony!=='full'||supplies.options.winFx==='off'))return;
    const moves=R.finishMoves(source);
    if(!moves.length)return;
    const count=moves.length,owner=activeRun;
    const interval=speed==='fast'?175:Math.max(230,Math.min(490,4800/count));
    const progress=$('prize-progress'),left=$('prize-left'),skip=$('prize-skip');
    const limited=motionOff()||document.body.classList.contains('valley-lowflash');
    const instant=preview&&motionOff();
    const next=level.number<engine.TOTAL?tr('Next · Level ','Ekiddako · ')+number(level.number+1):tr('Review','Ebyavuddemu');
    $('prize-ribbon').textContent=preview?tr('Preview · No rewards added','Okugezaako'):tr('Level ','Omutendera ')+number(level.number)+tr(' cleared',' guwedde');
    $('prize-stage-title').textContent=tr('Bonus harvest','Ebirabo eby’enjawulo');
    skip.textContent=preview?tr('Close','Ggalawo'):tr('Skip to Review','Genda mu byavuddemu');
    $('prize-safe').textContent=preview?tr('Preview only · Your game stays unchanged','Okugezaako kwokka'):tr('Rewards saved · ','Ebirabo biterekeddwa · ')+next;
    progress.max=count;
    stage.dataset.total=count;
    function counter(n){
      left.textContent=tr('Auto moves · ','Enkyusa · ')+(count-n);
      progress.value=n;stage.dataset.played=n;
      line('prize-auto',R.bonus(n),!limited);
    }
    let frameId=0,timer=0;
    try{
      counter(0);paintBoard(moves[0],0);stage.showModal();
      await new Promise((resolve,reject)=>{
        let ended=false,startTime=null,turn=-1,landed=-1;
        function end(){if(ended)return;ended=true;resolve();}
        abortLap=end;skip.onclick=end;
        stage.oncancel=ev=>{ev.preventDefault();end();};
        stage.onclose=()=>{if(!stage.open)end();};
        const run=now=>{
          if(ended)return;
          try{
            if(activeRun!==owner||!stage.open||document.hidden||(!preview&&motionOff()))return end();
            if(startTime===null)startTime=now;
            const time=now-startTime;
            if(instant){counter(count);paintBoard(moves.at(-1),1);return;}
            if(turn<0){turn=0;stage.dataset.pair=moves[0].pair.join(',');}
            const t=clip(time/interval);
            paintBoard(moves[turn],limited?Number(t>.5):t);
            if(t>=.48 && landed!==turn){
              landed=turn;
              const m=moves[turn],k=m.hits[Math.floor(m.hits.length/2)],box=$('prize-game').getBoundingClientRect();
              const last=turn===count-1;
              counter(turn+1);
              shower(stage,'prize-auto',box.left+box.width*(k%8+.5)/8,box.top+box.height*(Math.floor(k/8)+.5)/8,box.width,Math.min(3,m.combo),last);
              if(!preview && (turn%2===0||last))note(last?[659,831,988,1319]:[392,440,494,523,587,659,784].slice(turn%7,turn%7+1));
              if(!preview && last)buzz([18,40,32],'rewardPulse');
            }
            if(t===1){
              if(turn+1===count){
                if(time>=interval+(limited?160:775))return end();
              }else{
                turn++;stage.dataset.pair=moves[turn].pair.join(',');startTime=now;
              }
            }
            frameId=requestAnimationFrame(run);
          }catch(error){reject(error);}
        };
        timer=setTimeout(end,instant?8000:count*interval+5000);
        frameId=requestAnimationFrame(run);
      });
    }finally{
      cancelAnimationFrame(frameId);clearTimeout(timer);abortLap=null;
      clearFlight();stage.onclose=stage.oncancel=skip.onclick=null;
      if(stage.open)stage.close();
    }
  }

  function trades(){
    const names=label(),types=[tr('Replant','Ddamu okusimba'),tr('Harvest','Kungula'),tr('Giant fruit','Ekibala ekinene'),tr('+3 moves','+3 enkyusa')];
    $('prize-trades').replaceChildren(...keys.map((key,i)=>{
      const row=document.createElement('div'),stats=document.createElement('span'),
        title=document.createElement('b'),small=document.createElement('small'),buy=document.createElement('button');
      const [cost,type]=R.prices[key],amount=journal.treasure[key];
      title.textContent=number(amount)+' '+names[i].toLowerCase();
      small.textContent=types[i]+' · '+number(supplies[type])+tr(' owned','');
      stats.append(title,small);
      buy.type='button';buy.disabled=amount<cost;buy.dataset.pay=key;
      buy.textContent=tr('Spend ','Kozesa ')+cost;
      buy.setAttribute('aria-label',buy.textContent+' '+names[i]+' · '+types[i]);
      buy.onclick=()=>{
        if(!vault.open||!R.redeem(journal.treasure,supplies,key))return;
        persistSupplies();renderTools();line('prize-home',journal.treasure,true);
        note([494,659,988]);buzz(22,'rewardPulse');
        $('prize-note').textContent=types[i]+tr(' added to your basket.',' eyongeddwa.');
        trades();
      };
      row.append(icon(i),stats,buy);
      return row;
    }));
  }
  const density=$('prize-density'),speed=$('prize-speed');
  density.onchange=()=>{journal.shower=density.value;persistSupplies();};
  speed.onchange=()=>{journal.bonusSpeed=speed.value;persistSupplies();};
  $('prize-open').onclick=()=>{
    trades();density.value=journal.shower;speed.value=journal.bonusSpeed;
    $('mint-glow-title').textContent=tr('Money glow','Okumasamasa kwa ssente');
    $('prize-heading').textContent=tr('Reward vault','Ebirabo');
    $('prize-explain').textContent=tr('Each match earns four rewards. Cascades pay again. Trade your saved rewards for boosters below. Your gold shop stays separate.',
      'Gatta ebibala ofune ebirabo bina. Kozesa ebirabo byo wano.');
    $('prize-help').textContent=tr('Your score and stars are saved before the automatic swaps. Skip whenever you want. Motion, particle and coin settings still apply.',
      'Obubonero n’emmunyeenye biterekebwa nga enkyusa tezinnatandika.');
    $('prize-note').textContent=tr('Practice and duels do not change your balance.','Okugezaako tekukyusa birabo byo.');
    $('prize-speed-title').textContent=tr('Automatic bonus moves','Enkyusa ezongezeddwa');
    $('prize-density-title').textContent=tr('Reward showers','Ebirabo ebibuuka');
    $('prize-demo').textContent=tr('Preview bonus moves','Gezaako enkyusa');
    vault.showModal();vault.scrollTop=0;
  };
  $('prize-close').onclick=()=>vault.close();
  $('prize-demo').onclick=async()=>{
    if(stage.open)return;
    const sample=engine.campaign(1),model=engine.createState(sample);
    for(const pair of sample.solution){if(engine.complete(model))break;engine.play(model,...pair);}
    model.moves=6;
    await finale(model,true);
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden){abortLap?.();clearFlight();}});
  window.addEventListener('resize',clearFlight);
  window.prizeShow={start,burst,receipt,finale,mint};
  start();
})();
