'use strict';
// Lathed skins, clusters, stems and individual leaf blades in model space.
(()=>{
  const {PI,sin,cos,sqrt,pow,max,min,abs}=Math,T=2*PI;
  const palette=['f12b48','f8ac22','abc937','9a47cc','477ad7','ffa160','579639','9bbc4a','f5ad21','763898','afba32','ffcc2e','fca126','638c37','ff8418'];
  const width=[.64,.57,.66,.69,.69,.7,.76,.27,.53,.65,.58,.16,.51,.59,.69];
  const height=[.73,.75,.72,.69,.59,.68,.6,.27,.56,.66,.8,.74,.81,.78,.69];
  const p=Pearl.prefs,canvas=$('s-model'),view=$('s-figure'),overlay=$('s-fallback'),yaw=$('s-yaw');
  let index=0,angle=0,tilt=-.16,last=0,loop=0,spin=false,open=false,points=[],faces=[],gl,shader,buf,count,pressed=null,scene=0;
  const rgb=code=>[0,2,4].map(n=>parseInt(code.slice(n,n+2),16)/255);
  function mesh(fn,col,id,m=30,n=22){
    const base=points.length;
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const a=j*T/m,b=max(.0001,min(PI-.0001,i*PI/n)),pt=fn(a,b);
      const x=fn(a+.0001,b).map((v,k)=>v-pt[k]),y=fn(a,b+.0001).map((v,k)=>v-pt[k]);
      const normal=x.map((_,k)=>x[(k+1)%3]*y[(k+2)%3]-y[(k+1)%3]*x[(k+2)%3]);
      const len=Math.hypot(...normal)||1;
      points.push([...pt,...normal.map(v=>v/len),...rgb(col),j/m,i/n,id]);
      if(i*j){const k=base+i*(m+1)+j;faces.push(k-m-2,k-1,k,k-m-2,k,k-m-1);}
    }
  }
  function model(i){
    points=[];faces=[];
    const skin=(cx,cy,cz,w,h,id,col,m=64,n=46)=>mesh((a,b)=>{
      const u=cos(b),v=sin(b);
      const taper=[1+.42*u,1+.18*u,1-.13*u,1-.08*u,1,1,1,1,1-.06*u+.055*v,1,1+.07*u,1,1-.25*u,1-.42*u,1][id]||1;
      const ridge=id===8?.028*(cos(a*11+b*12)+cos(a*11-b*12)):id===10?.018*Math.cos(a*32)*Math.sin(b*26):id===11?.03*cos(a*5):0;
      const r=w*v*taper*(1+ridge);
      const bend=id===11?.75*u*u-.36:id===1?.12*u-.08*v*v:0;
      return [cx+cos(a)*r+bend,cy+u*h-([0,3,5,14].includes(id)?.108*pow(max(u,0),18):0),cz+sin(a)*r*(id===1?.74:id===5?1-.082*pow(max(sin(a),0),38):1)];
    },col,id,m,n);
    const leaf=(a,base,len,w,r,col)=>mesh((u,b)=>{
      const t=b/PI,s=w*sin(b)*cos(u),h=t*r+.034*sin(b)*sin(u);
      return [cos(a)*h-sin(a)*s,base+len*t+.083*sin(b),sin(a)*h+cos(a)*s];
    },col,20,10,10);
    let tip=height[i]-.06;
    if(i===7){
      let z=0;
      for(const [y,d,n] of [[.35,.33,5],[.012,.28,4],[-.31,.175,3],[-.57,.01,1]]){
        for(let j=0;j<n;j++){let a=j*T/n+z;skin(d*cos(a),y,d*sin(a),.237,.263,7,j%2?'b8d159':'a2c546',18,14);}
        z+=.7;
      }
      tip=.52;
    }else if(i===11){
      skin(.07,-.05,0,.173,.72,11,palette[i]);
      skin(.45,.68,0,.071,.106,21,'926029',12,9);
      skin(.45,-.78,0,.039,.047,21,'694728',12,9);
    }else{
      const centre=i===8?-.245:0;tip+=centre-(i===8?.16:0);
      skin(0,centre,0,width[i],height[i],i,palette[i]);
    }
    if(i===8||i===0||i===4){
      for(let j=0;j<(i===8?16:7);j++){
        const pineapple=i===8;
        leaf(2.4*j,tip+(pineapple?j*.007:0),pineapple?.17+.032*j:i===4?.06:-.06,pineapple?.16:i===4?.04:.102,pineapple?.64-.033*j:i===4?.16:.45,j%2?'82be28':'398137');
      }
    }else if(i!==11){
      skin(0,tip+.017,0,.039,.095,21,'765032',10,8);
      if(![6,10,13].includes(i))leaf(.2,tip+.05,.11,.19,.5,'70b53a');
    }
  }
  const vertex=`attribute vec3 aPos,aNormal,aColor,aUv;uniform vec2 uTurn;varying vec3 norm,base,uv;
    void main(){
      float c=cos(uTurn.x),s=sin(uTurn.x),d=cos(uTurn.y),t=sin(uTurn.y);
      mat3 turn=mat3(1.,0.,0.,0.,d,t,0.,-t,d)*mat3(c,0.,-s,0.,1.,0.,s,0.,c);
      vec3 q=turn*aPos;norm=turn*aNormal;base=aColor;uv=aUv;
      gl_Position=vec4(q.x*.86,q.y*.98,-q.z*.65,1.);}`;
  const fragment=`precision highp float;varying vec3 norm,base,uv;uniform vec3 settings;
    void main(){
      vec3 n=normalize(norm);vec3 c=base;
      float id=floor(uv.z+.5);vec2 q=uv.xy;
      float grain=fract(sin(dot(floor(q*520.),vec2(45.32,7.675)))*12744.);
      c+=.048*(grain-.45);
      if(id==0.){
        vec2 p=q*vec2(24.,13.);p.x+=mod(floor(p.y),2.)*.5;
        float a=length((fract(p)-.5)*vec2(1.35,.94));
        c*=.75+.25*smoothstep(.08,.29,a);
        if(a<.14)c=mix(vec3(.8,.38,.07),vec3(1.,.91,.44),fract(p.y));
      }
      if(id==6.)c*=.63+.53*smoothstep(-.4,.52,sin(75.4*q.x+.54*sin(22.*q.y)+grain*.6));
      if(id==5.||id==1.||id==12.)c=mix(c,vec3(.98,.24,.12),.67*max(0.,sin(6.283*q.x+1.3*q.y)));
      if(id==8.||id==10.){
        vec2 p=q*vec2(11.,6.)*(id==10.?2.8:1.);
        vec2 f=fract(vec2(p.x+p.y,p.x-p.y))-.5;
        float r=max(abs(f.x),abs(f.y));
        c*=.58+.47*(1.-smoothstep(.35,.5,r));
        c=mix(c,c*vec3(.71,.44,.23),1.-smoothstep(.07,.18,length(f)));
        c+=vec3(.18,.09,.02)*smoothstep(.02,.28,f.y);
        if(id==8.)c=mix(c,vec3(.46,.54,.04),.68*(1.-smoothstep(.09,.3,q.y)));
      }
      if(id==13.||id==9.)c*=.71+.32*grain;
      if(id==14.||id==2.||id==11.)c*=.87+.14*grain;
      vec3 l=normalize(vec3(-.48,.73,.6)),v=vec3(0.,0.,1.);
      float facing=max(0.,n.z),edge=pow(1.-facing,2.3);
      float gloss=pow(max(0.,dot(n,normalize(l+v))),id==5.?18.:62.);
      float back=max(0.,dot(n,normalize(vec3(.85,.42,-.65))));
      vec3 lit=c*(.48+.66*max(dot(n,l),0.))+.07*vec3(.3,.68,1.)*max(0.,-n.y);
      lit+=settings.x*(c*vec3(1.1,.76,.48)+vec3(.15,.055,.01))*(edge*.72+back*.52);
      lit+=vec3(1.,1.,.92)*gloss*(id==5.?.21:.65);
      if(settings.y>0.&&id<16.){
        vec2 u=q*vec2(17.,10.);
        u.y-=settings.z*(.34+.48*fract(sin(floor(u.x)*31.9)*321.));
        float r=fract(sin(dot(floor(u),vec2(37.,71.)))*11249.);
        vec2 p=(fract(u)-.5)*vec2(1.,.79);
        if(r>.97-settings.y*.12&&length(p)<.137){
          lit*=.72+2.*p.y;lit+=.87*(1.-smoothstep(.016,.064,length(p+vec2(.044,.043))))+.56*smoothstep(.09,.137,length(p));
        }
      }
      gl_FragColor=vec4(lit,1.);
    }`;
  function init(){
    gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true});
    if(!gl)return;
    shader=gl.createProgram();
    for(const [type,str] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const s=gl.createShader(type);gl.shaderSource(s,str);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(shader,s);
    }
    gl.linkProgram(shader);if(!gl.getProgramParameter(shader,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(shader));
    gl.useProgram(shader);buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    ['aPos','aNormal','aColor','aUv'].forEach((key,k)=>{
      const l=gl.getAttribLocation(shader,key);gl.vertexAttribPointer(l,3,gl.FLOAT,false,48,12*k);gl.enableVertexAttribArray(l);
    });
    gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
  }
  // Software painter for devices without a WebGL context.
  function software(){
    const g=canvas.getContext('2d');if(!g)return;
    const c=cos(angle),s=sin(angle),d=cos(tilt),t=sin(tilt);
    const rot=(x,y,z)=>[x*c+z*s,y*d-(z*c-x*s)*t,y*t+(z*c-x*s)*d];
    const pts=points.map(v=>{const [x,y,z]=rot(...v),n=rot(...v.slice(3,6));return[340+290*x,300-290*y,z,...n]});
    const list=[];for(let j=0;j<faces.length;j+=3){
      const [a,b,c]=faces.slice(j,j+3);if(pts[a][5]+pts[b][5]+pts[c][5]<0)continue;
      list.push([pts[a][2]+pts[b][2]+pts[c][2],a,b,c]);
    }
    g.clearRect(0,0,680,600);g.lineWidth=1.15;
    for(const [,i,j,k] of list.sort((a,b)=>a[0]-b[0])){
      const [x,y,,nx,ny,nz]=pts[i],q=points[i];
      const l=.56+.59*max(0,-.47*nx+.7*ny+.53*nz)+.32*(1-nz)*+$('s-light').value/100;
      g.fillStyle=g.strokeStyle='rgb('+q.slice(6,9).map(v=>Math.round(255*v*l)).join(',')+')';
      g.beginPath();g.moveTo(x,y);g.lineTo(pts[j][0],pts[j][1]);g.lineTo(pts[k][0],pts[k][1]);g.closePath();g.fill();g.stroke();
    }
  }
  function paint(){
    if(open||!points.length)return;
    if(!gl)return software();
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(gl.getUniformLocation(shader,'uTurn'),angle,tilt);
    gl.uniform3f(gl.getUniformLocation(shader,'settings'),+$('s-light').value/100,p.lens==='off'?0:p.lens==='rain'?1:.38,scene);
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
  }
  function run(t){
    if(!spin||open||$('s-fruit').hidden||!$('summit').open||document.hidden)return;
    const dt=min(.06,(t-last)/1000);
    if(dt>(gl?.023:.048)){last=t;angle=(angle+dt*.87)%T;scene+=dt;yaw.value=angle*360/T;paint();}
    loop=requestAnimationFrame(run);
  }
  function stop(){cancelAnimationFrame(loop);spin=false;$('s-turn').textContent='Auto rotate';}
  function cut(v){
    open=v;overlay.hidden=!v;canvas.hidden=v;
    if(v){stop();overlay.style.backgroundImage='url("'+FruitArt.section(index)+'")';}
    $('s-cut').textContent=v?'Whole fruit':'Cut open';
  }
  function show(i){
    stop();index=i;model(i);angle=.32;tilt=-.16;yaw.value=18;cut(false);
    if(!gl&&!shader)init();
    if(gl){gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points.flat()),gl.STATIC_DRAW);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(faces),gl.STATIC_DRAW);count=faces.length;}
    canvas.dataset.mesh=String(faces.length/3);paint();
  }
  $('s-turn').onclick=()=>{if(spin)return stop();cut(false);spin=true;last=performance.now();$('s-turn').textContent='Stop rotation';loop=requestAnimationFrame(run);};
  $('s-cut').onclick=()=>cut(!open);
  yaw.oninput=()=>{stop();cut(false);angle=T*yaw.value/360;paint();};
  canvas.onpointerdown=e=>{stop();canvas.setPointerCapture(e.pointerId);pressed=[e.clientX,e.clientY,angle,tilt];};
  canvas.onpointermove=e=>{
    if(!pressed)return;
    angle=(pressed[2]+(e.clientX-pressed[0])*.019)%T;tilt=max(-1.45,min(1.45,pressed[3]+.016*(e.clientY-pressed[1])));
    yaw.value=(angle+T)%T*360/T;paint();
  };
  canvas.onpointerup=canvas.onlostpointercapture=()=>pressed=null;
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.sculpt={show,paint,stop};
  const types=['seed','peel','split','split','seed','split','seed','seed','peel','seed','peel','peel','seed','split','peel'];
  window.summitSplash=(frame,factor)=>{
    if(!particlesOn()||motionOff()||document.body.dataset.graphics==='economy'||document.body.classList.contains('valley-lowflash')||
      window.summitSlices()==='off'||(window.summitSlices()==='power'&&!frame.blasts.length))return;
    const fx=$('effects'),box=fx.getBoundingClientRect();
    for(const cell of frame.removed.slice(0,3)){
      const i=engine.color(frame.board[cell]);let style=p['skin'+i]||'native';
      if(style==='off')continue;if(style==='native')style=types[i];
      const b=cells[cell].getBoundingClientRect(),w=b.width;
      const total=style==='split'?2:style==='peel'?4:6;
      for(let j=0;j<total;j++){
        const s=document.createElement('i'),dir=j%2?-1:1;
        const seed=style==='seed';s.className='s-shard '+style;
        s.style.cssText='left:'+(b.left-box.left+w*.5)+'px;top:'+(b.top-box.top+w*.48)+'px;width:'+w*(seed?.1:.8)+'px;height:'+w*(seed?.17:.8)+'px;--tint:'+juiceColors[i];
        if(!seed){
          s.append(fruit(i));
          s.style.clipPath=style==='split'?'inset(0 '+(j?50:0)+'% 0 '+(j?0:50)+'%)':'inset(0 '+(75-25*j)+'% 0 '+(j*25)+'% round 30%)';
        }
        fx.append(s);
        const vx=dir*(.26+j*.13+i*.009),vy=.66+(j*7+i)%8*.16;
        const keys=Array.from({length:12},(_,u)=>{
          const t=u/11;
          return {transform:'translate(-50%,-50%) translate('+(w*t*vx)+'px,'+(w*(2.5*t*t-vy*1.72*t))+'px) rotate('+(dir*t*(seed?350:115+j*22))+'deg) rotateY('+(style==='peel'?t*215:0)+'deg)',opacity:min(1,3.6*(1-t))};
        });
        const a=s.animate(keys,{duration:(420+9*i)*factor*pace()});a.onfinish=a.oncancel=()=>s.remove();
      }
    }
  };
})();
