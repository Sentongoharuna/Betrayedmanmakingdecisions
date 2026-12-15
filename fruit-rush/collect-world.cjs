'use strict';
// This process runs without a repository write token. Replay before admitting any score.
const fs=require('fs'),rank=require('./standings'),client=require('./cup-core'),ex=require('./expedition');
const [target,html]=process.argv.slice(2),week=ex.weekOf(Math.floor(Date.now()/86400000));
const pool=new Map(),inbox=[];
function queue(row){if(inbox.length<5000)inbox.push(row);}
async function load(rows){
  if(!Array.isArray(rows))throw Error('Invalid standings file');
  for(const row of rows.slice(0,5000)){
    const r=await rank.check(row,week);
    if(r&&(pool.size<5000||pool.has(rank.id(r))))rank.add(pool,r);
  }
}
(async()=>{
  let relay;
  try{relay=client.connect({signed:true,receive:queue,change(ok,s){console.log('World Cup:',s);}});}catch{}
  const wait=new Promise(done=>setTimeout(done,7500));
  if(fs.existsSync(target))await load(JSON.parse(fs.readFileSync(target,'utf8')));
  try{
    const response=await fetch(rank.url,{signal:AbortSignal.timeout(6500)});
    if(response.ok)await load(await response.json());
  }catch{console.log('Using last verified release.');}
  await wait;relay?.stop();await load(inbox);
  const verified=[...pool.values()].sort((a,b)=>rank.id(a).localeCompare(rank.id(b)));
  const data=JSON.stringify(verified);
  if(data.includes('<'))throw Error('Unexpected content');
  fs.writeFileSync(target,data);
  fs.writeFileSync(html,fs.readFileSync(html,'utf8').replace('</head>','<script>window.official25='+data+'</script></head>'));
  console.log('Authenticated archived profiles by week and division:',verified.length);
  setTimeout(()=>process.exit(0),300).unref();
})().catch(e=>{console.error(e);process.exit(1);});
