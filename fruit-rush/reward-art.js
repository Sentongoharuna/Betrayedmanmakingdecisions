'use strict';

// Each sheet contains the same three rows in Royal, Fruit, Pearl order.
// Atlas coordinates keep adjacent pieces out of the flying sprites.
const FruitMint=(()=>{
  const editions=['royal','fruit','pearl'];
  const engraving='SENTONGO HARUNA';
  const coin=[[4,40,459,477],[4,517,459,483],[4,1000,459,491]];
  const card=[[463,97,557,362],[463,573,557,390],[463,1052,557,399]];
  const bars=[[7,35,416,355],[7,444,416,340],[7,845,416,370]];
  const jewel=[[424,60,418,322],[424,453,418,316],[424,852,418,352]];
  const smile=[[851,39,358,357],[852,406,364,399],[850,806,369,446]];
  const box=[coin,bars,jewel,smile,null,null,card];
  const load=(file,width,height)=>new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>img.naturalWidth===width&&img.naturalHeight===height?resolve(img):reject(Error(file));
    img.onerror=()=>reject(Error(file));
    img.src=file;
  });
  function stamp(target,sheet,[x,y,w,h]){
    const c=target.getContext('2d'),s=Math.min(target.width/w,target.height/h);
    c.clearRect(0,0,target.width,target.height);
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    c.drawImage(sheet,x,y,w,h,(target.width-w*s)/2,(target.height-h*s)/2,w*s,h*s);
  }
  function install(dies){
    const $=id=>document.getElementById(id);
    const panel=$('mint-panel'),large=$('mint-large');
    const buttons=Array.from(panel.querySelectorAll('button[data-edition]'));
    const previous=dies.slice();
    previous[6]=previous[1];
    dies[6]=dies[1];
    // Cache light falloff once. Up to 112 rewards can be in the air together.
    const glow=$('mint-glow');
    function lighting(){
      glow.value=journal.mintGlow;
      document.body.dataset.mintGlow=journal.mintGlow;
    }
    glow.onchange=()=>{journal.mintGlow=glow.value;lighting();persistSupplies();};
    lighting();
    const lights=['#a1dfff','#ffb219','#48caff','#ff9c33'].map(colour=>{
      const tile=document.createElement('canvas');tile.width=tile.height=96;
      const c=tile.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
      g.addColorStop(0,'#fffdec');g.addColorStop(.32,colour+'ea');
      g.addColorStop(.52,colour+'9a');g.addColorStop(.76,colour+'35');g.addColorStop(1,colour+'00');
      c.fillStyle=g;c.fillRect(0,0,96,96);return tile;
    });
    const flare=document.createElement('canvas');flare.width=flare.height=96;
    const pen=flare.getContext('2d');pen.translate(48,48);
    const shine=pen.createRadialGradient(0,0,0,0,0,45);
    shine.addColorStop(0,'white');shine.addColorStop(.13,'#fffce5');shine.addColorStop(.52,'#fff8cd99');shine.addColorStop(1,'#fff8db00');
    for(let i=0;i<4;i++){
      pen.fillStyle=shine;pen.beginPath();pen.moveTo(-8,0);pen.quadraticCurveTo(-2,-4,0,-46);
      pen.quadraticCurveTo(2,-4,8,0);pen.fill();pen.rotate(Math.PI/2);
    }
    function halo(c,type,size,phase,front=false){
      if(type>3||journal.mintGlow==='off')return;
      const bright=journal.mintGlow==='bright'&&!document.body.classList.contains('valley-lowflash');
      const pulse=.5+.5*Math.sin(phase);
      if(front&&(!bright||pulse<.52))return;
      c.save();c.globalCompositeOperation='screen';
      if(!front){
        const w=size*(type===1?2.42:2.08);
        c.globalAlpha*=(bright ? .87 : .36)*(type===3 ? .6 : 1);
        c.drawImage(lights[type],-w/2,-size,w,size*2);
      }else{
        c.globalAlpha*=Math.min(1,(pulse-.52)*2.5);
        const x=size*(.37*Math.cos(phase)),y=-size*(type===1 ? .31 : .35);
        c.translate(x,y);c.rotate(phase*.18);
        c.drawImage(lights[type],-.37*size,-.37*size,.74*size,.74*size);
        c.drawImage(flare,-.54*size,-.54*size,1.08*size,1.08*size);
      }
      c.restore();
    }
    let sheets;
    function draw(el){
      const key=Number(el.dataset.mintIcon);
      if(sheets&&box[key])stamp(el,sheets[key===0||key===6?0:1],box[key][editions.indexOf(journal.mint)]);
      else stamp(el,previous[key],[0,0,192,192]);
    }
    function refresh(){
      for(const b of buttons)b.setAttribute('aria-pressed',String(journal.mint===b.dataset.edition));
      $('mint-edition').textContent=buttons.find(b=>b.dataset.edition===journal.mint).textContent;
      if(sheets){
        for(const key of [0,1,2,3,6]){
          const el=document.createElement('canvas');
          el.width=el.height=160;el.dataset.mintIcon=key;draw(el);dies[key]=el;
        }
      }
      document.querySelectorAll('canvas[data-mint-icon]').forEach(draw);
    }
    function icon(n){
      const el=document.createElement('canvas');el.width=el.height=96;
      el.dataset.mintIcon=n;el.setAttribute('aria-hidden','true');draw(el);return el;
    }
    // Project a cylindrical, reeded edge or a bevelled ingot edge as the piece turns.
    // The depth is largest at 90 degrees, when the face disappears completely.
    const rims=[false,true].map(gold=>{
      const rim=document.createElement('canvas');rim.width=32;rim.height=160;
      const c=rim.getContext('2d'),g=c.createLinearGradient(0,0,0,160);
      const colours=gold?['#844810','#fff2a3','#c68c3b','#7f400f','#f9cd61','#fff9cf','#92551d']
        :['#485461','#fffdf6','#9c978f','#454951','#c4cbd0','#fffff9','#6d717a'];
      colours.forEach((v,i)=>g.addColorStop(i/(colours.length-1),v));
      c.fillStyle=g;c.fillRect(0,0,32,160);
      if(!gold)for(let j=0;j<160;j+=6){
        c.fillStyle='#17202d75';c.fillRect(0,j,32,2);
        c.fillStyle='#fff8';c.fillRect(0,j+2,32,1);
      }
      c.fillStyle='#ffffff8f';c.fillRect(1,0,4,160);
      c.fillStyle='#240c0066';c.fillRect(29,0,3,160);
      return rim;
    });
    function spin(c,gold,size,phase){
      const depth=Math.sin(phase)*size*(gold ? .092 : .121);
      const width=Math.abs(Math.cos(phase))*size*(gold?1.43:1);
      const h=size*(gold ? .93 : .96);
      if(Math.abs(depth)>.45){
        c.save();
        const d=Math.abs(depth);
        if(depth<0)c.scale(-1,1);
        if(gold){
          const side=width*.47;
          c.drawImage(rims[1],side-d/2,-h*.47,d,h*.94);
        }else{
          const r=width*.454;
          c.beginPath();
          c.moveTo(-d/2,-h/2);c.lineTo(d/2,-h/2);
          c.ellipse(d/2,0,r,h/2,0,-Math.PI/2,Math.PI/2);
          c.lineTo(-d/2,h/2);c.closePath();c.clip();
          c.drawImage(rims[0],-d/2,-h/2,r+d,h);
        }
        c.restore();
      }
      if(width>.28){
        const side=gold?size*1.43:size;
        c.drawImage(dies[gold?6:0],-(width+depth)/2,-side/2,width,side);
      }
    }
    function points(host,label){
      const value=document.createElement('b'),name=document.createElement('small');
      value.textContent=label;name.textContent=engraving;
      host.replaceChildren(icon(0),value,name);
      host.classList.add('mint-points');
    }
    for(const b of buttons)b.onclick=()=>{
      if(journal.mint===b.dataset.edition)return;
      journal.mint=b.dataset.edition;persistSupplies();refresh();
    };
    $('mint-zoom').onclick=()=>{large.showModal();large.scrollTop=0;};
    $('mint-close').onclick=()=>large.close();
    refresh();
    Promise.all([load('mint-coins.webp',1024,1536),load('mint-prizes.webp',1254,1254)]).then(images=>{
      sheets=images;refresh();panel.dataset.loaded='yes';
    }).catch(e=>{panel.dataset.loaded='error';console.warn('Reward art unavailable',e);});
    return {icon,points,spin,halo,get ready(){return !!sheets;},get card(){return sheets?dies[6]:null;}};
  }
  return {install};
})();
