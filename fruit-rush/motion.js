'use strict';
(() => {
  const {prefs,save,names}=Pearl;
  const defaults={spin:'natural',tilt:'off',refresh:'auto',flex:'juicy'};
  const flex=[77,52,49,45,69,66,26,74,15,38,25,59,64,42,48];
  const shape=[.58,.55,.64,.68,.65,.62,.38,.53,.44,.57,.43,.26,.54,.55,.69];
  const on=()=>!motionOff()&&document.body.dataset.graphics!=='economy'&&!document.body.classList.contains('valley-lowflash');
  const fruitSelect=$('p-fruit');
  fruitSelect.replaceChildren(...names.map((f,i)=>new Option(f,i)));
  const softness=i=>(prefs['bend'+i]??flex[i])*.0019*(prefs.flex==='off'?0:prefs.flex==='soft'?.56:1);
  for(const [key,initial] of Object.entries(defaults)){
    const el=$('p-'+key);
    el.value=prefs[key]??initial;if(!el.value)el.value=initial;prefs[key]=el.value;
    el.onchange=()=>{prefs[key]=el.value;save();pearlDisplay();};
  }
  window.pearlHardware=message=>{$('p-device').textContent=message;};
  let lastRequest='';
  window.pearlDisplay=(force=false)=>{
    const powered=on();
    const tilt=powered&&prefs.tilt!=='off'&&document.body.dataset.reflection!=='off';
    document.body.dataset.pearlTilt=tilt?prefs.tilt:'off';
    const cap=prefs.refresh==='auto'?(powered?120:0):Number(prefs.refresh)||0;
    const next=tilt+'-'+cap;
    if(force!==true&&lastRequest===next)return;
    lastRequest=next;
    if(window.OrchardDevice?.display)OrchardDevice.display(tilt,cap);
    else pearlHardware('Tilt and refresh settings apply in the Android game.');
  };
  window.pearlLight=value=>{
    const [x,y]=value.split(',').map(Number);
    if(!Number.isFinite(x+y))return;
    document.body.style.setProperty('--pearl-x',Math.min(72,Math.max(27,48-x*.26))+'%');
    document.body.style.setProperty('--pearl-y',Math.min(62,Math.max(24,39+y*.22))+'%');
  };
  window.addEventListener('resize',()=>pearlDisplay(true));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)pearlDisplay(true);});
  new MutationObserver(()=>pearlDisplay()).observe(document.body,{attributes:true,attributeFilter:['data-graphics','data-reflection','class']});
  function sample(){
    const i=+fruitSelect.value;
    $('p-stage').replaceChildren(fruit(i));
    $('p-factor').textContent=($('p-bend').value=prefs['bend'+i]??flex[i])+'%';
  }
  fruitSelect.onchange=sample;
  $('p-bend').oninput=()=>{prefs['bend'+fruitSelect.value]=+$('p-bend').value;$('p-factor').textContent=$('p-bend').value+'%';save();};
  $('p-preview').onclick=()=>{
    const f=$('p-stage').firstChild,n=softness(+fruitSelect.value);
    if(on()&&f?.animate)f.animate([{transform:'translateY(-21%)'},{transform:'translateY(14%) rotateY(30deg) scale('+(1+n)+','+(1-n)+')',offset:.45},{transform:'translateY(-6%) scale('+(1-n*.4)+','+(1+n*.4)+')'},{transform:'none'}],{duration:630});
    window.marketPulse?.(+fruitSelect.value,null,true);
  };
  window.pearlOptions=()=>{sample();pearlDisplay(true);};
  window.pearlImpact=frame=>{
    if(!on()||prefs.flex==='off')return;
    const moved=new Set(frame.moved.map(it=>it[0]));
    for(const [i,depth] of frame.moved){
      const j=i+8;
      if(j>=64||moved.has(j)||frame.board[j]<0)continue;
      const softnessHere=softness(engine.color(frame.board[j]))*Math.min(1.5,Math.sqrt(depth)*.78);
      if(!softnessHere)continue;
      const token=cells[j].firstChild;
      token.animate?.([{scale:'1 1'},{scale:(1+softnessHere)+' '+(1-softnessHere),offset:.35},{scale:(1-softnessHere*.45)+' '+(1+softnessHere*.45),offset:.7},{scale:'1 1'}],{delay:100*pace(),duration:138*pace()});
    }
  };

  // A textured relief mesh per silhouette. Each vertex's depth comes from
  // distance to the nearest skin edge, with separate thickness for each fruit.
  const layer=document.createElement('canvas');layer.className='pearl-roll';
  let gl,program,indexCount,off=false,resources=new Map();
  function buffer(bind,data){
    const target=gl.createBuffer();gl.bindBuffer(bind,target);gl.bufferData(bind,data,gl.STATIC_DRAW);return target;
  }
  const N=44;
  function setup(){
    gl=layer.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
    if(!gl)throw Error();
    const vs='attribute vec3 pos;varying vec2 uv;varying float shine;uniform vec2 angle,center,size,stretch;void main(){uv=pos.xy; vec3 p=vec3(pos.xy-.5,pos.z);float a=angle.x,b=angle.y; p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;p.yz=mat2(cos(b),-sin(b),sin(b),cos(b))*p.yz;shine=.97+.26*p.z-.33*(angle.x*p.x+angle.y*p.y);gl_Position=vec4(center+size*p.xy*stretch,-p.z,1.);}';
    const fs='precision mediump float;varying vec2 uv;varying float shine;uniform sampler2D skin;void main(){vec4 t=texture2D(skin,uv);if(t.a<.015)discard; gl_FragColor=vec4(t.rgb*shine,t.a);}';
    program=gl.createProgram();
    for(const [type,s] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const shader=gl.createShader(type);gl.shaderSource(shader,s);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error();
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error();
    gl.useProgram(program);
    const faces=[];
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const a=y*(N+1)+x,b=a+N+1;faces.push(a,b,a+1,b,b+1,a+1);
    }
    indexCount=faces.length;buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(faces));
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
  }
  function load(i){
    if(resources.has(i))return resources.get(i);
    const img=FruitArt.sprite(i,288), c=document.createElement('canvas');c.width=c.height=N+1;
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0,N+1,N+1);
    const bytes=ctx.getImageData(0,0,N+1,N+1).data;
    const heights=Array.from({length:(N+1)**2},(_,j)=>bytes[j*4+3]>158?N:0),stride=N+1;
    for(const delta of [1,-1])for(let k=0;k<heights.length;k++){
      const j=delta>0?k:heights.length-k-1;
      heights[j]=Math.min(heights[j],1+(heights[j-delta]||0),1+(heights[j-delta*stride]||0));
    }
    const vertices=[];
    heights.forEach((h,j)=>vertices.push((j%stride)/N,Math.floor(j/stride)/N,shape[i]*Math.sqrt(h/N)*.76));
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    const vbo=buffer(gl.ARRAY_BUFFER,new Float32Array(vertices));
    const entry={tex,vbo};resources.set(i,entry);return entry;
  }
  window.pearlSwap=async(a,b,dx,dy,failed,duration)=>{
    if(!on()||prefs.spin==='off'||[a,b].some(i=>cells[i].classList.contains('prism')))return false;
    const tokens=[a,b].map(i=>cells[i].firstChild);
    const rects=tokens.map(f=>f.getBoundingClientRect());
    const w=rects[0].width,h=rects[0].height;
    if(!w||!h)return false;
    const roll=prefs.spin==='bold'?.69:.43;
    const ids=tokens.map(f=>Number(f.dataset.color));
    try{
      if(off)throw Error();
      if(!gl)setup();
      if(gl.isContextLost())throw Error();
      const meshes=ids.map(load);
      const left=Math.min(...rects.map(r=>r.left))-w*.3,top=Math.min(...rects.map(r=>r.top))-h*.3;
      const width=w*1.6+Math.abs(dx),height=h*1.6+Math.abs(dy);
      const dpi=Math.min(devicePixelRatio,3);
      layer.width=Math.ceil(width*dpi);layer.height=Math.ceil(height*dpi);
      Object.assign(layer.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
      const attr=gl.getAttribLocation(program,'pos');
      gl.viewport(0,0,layer.width,layer.height);
      const param=(k,x,y)=>gl.uniform2f(gl.getUniformLocation(program,k),x,y);
      gl.enableVertexAttribArray(attr);document.body.append(layer);
      const paint=t=>{
        const p=failed?.48*Math.sin(t*Math.PI):t*t*(3-2*t),arc=Math.sin(Math.PI*t);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        for(let i=0;i<2;i++){
          const sign=i?-1:1,r=rects[i];
          const bump=softness(ids[i])*Math.pow(arc,6);
          const cx=r.left-left+r.width/2+dx*sign*p+dy*sign*arc*.16;
          const cy=r.top-top+r.height/2+dy*sign*p-dx*sign*arc*.16;
          param('center',2*cx/width-1,1-2*cy/height);
          param('size',2*r.width/width,-2*r.height/height);
          param('angle',Math.sign(dx)*arc*sign*roll,Math.sign(dy)*arc*sign*roll);
          param('stretch',1+(dy?bump:-bump),1+(dy?-bump:bump));
          gl.bindTexture(gl.TEXTURE_2D,meshes[i].tex);gl.bindBuffer(gl.ARRAY_BUFFER,meshes[i].vbo);
          gl.vertexAttribPointer(attr,3,gl.FLOAT,false,0,0);
          gl.drawElements(gl.TRIANGLES,indexCount,gl.UNSIGNED_SHORT,0);
        }
      };
      paint(0);tokens.forEach(f=>f.style.visibility='hidden');
      await new Promise((resolve,reject)=>{
        const begin=performance.now();
        function draw(now){
          try{const t=Math.min(1,Math.max(0,(now-begin)/duration));paint(t);if(t>=1)resolve();else requestAnimationFrame(draw);}
          catch(e){reject(e);}
        }
        requestAnimationFrame(draw);
      });
    }catch{
      off=true;layer.remove();
      await Promise.all(tokens.map((f,i)=>{
        f.style.visibility='';
        const sign=i?-1:1;
        const to='translate('+dx*sign+'px,'+dy*sign+'px)';
        const mid='perspective(320px) translate('+dx*.5*sign+'px,'+dy*.5*sign+'px) rotate'+(dx?'Y':'X')+'('+roll*sign*65+'deg)';
        return f.animate([{transform:'none'},{transform:mid},{transform:failed?'none':to}],{duration}).finished.catch(()=>{});
      }));
    }finally{layer.remove();tokens.forEach(f=>f.style.visibility='');}
    return true;
  };
  sample();pearlDisplay();
})();
