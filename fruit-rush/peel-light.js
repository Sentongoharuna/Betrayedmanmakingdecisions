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
