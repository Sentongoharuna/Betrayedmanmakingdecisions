'use strict';
(() => {
  const device=window.OrchardDevice;
  const info=s=>{$('m-lan-msg').textContent=s;};
  const address=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3}):(\d{4,5})$/;
  function privateRoom(s){
    const parts=address.exec(s);
    if(!parts)return false;
    const [a,b,c,d,port]=parts.slice(1).map(Number);
    return b<256&&c<256&&d<256&&port>=1024&&port<=65535&&(a===10||a===192&&b===168||a===172&&b>=16&&b<=31);
  }
  let searching=false;
  const found=new Map();
  function stop(){
    if(searching)device?.rooms?.(false);
    searching=false;found.clear();$('pearl-hosts').replaceChildren();
    $('pearl-find').textContent='Find nearby hosts';
  }
  $('pearl-find').disabled=!device?.rooms;
  $('pearl-find').onclick=()=>{
    if(searching){stop();info('Search stopped');return;}
    if(pearlPaired()){info('Disconnect from this race first.');return;}
    searching=true;info('Looking for hosts on this Wi-Fi…');
    $('pearl-find').textContent='Stop searching';device.rooms(true);
  };
  window.pearlFound=s=>{
    if(!searching)return;
    if(s==='error'){stop();info('Discovery unavailable. Use the host QR or address.');return;}
    if(!privateRoom(s)||found.has(s)||found.size>=12)return;
    const b=document.createElement('button');b.textContent='Join · '+s;
    b.onclick=()=>{stop();$('m-room').value=s+'#';$('m-room').focus();info('Type the six digits from your host, then tap Join.');};
    found.set(s,b);$('pearl-hosts').append(b);info('Select a room and enter its private code.');
  };
  $('market').addEventListener('close',stop);
  window.pearlInvite=room=>{
    stop();
    const qr=forge.qr('FR:'+room);
    if(!qr)return;
    const c=$('pearl-qr'),g=c.getContext('2d');
    c.hidden=false;g.fillStyle='#fff';g.fillRect(0,0,264,264);g.fillStyle='#122721';
    qr.forEach((row,y)=>row.forEach((bit,x)=>{if(bit)g.fillRect((4+x)*8,(4+y)*8,8,8);}));
  };
  const camera=document.createElement('button'),video=document.createElement('video');
  camera.textContent='Scan live QR';camera.className='m-wide';camera.id='live-camera';
  video.playsInline=video.muted=true;video.hidden=true;video.style.cssText='width:100%;max-height:38vh';
  $('pearl-scan').before(camera,video);
  let stream,scanTimer,waiting=false;
  function release(){
    waiting=false;clearTimeout(scanTimer);
    stream?.getTracks().forEach(t=>t.stop());stream=null;
    video.srcObject=null;video.hidden=true;camera.textContent='Scan live QR';
  }
  function read(){
    if(!stream)return;
    if(video.readyState>=2){
      const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
      c.width=Math.min(720,video.videoWidth);c.height=Math.round(c.width*video.videoHeight/video.videoWidth);
      ctx.drawImage(video,0,0,c.width,c.height);
      const code=window.jsQR(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height)?.data;
      if(/^FR:[.\d:]+#\d{6}$/.test(code)&&privateRoom(code.slice(3,-7))){
        release();stop();$('m-room').value=code.slice(3);info('Room found · tap Join to confirm.');return;
      }
    }
    scanTimer=setTimeout(read,165);
  }
  camera.onclick=async()=>{
    if(waiting||stream){release();return;}
    try{
      if(!window.jsQR)throw Error();
      waiting=true;camera.textContent='Cancel camera';
      const next=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
      if(!waiting||!$('market').open||document.hidden){next.getTracks().forEach(t=>t.stop());release();return;}
      stream=next;video.srcObject=stream;video.hidden=false;await video.play();camera.textContent='Stop camera';read();
    }catch{release();info('Camera unavailable · choose a room photo or use the address.');}
  };
  $('market').addEventListener('close',release);
  $('m-tabs').addEventListener('click',release);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
  const scan=$('pearl-image');
  $('pearl-scan').onclick=()=>{if(!window.jsQR){info('Image scanning is available in the Android package.');return;}scan.click();};
  scan.onchange=async()=>{
    const file=scan.files[0];scan.value='';if(!file)return;
    try{
      if(!/^image\//.test(file.type)||file.size>20000000)throw Error();
      const img=await createImageBitmap(file),scale=Math.min(1,1440/Math.max(img.width,img.height));
      const c=document.createElement('canvas');c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);
      const g=c.getContext('2d');g.drawImage(img,0,0,c.width,c.height);img.close();
      const code=window.jsQR(g.getImageData(0,0,c.width,c.height).data,c.width,c.height)?.data;
      if(!/^FR:[.\d:]+#\d{6}$/.test(code)||!privateRoom(code.slice(3,-7)))throw Error();
      stop();$('m-room').value=code.slice(3);info('Room invitation ready. Tap Join to confirm.');
    }catch{info('No valid room invitation found. Choose a clear photo or type the address.');}
  };
  let pending=null,proposal=null;
  const request=s=>{$('pearl-request').textContent=s;};
  function resetTrade(){
    pending=proposal=null;$('pearl-decision').hidden=true;
    $('pearl-send').disabled=false;$('m-go').disabled=false;
  }
  window.pearlDisconnect=()=>{
    resetTrade();stop();$('pearl-qr').hidden=true;$('pearl-trades').hidden=true;request('');
  };
  function proposed(p){
    return p&&p.period===Pearl.month()&&Number.isInteger(p.give)&&p.give>=0&&p.give<15&&
      Number.isInteger(p.get)&&p.get>=0&&p.get<15&&p.get!==p.give&&/^[a-f0-9]{16}$/.test(p.id);
  }
  window.pearlTrading=which=>{
    if(!pearlPaired()){
      info('Host or join a nearby room to request a card before racing.');
      if(Number.isInteger(which))$('pearl-want').dataset.pick=which;
      return;
    }
    stop();$('pearl-qr').hidden=true;$('pearl-trades').hidden=false;
    const q=Pearl.album().qty;
    const spare=Pearl.names.flatMap((n,i)=>q[i]>1?[new Option(n+' × '+(q[i]-1),i)]:[]);
    $('pearl-offer').replaceChildren(...spare);
    $('pearl-want').replaceChildren(...Pearl.names.map((n,i)=>new Option(n+(q[i]?'':' · missing'),i)));
    $('pearl-want').value=which??$('pearl-want').dataset.pick??Math.max(0,q.indexOf(0));
    $('pearl-send').disabled=!spare.length||!!pending||!!proposal;
    if(!spare.length)request('Win another copy of a card to offer a spare.');
  };
  const send=(kind,p)=>pearlSend('trade',{kind,p});
  function apply(p,outgoing){
    if(!proposed(p))return false;
    const q=Pearl.album().qty,give=outgoing?p.give:p.get,get=outgoing?p.get:p.give;
    if(q[give]<2)return false;
    q[give]--;q[get]++;
    if(!Pearl.save()){q[get]--;q[give]++;return false;}
    resetTrade();pearlTrading();request('Received '+Pearl.names[get]+' for '+Pearl.names[give]+'.');return true;
  }
  $('pearl-send').onclick=()=>{
    if(!pearlPaired()||pending||proposal)return;
    const give=+$('pearl-offer').value,get=+$('pearl-want').value;
    if(give===get||Pearl.album().qty[give]<2){request('Offer a spare for a different fruit.');return;}
    const id=[...crypto.getRandomValues(new Uint8Array(8))].map(b=>b.toString(16).padStart(2,'0')).join('');
    pending={give,get,id,period:Pearl.month()};
    send('ask',pending);$('pearl-send').disabled=$('m-go').disabled=true;request('Waiting for your friend to accept. Disconnect to cancel.');
  };
  window.pearlTradePacket=body=>{
    const p=body?.p;
    if(!proposed(p))return;
    if(body.kind==='ask'){
      if(pending||proposal||Pearl.album().qty[p.get]<2||!$('market').open){send('no',p);return;}
      proposal=p;$('pearl-decision').hidden=false;$('pearl-send').disabled=$('m-go').disabled=true;
      request('Your friend requests '+Pearl.names[p.get]+' in exchange for '+Pearl.names[p.give]+'.');
    }else if(pending&&pending.id===p.id){
      if(body.kind==='yes'&&apply(pending,true))return;
      resetTrade();pearlTrading();request('Trade unavailable or declined.');
    }
  };
  $('pearl-yes').onclick=()=>{
    const p=proposal;if(!p||!pearlPaired())return;
    if(apply(p,false))send('yes',p);else $('pearl-no').click();
  };
  $('pearl-no').onclick=()=>{if(proposal)send('no',proposal);resetTrade();pearlTrading();request('Trade declined.');};
})();
