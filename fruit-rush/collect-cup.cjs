'use strict';
// Carry public replay proofs from the last successful build into this APK.
// Network access is optional. The core offline game never depends on a broker.
const fs=require('node:fs'),cup=require('./cup-core'),ex=require('./expedition');
const [target,html]=process.argv.slice(2),now=ex.weekOf(Math.floor(Date.now()/86400000));
const rows=new Map();
function take(r){
  if(rows.size<4000||rows.has(cup.key(r)))cup.add(rows,cup.verify(r,now));
}
if(fs.existsSync(target))for(const row of JSON.parse(fs.readFileSync(target,'utf8')))take(row);
let client;
function finish(){
  client?.stop();
  const compact=JSON.stringify([...rows.values()]);
  fs.writeFileSync(target,compact);
  const raw=fs.readFileSync(html,'utf8');
  fs.writeFileSync(html,raw.replace('</head>','<script>window.cupArchive='+compact+'</script></head>'));
  console.log('Verified Cup entries carried forward:',rows.size);
  setTimeout(()=>process.exit(0),500).unref();
}
try{
  client=cup.connect({receive:take,change(ok,s){console.log(s);}});
  setTimeout(finish,8000);
}catch{finish();}
