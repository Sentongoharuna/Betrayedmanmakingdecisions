'use strict';
const vm=require('node:vm'),fs=require('node:fs'), assert=require('node:assert/strict');
const load=n=>require(__dirname+'/'+n);
const engine=load('engine'),expedition=load('expedition'), FruitJournal=load('journal');
const peers=[];
class Socket{
  constructor(){this.readyState=1;peers.push(this);}
  send(d){
    if(d[0]!==49)return;
    for(const p of peers){
      let split=d.slice(0,3).buffer; p.onmessage({data:split});p.onmessage({data:d.slice(3).buffer});
    }
  }
  close(){}
  init(){this.onopen();this.onmessage({data:Uint8Array.from([32,2,0,0,144,3,0,1,0]).buffer});}
}
function instance(role){
  const ui={},stores={};
  const $=id=>ui[id]??=({open:true,value:'',children:[],append(x){this.children.push(x)},replaceChildren(...a){this.children=a},close(){this.open=false;}});
  const ctx={$,console,document:{addEventListener(){},createElement(){return {};}},
    profileStorage:k=>k,crypto,Option:class{},setMessage(){},OrchardAudio:{play(){}},
    localStorage:{setItem(k,v){stores[k]=v;},getItem:k=>stores[k]??null},window:null,
    TextEncoder,TextDecoder,Date,setTimeout,setInterval,clearTimeout,clearInterval,WebSocket:Socket,
    number:String,engine,expedition,FruitEngine:engine,OrchardExpedition:expedition,FruitJournal,pearlTag:'ACAB000'+role,
    supplies:{water:0,giants:0,harvest:0},Pearl:{save:()=>true,cupClaims:[]},activeRun:{},persistSupplies(){},finished:true,
    start(id,practice,d,s,g,a,w,r,m){
      let l=engine.routeBoard(engine.generate(id),m.variant,m.modifier),state=engine.createState(l),actions=[];
      for(let pair of l.solution){if(engine.complete(state))break;assert.ok(engine.play(state,...pair));actions.push(['swap',...pair]);}
      ctx.activeRun={actions};
    }
  };
  ctx.window=ctx;vm.createContext(ctx);
  for(const f of ['cup-core','cup'])vm.runInContext(fs.readFileSync(__dirname+'/'+f+'.js','utf8'),ctx);
  $('c-team').value='HARVEST';$('c-role').value=String(role);$('c-team').oninput();$('c-connect').onclick();peers.at(-1).init();
  return ctx;
}
const users=[0,1,2,3].map(instance);
for(let ctx of users){ctx.$('c-play').onclick();ctx.cupReview(true,ctx.$('post'));ctx.$('summit').open=true;}
setTimeout(()=>{
 for(const ctx of users){
   const {$}=ctx;ctx.cupPanel();assert.match($('c-board').children[0].textContent,/4\/4/);
   for(const b of $('c-chests').children){assert.equal(b.disabled,false);b.onclick();b.onclick();}
   assert.deepEqual(ctx.supplies,{water:1,harvest:1,giants:1});
   assert.ok($('c-chests').children.every(x=>x.disabled));
   $('c-connect').onclick();
 }
 console.log('4 separate sessions on simulated relay, split MQTT packets, 4/4 replays and all 12 rewards without double claims passed');
},200);
