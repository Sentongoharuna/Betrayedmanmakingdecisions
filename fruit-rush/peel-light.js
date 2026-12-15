'use strict';
// Texture baker shared with the cutaway preview. Infer local surface slopes
// from the skin, then light a curved macro surface with a soft strip light.
function lightPeel(context,id,scale){
  const w=context.canvas.width,h=context.canvas.height;
  const frame=context.getImageData(0,0,w,h),a=frame.data;
  const height=new Float32Array(w*h);
  const rough=[.22,.32,.51,.18,.55,.74,.31,.18,.52,.28,.61,.46,.28,.49,.34][id];
  const bump=[.9,.55,.88,.38,.43,.31,.73,.51,1.03,.89,1.2,.44,.84,.7,.7][id];
  for(let n=0;n<height.length;n++){
    const p=4*n;
    height[n]=(a[p]*.26+a[p+1]*.61+a[p+2]*.13)/255;
  }
  const step=Math.max(1,Math.round(w/300)),row=w*step;
  for(let y=step;y<h-step;y++)for(let x=step;x<w-step;x++){
    const n=y*w+x,p=n*4;if(a[p+3]<40)continue;
    const xx=2*x/w-1,yy=2*y/h-1;
    const dx=(height[n-step]-height[n+step])*bump;
    const dy=(height[n-row]-height[n+row])*bump;
    const nx=xx+dx*.62,ny=yy+dy*.62;
    const light=Math.max(0,1-(nx+.32)**2*1.6-(ny+.42)**2*4.3);
    const glint=light**(10-rough*7)*(1-rough)*41;
    const high=(4*height[n]-height[n-step]-height[n+step]-height[n-row]-height[n+row])*22;
    const shine=glint+high-(dx+dy)*26;
    const rim=Math.max(0,(xx*xx+yy*yy)-.58)*11;
    for(let j=0;j<3;j++){
      const v=a[p+j];
      a[p+j]=v+scale*(shine*(1-v/395)+.078*(v-height[n]*255)+rim*(j===2?.94:.45));
    }
  }
  context.putImageData(frame,0,0);
}
if(typeof module!=='undefined')module.exports=lightPeel;

// Warm transmitted light near thin edges. The alpha falloff approximates thickness.
// Leaf and stem hues stay green while the skin and flesh ripen independently.
function ripenPeel(ctx,id){
  const w=ctx.canvas.width,h=ctx.canvas.height,frame=ctx.getImageData(0,0,w,h),a=frame.data;
  const warm=[.72,1,.88,.21,.04,.94,.7,.52,.94,.49,.86,1,.88,.24,.95][id];
  const radius=Math.max(2,Math.floor(w*.019));
  const source=new Uint8ClampedArray(a);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;
    if(a[i+3]<60)continue;
    const r=a[i],g=a[i+1],b=a[i+2],L=.3*r+.55*g+.15*b;
    const leaf=g>r*1.14&&g>b*1.12;
    const thin=1-(source[(Math.min(h-1,y+radius)*w+Math.min(w-1,x+radius))*4+3]/255);
    const pass=Math.min(1,thin+.65*(x/w)**3+.22*(y/h)**4);
    const ripeness=leaf?.08:warm*Math.max(0,1-Math.abs(L-144)/126);
    a[i]=r+(r-L)*.12+(255-r)*(.25*pass+.26*ripeness);
    a[i+1]=g+(g-L)*.085+(255-g)*.12*pass-ripeness*(id===0||id===6?19:8);
    a[i+2]=b+(b-L)*.12+(255-b)*pass*.11-14*ripeness;
  }
  ctx.putImageData(frame,0,0);
}
