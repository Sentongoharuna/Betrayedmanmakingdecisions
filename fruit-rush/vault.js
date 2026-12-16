'use strict';
const Vault26=(()=>{
  const max=32000000,encoder=new TextEncoder(),header=encoder.encode('FRV1');
  function signal(a){
    let peak=0,sum=0,clipped=0;
    for(const v of a){peak=Math.max(peak,Math.abs(v));sum+=v*v;if(Math.abs(v)>=.986)clipped++;}
    const db=20*Math.log10(Math.max(.00001,Math.sqrt(sum/Math.max(1,a.length))));
    return {peak,clipped,db,label:clipped?'Clipping · step back':db<-42?'Very quiet · move closer':db>-7?'Loud · lower your voice':'Good level'};
  }
  function ends(a,hz){
    const stride=Math.round(hz*.01),limit=Math.max(.007,signal(a).peak*.075);
    let start=a.length,end=0;
    for(let j=0;j<a.length;j+=stride){
      let value=0;
      for(let i=j;i<Math.min(a.length,j+stride);i++)value+=a[i]*a[i];
      if(Math.sqrt(value/stride)>limit){start=Math.min(start,j);end=j+stride;}
    }
    if(start>=end)return [0,1];
    const from=Math.max(0,start/hz-.06),to=Math.min(a.length/hz,end/hz+.11);
    return to-from<.12?[0,1]:[from*hz/a.length,to*hz/a.length];
  }
  const valid=cut=>Array.isArray(cut)&&cut.length===2&&cut.every(Number.isFinite)&&cut[0]>=0&&cut[1]<=1&&cut[1]>cut[0];
  async function key(pass,salt){
    if(typeof pass!=='string'||pass.length<10||pass.length>160)throw Error('Use 10 to 160 characters.');
    const seed=await crypto.subtle.importKey('raw',encoder.encode(pass),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},seed,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function pack(pass,rows){
    if(!rows.length)throw Error('There are no recordings to export.');
    const records=rows.map(({id,clip,cut,date})=>({id,cut,date,size:clip.size,type:clip.type.slice(0,100)}));
    const json=encoder.encode(JSON.stringify(records));
    const length=new Uint8Array(4);new DataView(length.buffer).setUint32(0,json.length);
    const payload=new Blob([length,json,...rows.map(r=>r.clip)]);
    if(payload.size>max-48)throw Error('Over 32 MB. Choose one language or phrase at a time.');
    const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
    const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:header},await key(pass,salt),await payload.arrayBuffer());
    return new Blob([header,salt,iv,data],{type:'application/octet-stream'});
  }
  async function unpack(pass,file){
    if(file.size>max||file.size<55)throw Error();
    const bytes=new Uint8Array(await file.arrayBuffer());
    if(!header.every((v,i)=>v===bytes[i]))throw Error();
    const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(20,32),additionalData:header},await key(pass,bytes.slice(4,20)),bytes.subarray(32));
    const size=new DataView(raw).getUint32(0);
    if(size>40000)throw Error();
    const list=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,size)));
    if(!Array.isArray(list)||!list.length||list.length>84)throw Error();
    const seen=new Set();let start=4+size;
    const entries=list.map(({id,cut,type,size:n,date})=>{
      if(typeof id!=='string'||! /^(en|lg)-(\d|1[0-3])(-take[12])?$/.test(id)||seen.has(id)||!valid(cut)||
        !Number.isInteger(n)||n<150||n>4500000||typeof type!=='string'||type.length>100)throw Error();
      seen.add(id);
      const clip=new Blob([new Uint8Array(raw,start,n)],{type:type.startsWith('audio/')?type:'audio/webm'});
      start+=n;return {id,cut,clip,date:Number.isSafeInteger(date)&&date>0&&date<=Date.now()?date:0};
    });
    if(start!==raw.byteLength)throw Error();
    return entries;
  }
  return {signal,ends,valid,pack,unpack};
})();
if(typeof module!=='undefined')module.exports=Vault26;
