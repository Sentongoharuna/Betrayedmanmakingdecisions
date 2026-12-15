const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const engine=require(__dirname+'/engine'),expedition=require(__dirname+'/expedition'),FruitJournal=require(__dirname+'/journal');
function game(){
 const ui={},storage={},queue=[];
 const $=id=>ui[id]??={id,open:true,hidden:false,children:[],style:{},before(){},dataset:{},value:'',addEventListener(){},
  append(...items){this.children.push(...items)},close(){this.open=false;},showModal(){this.open=true;},
  setAttribute(k,v){this[k]=v;},replaceChildren(...items){this.children=items;this.value=items[0]?.value||'';},
  get options(){return this.children;}};
 const ctx={window:null,document:{addEventListener(){},createElement:n=>$(n+'_'+Math.random()),body:{append(){}},createTextNode:t=>t},Option:class{constructor(name,value){this.text=name;this.value=String(value);}},
    $,crypto:require('node:crypto').webcrypto,console,profileStorage:k=>k,localStorage:{setItem(k,v){storage[k]=v;},getItem:k=>storage[k]??null},
    engine,expedition,FruitJournal,nutrition:require(__dirname+'/fruit-guide.js'),unlocked:1,number:String,fruit:i=>i,
    supplies:{expedition:{routes:[]},giants:0,harvest:0},persistSupplies(){},OrchardAudio:{play(){}},pearlSend:(type,body)=>queue.push({type,body}),pearlPaired:()=>true};
 ctx.window=ctx;
 for(const file of ['festival.js','nearby.js'])vm.runInNewContext(fs.readFileSync(__dirname+'/'+file,'utf8'),ctx);
 ctx.Pearl.album().qty[2]=3;ctx.Pearl.album().qty[5]=2;
 ctx.pearlTrading();
 return {ctx,queue,storage,$};
}
const a=game(),b=game();
const qty=x=>x.ctx.Pearl.album().qty;
const offer=()=>{
 a.$('pearl-offer').value='2';a.$('pearl-want').value='5';
 a.$('pearl-send').onclick();
 b.ctx.pearlTradePacket(a.queue.shift().body);
};
offer();b.$('pearl-no').onclick();a.ctx.pearlTradePacket(b.queue.shift().body);
assert.equal(qty(a)[2],3);assert.equal(qty(b)[5],2);
offer();b.$('pearl-yes').onclick();const response=b.queue.shift().body;
a.ctx.pearlTradePacket(response);a.ctx.pearlTradePacket(response);
assert.equal(qty(a)[2],2);assert.equal(qty(b)[5],1);assert.equal(qty(a)[5],3);assert.equal(qty(b)[2],4);
offer();a.ctx.pearlTradePacket(b.queue.shift().body);assert.equal(qty(b)[5],1);
console.log('Verified peer trade approval, refusal, repeated confirmation and last copy protection.');
a.ctx.pearlRecord('DEADBEEF',FruitJournal.dayNumber(),'rookie',4500);
a.ctx.pearlRecord('DEADBEEF',FruitJournal.dayNumber(),'rookie',3100);
a.ctx.pearlRecord('C0DEC0DE',FruitJournal.dayNumber()-26,'rookie',1300);
const read=()=>expedition.extras({festival:JSON.parse(a.storage[expedition.extraKeys.festival])}).festival;
let snap=read();assert.deepEqual(Object.values(snap.history),[4500,1300]);
a.$('p-division').value='r';a.$('p-window').value='day';a.$('p-window').onchange();assert.equal(a.$('p-table').children.length,1);
a.$('p-window').value='all';a.$('p-window').onchange();assert.equal(a.$('p-table').children.length,2);
a.$('pearl-deck').onclick();a.$('p-grid').children[2].onclick();
a.$('p-cash').onclick();a.$('p-cash').onclick();assert.equal(qty(a)[2],1);
a.$('p-grid').children[5].onclick();a.$('p-cash').onclick();a.$('p-cash').onclick();assert.equal(qty(a)[5],1);
assert.ok(a.ctx.Pearl.album().points>=6);
a.$('p-chest').onclick();assert.equal(a.ctx.supplies.harvest,1);assert.equal(qty(a)[0],1);
qty(a).fill(1);a.$('p-finish').onclick();a.$('p-finish').onclick();assert.equal(a.ctx.supplies.giants,2);
assert.equal(read().collections[a.ctx.Pearl.month()].claimed,true);
console.log('Verified rank archive, day filtering, points, targeted chest, one-time Giant and save round trip.');
for(let k of engine.festival){
 for(const n of [1,16,18,999,8937,10000])for(const m of ['quick','standard','clean']){
 const l=engine.routeBoard(engine.generate(n),k,m),s=engine.createState(l),actions=[];
 const run={id:n,day:null,week:null,variant:k,routeModifier:m,actions,boardProof:engine.boardFingerprint(l)};
 for(const p of l.solution){engine.play(s,...p);actions.push(['swap',...p]);if(engine.complete(s))break;}
 assert.equal(expedition.replay(run).won,true);assert.equal(expedition.openChallenge(expedition.packChallenge(n,k,'standard')).rules,23);
 }}
console.log('All 72 additional challenge/replay trials passed.');

