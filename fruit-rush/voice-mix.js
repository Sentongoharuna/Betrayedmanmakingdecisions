'use strict';
// Speech processing is local. The unmodified take remains in the recording library.
const VoiceMix=(()=>{
  function mix(input,hz,clean,level){
    const samples=new Float32Array(input),count=samples.length;
    if(!count)return samples;
    if(clean!=='off'){
      const block=Math.max(16,Math.round(hz*.012)),energy=[];
      const c=Math.exp(-2*Math.PI*(clean==='strong'?112:65)/hz);
      let prev=0,y=0;
      for(let i=0;i<count;i++){
        y=c*(y+samples[i]-prev);prev=samples[i];samples[i]=y;
      }
      for(let i=0;i<count;i+=block){
        let sq=0;
        for(let j=i;j<Math.min(count,i+block);j++)sq+=samples[j]*samples[j];
        energy.push(Math.sqrt(sq/block));
      }
      const sorted=energy.slice().sort((a,b)=>a-b);
      const floor=Math.min(.035,sorted[Math.floor(sorted.length*.88)]*.32,sorted[Math.floor(sorted.length*.15)]*(clean==='strong'?2.8:1.7));
      let gain=1;
      for(let i=0;i<count;i++){
        const j=Math.floor(i/block),nearby=Math.max(energy[j],energy[j+1]||0,energy[j-1]||0);
        const gate=Math.min(1,Math.max(clean==='strong'?.04:.2,(nearby-.65*floor)/Math.max(.0005,floor)));
        gain+=(gate-gain)*(gate>gain?Math.min(1,610/hz):65/hz);
        samples[i]*=gain;
      }
    }
    if(level!=='raw'){
      let power=0,peak=0;
      for(const x of samples){power+=x*x;peak=Math.max(peak,Math.abs(x));}
      const rms=Math.sqrt(power/count);
      const gain=Math.min(8,(level==='steady'?.132:.086)/Math.max(.001,rms),1.32/Math.max(.001,peak));
      for(let i=0;i<count;i++)samples[i]=.96*Math.tanh(gain*samples[i]);
    }
    return samples;
  }
  function key(base,take){return take?base+'-take'+take:base;}
  function snap(data,hz,cut){
    const n=data.length,r=Math.floor(.004*hz);
    const nearest=point=>{
      if(point===0||point===1)return point;
      const centre=Math.round(point*n);let best=centre,score=Infinity;
      for(let i=Math.max(1,centre-r);i<=Math.min(n-1,centre+r);i++){
        if(data[i-1]*data[i]>0)continue;
        const rank=Math.abs(i-centre)/Math.max(r,1)*.02+Math.abs(data[i])+Math.abs(data[i-1]);
        if(rank<score){best=i;score=rank;}
      }
      return best/n;
    };
    const a=nearest(cut[0]),b=nearest(cut[1]);return b>a?[a,b]:cut.slice();
  }
  return {mix,key,snap};
})();
if(typeof module!=='undefined')module.exports=VoiceMix;
