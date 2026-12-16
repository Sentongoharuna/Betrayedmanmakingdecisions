'use strict';

// Each sheet contains the same three rows in Royal, Fruit, Pearl order.
// Atlas coordinates keep adjacent pieces out of the flying sprites.
const FruitMint=(()=>{
  const editions=['royal','fruit','pearl'];
  const engraving='SENTONGO HARUNA';
  const coin=[[0,39,466,478],[0,517,466,481],[0,999,466,489]];
  const card=[[466,101,554,349],[466,578,554,365],[466,1065,554,379]];
  const bars=[[8,47,414,323],[6,439,416,333],[6,854,416,354]];
  const jewel=[[425,53,419,316],[424,451,416,317],[423,853,416,349]];
  const smile=[[853,27,362,350],[844,408,374,386],[846,795,371,440]];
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
    return {icon,points,get ready(){return !!sheets;},get card(){return sheets?dies[6]:null;}};
  }
  return {install};
})();
