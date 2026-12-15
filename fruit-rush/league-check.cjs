'use strict';
const vm=require('vm'),fs=require('fs'), assert=require('assert/strict');
const engine=require(__dirname+'/engine'),expedition=require(__dirname+'/expedition'), FruitJournal=require(__dirname+'/journal');
const weeks=expedition.weekOf(FruitJournal.dayNumber());
const board=engine.generate(expedition.weeklyLevel(weeks));
const actions=[],session=engine.createState(board);
for(const pair of board.solution){if(engine.complete(session))break;engine.play(session,...pair);actions.push(['swap',...pair]);}
function instance(){
  const ui={},pending=[],stores={},packet=[];
  const $=id=>ui[id]??=( {open:true,hidden:false,children:[],value:'rookie',addEventListener(){},replaceChildren(...kids){this.children=kids;},close(){this.open=false;}});
  let conn, remote='', writes=0, conflict=false;
  const live={format:'Fruit Rush',version:1,progress:{1:2},supplies:{journal:{coins:15}},extras:{},run:null};
  const ctx={$,console,document:{addEventListener(){},createElement(){return {};}},
    profileBook:{active:'main'},profileStorage:k=>k,addEventListener(){},crypto:require('crypto').webcrypto,
    localStorage:{setItem(k,v){stores[k]=v;},getItem:k=>stores[k]??null},window:null,
    OrchardDevice:{raceOpen(){},raceClose(){},raceSend(x){pending.push(x);},hasCloudSave(){return true;},
      readCloudSave(){ctx.journeyCloudCompared(remote);},writeCloudSave(p,v){writes++;remote=v;ctx.journeyCloudStatus('Profile saved to the linked file.');}},
    TextEncoder,TextDecoder,Date,setTimeout(){},setInterval(){},clearInterval(){},WebSocket:class{
      constructor(){conn=this;this.readyState=1;}
      send(d){packet.push(d);}close(){}},
    number:String,compareRuns:(a,b)=>a.score-b.score,engine,expedition,FruitJournal,
    supplies:{expedition:{latest:{week:weeks,division:'rookie',actions}}},busy:false,weeklyWeek:null,activeRun:{},
    journeyCloudCompared(){},journeyCloudStatus(){},valleyCloudChanged(){conflict=true;},saveEnvelope:()=>live,
    start(id,practice,d,s,g,a,w,r,m){ctx.leagueRound();ctx.activeRun={id,practice,day:null,week:null,variant:m.variant,routeModifier:m.modifier,actions:[]};}
  };
  ctx.window=ctx;
  vm.runInNewContext(fs.readFileSync(__dirname+'/league.js','utf-8'),ctx);
  ctx.leaguePanel(1,0);
  return {ctx,$,pending,packet,live,cloud:()=>({writes,remote,conflict}),setRemote:s=>remote=s,
    connect(){ $('m-connect').onclick();conn.onopen(); conn.onmessage({data:[32,2,0,0]});conn.onmessage({data:[144,3,0,1,0]}); },
    receive(data){conn.onmessage({data});}};
}
const a=instance(),b=instance();
a.$('m-host').onclick();a.ctx.marketPacket('paired');b.ctx.marketPacket('paired');
b.ctx.marketPacket('packet:'+a.pending.shift());b.$('m-go').onclick();a.ctx.marketPacket('packet:'+b.pending.shift());
a.$('m-go').onclick();b.ctx.marketPacket('packet:'+a.pending.shift());
for(const {ctx} of [a,b]){
 assert.ok(ctx.leagueRace());
 const l=engine.routeLevel(engine.generate(ctx.activeRun.id),ctx.activeRun.variant);
 ctx.state=engine.createState(l);
 for(const pair of l.solution){if(engine.complete(ctx.state))break;engine.play(ctx.state,...pair);ctx.activeRun.actions.push(['swap',...pair]);}
 ctx.pearlProgress();
 const target=ctx===a.ctx?b:a;
 target.ctx.marketPacket('packet:'+(ctx===a.ctx?a:b).pending.shift());
 assert.match(target.$('market-live').textContent,/Rival .*100%/);
 ctx.leagueFinish(true);
}
a.ctx.marketPacket('packet:'+b.pending.shift());b.ctx.marketPacket('packet:'+a.pending.shift());
assert.match(a.$('m-earned').textContent,/Draw/);assert.match(b.$('m-earned').textContent,/Draw/);
a.connect();b.connect();
assert.equal(a.packet[0][0],16);assert.equal(a.packet[1][0],130);
const score=a.packet.at(-1);
b.receive(score.slice(0,5));b.receive(score.slice(5));assert.equal(b.$('m-world').children.length,2);
const friend=a.$('m-tag').textContent.split(' ').at(-1);b.$('m-peer').value=friend;b.$('m-add').onclick();
assert.equal(b.$('m-world').children.length,2);
b.$('m-add').onclick();assert.equal(b.$('m-world').children.length,1);
a.$('m-auto').checked=true;a.$('m-auto').onchange();assert.equal(a.cloud().writes,1);
a.$('home').open=false;a.live.progress[2]=3;a.ctx.marketSync();assert.equal(a.cloud().writes,2);
const incoming=JSON.parse(a.cloud().remote);incoming.extras={lost:{treasures:[1]}};a.setRemote(JSON.stringify(incoming));
a.live.progress[3]=2;a.ctx.marketSync();assert.equal(a.cloud().writes,2);assert.equal(a.cloud().conflict,true);
console.log('Two independent players completed a linked race. Verified replay scores, split MQTT packets, friends filter, sync and cloud conflict protection.');
