'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright-core');
const game = require('./engine.js');

const file = process.argv[2];
const target = process.argv[3];
const goldens = process.env.ORCHARD_GOLDENS_FILE ?? path.join(__dirname, 'visual-goldens.json');
const reference = fs.existsSync(goldens) ? JSON.parse(fs.readFileSync(goldens, 'utf8')) : {};
const record = process.env.ORCHARD_REFRESH_GOLDENS === '1';
const layout = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'fold', width: 620, height: 885 },
  { name: 'tablet', width: 1024, height: 768 }
];

async function sample(page, bytes) {
  return page.evaluate(async data => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + data;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 20;
    canvas.height = 28;
    const context = canvas.getContext('2d');
    context.drawImage(img, 0, 0, 20, 28);
    const pixels = context.getImageData(0, 0, 20, 28).data;
    return Array.from({ length: 560 }, (_, index) => {
      const offset = index * 4;
      return Math.round((pixels[offset] * .21 + pixels[offset + 1] * .72 + pixels[offset + 2] * .07) / 8);
    });
  }, bytes.toString('base64'));
}

async function capture(page, key) {
  const result = await page.screenshot({ path: path.join(target, key + '.png'), animations: 'disabled' });
  const actual = await sample(page, result);
  if (record) { reference[key] = actual; return; }
  const expected = reference[key];
  assert.equal(expected?.length, actual.length, 'No approved reference for ' + key);
  const average = actual.reduce((sum, pixel, index) => sum + Math.abs(pixel - expected[index]), 0) / actual.length;
  assert.ok(average <= 2.7, key + ' differs from the visual reference by ' + average.toFixed(2));
}

async function verifyRoundLimits(browser,url) {
  const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  const shot=name=>p.screenshot({path:path.join(target,'limits-'+name+'.png')});
  const fresh=async id=>{
    await p.waitForFunction(n=>level.number===n && !finished && !busy && !document.querySelector('dialog[open]'),
      id,{timeout:10000});
    assert.equal(await p.evaluate(()=>activeRun.deadline>Date.now() && state.swaps===0 &&
      state.moves===level.moves && !activeRun.expired && !document.getElementById('level-clock').hidden),true);
  };
  try {
    await p.goto(url);
    await p.locator('[data-setting="autoNext"]').click();
    await p.locator('#home-play').click();
    await fresh(1);
    await p.evaluate(async()=>{
      for (const pair of level.solution) {if(finished)break;await trySwap(...pair);}
    });
    assert.equal(await p.evaluate(()=>finished && progress[1]>0),true);
    await fresh(2);
    // A legal pair and an invalid pair cost exactly one move altogether.
    assert.equal(await p.evaluate(async()=>{
      const initial=state.moves;
      const a=state.board.findIndex((v,i)=>i%8<7 && !engine.play(engine.cloneState(state),i,i+1));
      if(a<0)return false;
      await trySwap(a,a+1);
      if(state.moves!==initial)return false;
      await trySwap(...level.solution[0]);
      return state.moves===initial-1 && state.swaps===1;
    }),true);
    await p.evaluate(()=>{activeRun.deadline=Date.now()+2100;window.orchardClock.check();});
    await p.waitForFunction(()=>document.getElementById('time-left').textContent==='0:02');
    await shot('warning');
    await p.waitForFunction(()=>finished && activeRun.expired && document.getElementById('result').open);
    assert.equal(await p.evaluate(()=>!progress[2] && state.moves>0 && unlocked===3 &&
      document.getElementById('time-left').textContent==='0:00' && !journal.coinClaims.includes('campaign:2')),true);
    await shot('timeout');
    await fresh(3);
    // Real legal swaps that deliberately leave every crate standing.
    await p.evaluate(async()=>{
      for(let i=0;i<level.moves && !finished;i++){
        const move=engine.legalMoves(state.board).find(pair=>{
          const test=engine.cloneState(state);
          return engine.play(test,...pair) && test.broken===0;
        });
        if(!move)throw Error('Missing crate-preserving move');
        await trySwap(...move);
      }
    });
    assert.equal(await p.evaluate(()=>finished && !activeRun.expired && state.moves===0 && state.swaps===25 &&
      !progress[3] && unlocked===4 && !canExtend() && document.getElementById('result-rescue').hidden),true);
    await shot('moves');
    await fresh(4);
    await shot('fresh');
    const win=[[23,31],[20,21],[12,13],[51,52],[28,29],[6,7],[27,28],[35,43],[33,41],[28,36],[13,21],[41,42],[37,45],[22,23],[30,31],[49,57],[37,38],[17,25],[17,25],[37,45],[35,36],[37,45],[31,39]];
    await p.evaluate(async pairs=>{
      for(const pair of pairs)await trySwap(...pair);
    },win.slice(0,-1));
    assert.equal(await p.evaluate(()=>!finished && state.moves===1),true);
    await shot('last-move');
    await p.evaluate(async pair=>{
      const pending=trySwap(...pair);
      // Mimic the deadline passing during the final cascade.
      activeRun.deadline=activeRun.endedAt+1;
      await pending;
    },win.at(-1));
    assert.equal(await p.evaluate(()=>finished && !activeRun.expired && progress[4]===1 && state.moves===0 &&
      document.getElementById('result').dataset.victory==='true'),true);
    await shot('last-win');
    await p.locator('#keep-review').click();
    await p.waitForTimeout(3400);
    assert.equal(await p.evaluate(()=>finished && level.number===4 && unlocked===5),true);
    await p.reload();
    await p.locator('#home-play').click();
    await fresh(5);
    assert.equal(await p.evaluate(()=>!progress[2] && !progress[3] && progress[4]===1),true);
    assert.equal(await p.evaluate(async()=>{
      const water=supplies.water;
      activeRun.deadline=Date.now()-1;
      await trySwap(...level.solution[0]);
      useExtension();
      return state.swaps===0 && finished && activeRun.expired && !progress[5] && supplies.water===water;
    }),true);
    await p.locator('#next-now').click();
    await fresh(6);
    await p.evaluate(()=>{start(10000);activeRun.deadline=Date.now()-1;window.orchardClock.check();});
    assert.equal(await p.evaluate(()=>level.number===10000 && finished && document.getElementById('round-next').hidden &&
      !progress[10000] && unlocked<=10000),true);
    assert.deepEqual(errors,[]);
    console.log('Round limits passed: automatic win, timeout, 25 real missed moves, final-swap win, review hold, restore, late input and level 10000.');
  } finally {await p.close();}
}

async function verifyDashboard(browser,url) {
  const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  const shot=name=>p.screenshot({path:path.join(target,'dashboard-'+name+'.png')});
  const settled=()=>p.waitForFunction(()=>!busy && document.getElementById('dash-gauge').textContent!=='…',null,{timeout:8000});
  try {
    await p.goto(url);
    await p.locator('#home-how').click();
    await p.locator('#dash-lesson').waitFor();
    assert.equal(await p.evaluate(()=>!activeRun.deadline && !state.swaps),true);
    await shot('lesson');
    const tile=n=>p.locator('#demo-grid button').nth(n);
    await tile(1).click(); await tile(5).click();
    assert.equal(await p.locator('#demo-grid .demo-match').count(),3);
    await shot('match');
    await p.locator('#demo-next').click();
    await p.locator('#demo-replay').click();
    assert.deepEqual(await p.locator('#demo-grid .demo-match .fruit').evaluateAll(els=>els.map(e=>e.dataset.color)),['4','4','4']);
    await p.locator('#demo-next').click();
    const from=await tile(2).boundingBox(),to=await tile(6).boundingBox();
    await p.mouse.move(from.x+from.width/2,from.y+from.height/2);
    await p.mouse.down();await p.mouse.move(to.x+to.width/2,to.y+to.height/2);await p.mouse.up();
    assert.equal(await p.locator('#demo-grid .demo-match').count(),4);
    await p.locator('#dash-close').click();
    await p.locator('#home-play').click();await settled();
    assert.equal(await p.locator('#dash-percent').textContent(),'0%');
    assert.match(await p.locator('#dash-win').textContent(),/24 trials/);
    await p.locator('#dash-show').click();
    await p.locator('#dash-arrow').waitFor();
    const pair=await p.evaluate(()=>hinted.slice());
    assert.equal(await p.evaluate(()=>state.swaps===0 && !!engine.play(engine.cloneState(state),...hinted)),true);
    await shot('arrow');
    for(const i of pair) await p.locator('#board .cell').nth(i).click();
    await p.waitForFunction(()=>!busy && state.swaps===1);await settled();
    assert.equal(await p.evaluate(()=>document.getElementById('dash-arrow').hidden && state.moves===19 &&
      parseInt(document.getElementById('dash-percent').textContent)>0),true);
    await shot('after-swap');
    const snapshot=await p.evaluate(()=>[state.board,state.moves,state.score,state.swaps,activeRun.deadline]);
    await p.locator('#dash-estimate').click();
    await p.locator('#dash-stats').waitFor();
    await shot('performance');
    await p.locator('#dash-lesson-tab').click();
    await p.locator('#demo-replay').click();
    await p.waitForTimeout(350);
    await p.locator('#dash-back').click();
    await p.waitForFunction(prev=>activeRun.deadline>prev+250,snapshot[4]);
    assert.deepEqual(await p.evaluate(()=>[state.board,state.moves,state.score,state.swaps]),snapshot.slice(0,4));
    assert.equal(await p.evaluate(()=>{
      const pair=engine.legalMoves(state.board)[0],before=state.swaps;
      $('dash-how').click();
      $('dash-back').click();
      for(const n of pair) cells[n].click();
      return state.swaps===before+1;
    }),true,'First swap on the same frame as Return is accepted');
    await settled();
    await p.evaluate(()=>{toggleSetting('hints');});
    assert.equal(await p.locator('#dash-show').isVisible(),false);
    await p.evaluate(()=>{toggleSetting('hints');start(4);});
    await settled();
    await shot('targets');
    await p.evaluate(()=>{start(1);activeRun.deadline=Date.now()+14000;window.orchardClock.check();});
    await settled();
    assert.equal(await p.locator('#dash-win').textContent(),'0/24 trials');
    await shot('pressure');
    await p.evaluate(async()=>{
      start(1);
      for(const pair of level.solution.slice(0,-1))await trySwap(...pair);
    });
    await settled();
    assert.equal(await p.locator('#dash-win-label').textContent(),'Win now');
    await p.locator('#dash-show').click();
    await shot('winning-swap');
    assert.equal(await p.evaluate(()=>{const s=engine.cloneState(state);return !!engine.play(s,...hinted)&&engine.complete(s);}),true);
    await p.evaluate(()=>{start(9900);supplies.options.language='lg';window.updateOrchardLanguage();});
    await settled();await shot('luganda');
    assert.equal(await p.locator('#dash-how').textContent(),'Enzannya');
    await p.evaluate(()=>{supplies.options.language='en';window.updateOrchardLanguage();start(10000);});
    await settled();
    assert.equal(await p.locator('#flow-next').textContent(),'Review');
    await shot('final');
    assert.deepEqual(errors,[]);
    console.log('Dashboard interaction verified: tap and swipe lessons, pause and resume, hint arrow, live progress, time-aware trials, winning move, Luganda and last level.');
  } finally { await p.close(); }
}

async function verifyStudio(browser,url){
  const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  const snap=name=>p.screenshot({path:path.join(target,'27-'+name+'.png')});
  const click=id=>p.locator('#'+id).click({timeout:6000});
  try{
    await p.goto(url);
    await p.waitForFunction(()=>window.harvest27&&window.prizeShow?.mint.ready,null,{timeout:8000});
    await click('h27-open');
    assert.equal(await p.locator('#h27-picker button').count(),15);
    await snap('mango');
    for(const i of [7,8,13,14])await click('h27-pick-'+i);
    await snap('orange');
    await p.locator('#h27-detail').selectOption({index:1});
    await click('h27-fx');
    await p.locator('#h27-pulse').selectOption({index:3});
    await snap('showtime');await click('h27-close');
    await p.reload();
    assert.deepEqual(await p.evaluate(()=>[journal.album27.detail[14],journal.album27.pulse]),[1,3]);
    await click('home-play');
    await p.evaluate(async()=>{for(const pair of level.solution){if(finished)break;await trySwap(...pair);}document.getElementById('keep-review').click();});
    assert.equal(await p.locator('#h27-quiet canvas').count(),1);
    const score=await p.evaluate(()=>state.score);
    await click('h27-review');
    await snap('replay');
    await click('h27-prev');
    assert.equal(await p.locator('#h27-next').isDisabled(),false);
    await click('h27-next');await click('h27-card');await snap('poster');
    await click('h27-return');await snap('trophies');
    await click('h27-chapter-0');
    assert.equal(await p.locator('#h27-replay').count(),1);
    await click('h27-close');
    await p.reload();await click('h27-open');await click('h27-cup');await click('h27-recent');
    assert.equal(await p.evaluate(()=>expedition.replay(journal.album27.last.run).state.score),score);
    await p.evaluate(()=>window.harvest27.parade(c=>c==='UG'?'Uganda':c,'UG',[1,2,3,4,5].map(i=>({country:'UG',tag:'Test '+i,score:1000-i*100}))));
    assert.ok((await p.locator('#h27-body').innerText()).includes('Thank you to all 5 players'));
    await snap('parade');
    await p.evaluate(()=>{for(let n=1;n<=30;n++)window.harvest27.sample(1000+n*45);});
    assert.ok(await p.evaluate(()=>window.harvest27.budget()<1));
    assert.deepEqual(errors,[]);
    console.log('Studio browser checks passed for fruit, victory, trophy replay, poster, parade, settings and frame budget.');
  }finally{await p.close();}
}

async function verifyPrizes(browser,url){
  const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  const capture=name=>p.screenshot({path:path.join(target,'prize-'+name+'.png')});
  try{
    await p.goto(url);
    await p.waitForFunction(()=>window.prizeShow?.mint.ready);
    assert.equal(await p.evaluate(()=>journal.mint),'pearl');
    await p.locator('#prize-open').click();
    assert.equal(await p.locator('#mint-glow').inputValue(),'bright');
    const glowEnergy=()=>p.evaluate(()=>{
      const pad=document.createElement('canvas');pad.width=pad.height=100;
      const c=pad.getContext('2d');c.translate(50,50);
      window.prizeShow.mint.halo(c,1,38,1);
      return c.getImageData(74,50,1,1).data[3];
    });
    const bright=await glowEnergy();
    await p.locator('#mint-glow').selectOption('off');assert.equal(await glowEnergy(),0);
    await p.locator('#mint-glow').selectOption('soft');
    const soft=await glowEnergy();assert.ok(bright>soft&&soft>0);
    await p.reload();await p.waitForFunction(()=>window.prizeShow?.mint.ready);
    await p.locator('#prize-open').click();
    assert.equal(await p.locator('#mint-glow').inputValue(),'soft');
    await p.locator('#mint-glow').selectOption('bright');
    const pieces=new Set();
    for(const choice of ['pearl','royal','fruit']){
      await p.locator('#mint-'+choice).click();
      assert.equal(await p.locator('#mint-'+choice).getAttribute('aria-pressed'),'true');
      await p.locator('#mint-zoom').click();
      await p.locator('#mint-large[open]').waitFor();
      const art=await p.evaluate(()=>Array.from(document.querySelectorAll('#mint-large canvas'),c=>{
        const pixel=c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data;
        return pixel[3]>190?c.toDataURL():'';
      }));
      for(const thumb of art){assert.ok(thumb);pieces.add(thumb);}
      await capture(choice);
      await p.locator('#mint-close').click();
    }
    assert.equal(pieces.size,15);
    // At a quarter turn, the thin edge must remain visible even with the face hidden.
    assert.ok(await p.evaluate(()=>[false,true].every(gold=>{
      const tile=document.createElement('canvas');tile.width=tile.height=128;
      const c=tile.getContext('2d');c.translate(64,64);
      window.prizeShow.mint.spin(c,gold,80,Math.PI/2);
      return c.getImageData(64,64,1,1).data[3]>180 && c.getImageData(44,64,1,1).data[3]===0;
    })));
    await p.reload();await p.waitForFunction(()=>window.prizeShow?.mint.ready);
    assert.equal(await p.evaluate(()=>journal.mint),'fruit');
    assert.equal(await p.evaluate(()=>Object.values(journal.treasure).every(n=>n===0)),true);
    await p.locator('#prize-open').click();await p.locator('#mint-pearl').click();
    await p.locator('#prize-close').click();
    await p.locator('#home-play').click();
    await p.evaluate(()=>{
      window.sawSignedScore=false;
      new MutationObserver(records=>{
        for(const event of records)for(const node of event.addedNodes)
          if(node.matches?.('.mint-points')&&node.querySelector('small')?.textContent==='SENTONGO HARUNA'
            && node.querySelector('b').textContent.startsWith('+'))window.sawSignedScore=true;
      }).observe(document.getElementById('effects'),{childList:true});
      window.prizeMove=trySwap(...level.solution[0]);return true;
    });
    await p.waitForFunction(()=>document.querySelector('.prize-air') && document.getElementById('prize-strip').children.length===4);
    await p.waitForTimeout(340);
    await capture('flight');
    await p.waitForTimeout(235);await capture('points');
    await p.evaluate(()=>window.prizeMove);
    assert.ok(await p.evaluate(()=>window.sawSignedScore));
    assert.equal(await p.evaluate(()=>Object.values(journal.treasure).every(v=>v>0)
      && FruitRewards.keys.every((k,i)=>+document.getElementById('prize-strip').children[i].dataset.value===journal.treasure[k])),true);
    const earned=await p.evaluate(()=>journal.treasure);
    await p.reload();await p.locator('#home-play').click();
    assert.deepEqual(await p.evaluate(()=>journal.treasure),earned);
    assert.equal(await p.evaluate(()=>state.swaps),1);
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.evaluate(async()=>{
      for(const pair of level.solution.slice(1,-1))await trySwap(...pair);
      supplies.settings.autoNext=true;
    });
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.evaluate(()=>{window.lastSwap=trySwap(...level.solution.at(-1));return true;});
    await p.waitForFunction(()=>document.getElementById('prize-stage').open && +document.getElementById('prize-stage').dataset.played>=1);
    const snapshot=()=>p.evaluate(()=>JSON.stringify([state.board,state.moves,state.score,review.moves,activeRun.actions,progress,journal.treasure]));
    const before=await snapshot();
    assert.equal(await p.evaluate(()=>finished && !document.getElementById('result').open && state.moves===10 && progress[1]===3),true);
    await p.waitForTimeout(340);await capture('bonus');
    await p.waitForFunction(()=>+document.getElementById('prize-stage').dataset.played>=5);
    await p.waitForTimeout(240);await capture('midway');
    await p.evaluate(()=>window.lastSwap);
    assert.equal(await snapshot(),before);
    assert.equal(await p.evaluate(()=>document.getElementById('result').open &&
      !document.getElementById('prize-receipt').hidden && document.getElementById('prize-stage').dataset.played==='10'),true);
    await p.waitForTimeout(650);await capture('receipt');
    assert.equal(await p.locator('#result .sb-film[data-replay="yes"]').count(),1);
    await p.waitForTimeout(3070);await capture('chapter-stars');
    await p.waitForFunction(()=>!finished && level.number===2 && !document.querySelector('dialog[open]'),null,{timeout:10000});
    assert.equal(await p.evaluate(()=>state.swaps===0 && state.moves===27 && activeRun.deadline>Date.now() &&
      Array.from(document.getElementById('prize-strip').children).every(el=>el.dataset.value==='0')),true);
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.evaluate(async()=>{for(const pair of level.solution.slice(0,-1))await trySwap(...pair);});
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.evaluate(()=>{window.skipTest=trySwap(...level.solution.at(-1));return true;});
    await p.locator('#prize-stage[open]').waitFor();
    const saved=await snapshot();
    await p.locator('#prize-skip').click();await p.evaluate(()=>window.skipTest);
    assert.equal(await snapshot(),saved);
    await p.locator('#keep-review').click();
    await p.locator('#result-home').click();
    await p.locator('#prize-open').click();
    await capture('vault');
    const balance=await snapshot();
    await p.locator('#prize-demo').click();await p.locator('#prize-stage[open]').waitFor();
    await p.locator('#prize-skip').click();await p.locator('#prize-vault[open]').waitFor();
    assert.equal(await snapshot(),balance);
    await p.locator('#prize-density').selectOption('soft');
    await p.locator('#prize-speed').selectOption('fast');
    assert.equal(await p.evaluate(()=>{
      const before=supplies.water;
      journal.treasure.smiles=65;
      document.getElementById('prize-close').click();document.getElementById('prize-open').click();
      document.querySelector('[data-pay="smiles"]').click();
      document.querySelector('[data-pay="smiles"]').click();
      return journal.treasure.smiles===0&&supplies.water===before+1;
    }),true);
    await p.reload();await p.locator('#home[open]').waitFor();
    assert.equal(await p.evaluate(()=>journal.treasure.smiles===0&&journal.bonusSpeed==='fast'&&journal.shower==='soft'),true);
    assert.deepEqual(errors,[]);
    console.log('Rewards browser passed: three glow levels, 15 personalised pieces, persisted editions, signed points, bulk flight, reload, 10 auto moves, original score and replay, skip, next level, preview, trade and options.');
  }finally{await p.close();}
}

async function run() {
  fs.mkdirSync(target, { recursive: true });
  const html = fs.readFileSync(file);
  const server = http.createServer((req, response) => {
    if (['/mint-coins.webp','/mint-prizes.webp'].includes(req.url) || /^[/]fruit-(260|560|864)-([0-9]|1[0-4])(-lit|-ripe)?[.]webp$/.test(req.url)) {
      response.setHeader('content-type','image/webp');
      response.end(fs.readFileSync(path.join(path.dirname(file),req.url.slice(1))));
    } else {
      response.setHeader('content-type', 'text/html'); response.end(html);
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  const benchmarks = [];
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? '/usr/bin/chromium',
      headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    const url = 'http://127.0.0.1:' + server.address().port;
    await verifyStudio(browser,url);
    await verifyPrizes(browser,url);
    await verifyDashboard(browser,url);
    await verifyRoundLimits(browser,url);
    for (const { name, width, height } of layout) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', error => {errors.push(error.message);console.error(name, error.stack);});
      await page.goto(url);
      await page.locator('#home[open]').waitFor();
      // Old profiles may have disabled optional timers. Campaign limits still apply.
      await page.locator('[data-setting="timed"]').click();
      await page.locator('#home-play').click();
      await page.locator('#board .cell').first().waitFor();
      const bounds = await page.locator('#board').boundingBox();
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1, name + ' board fits viewport');
      if (name==='fold' || name==='phone')
        assert.ok(bounds.y + bounds.height <= height + 1, name + ' last row fits under dashboard');
      assert.ok(await page.evaluate(() => !document.getElementById('level-clock').hidden &&
        activeRun.deadline - activeRun.startedAt === 120000 && state.moves === 20));
      await page.waitForFunction(()=>document.getElementById('dash-gauge').textContent!=='…');
      await capture(page, name + '-board');
      if(name==='phone'){
        for(const w of [320,344,360,390]){
          await page.setViewportSize({width:w,height});
          const clipped=await page.evaluate(()=>Array.from(document.querySelectorAll('.journey button,.events button,.events strong,.events small'))
            .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.textContent));
          assert.deepEqual(clipped,[],w+'px phone menus fit');
          assert.ok(await page.evaluate(() => {
            const boxes = ['.round-title','.live-score','#level-clock','.moves'].map(q=>document.querySelector(q).getBoundingClientRect());
            return boxes.every((r,i)=>r.width>0 && r.left>=0 && r.right<=innerWidth && (!i||r.left>=boxes[i-1].right))
              && ['time-caption','moves-caption'].every(id=>document.getElementById(id).offsetWidth>0);
          }), w+'px dual counters fit');
          assert.ok(await page.evaluate(()=>['round-panel','dash-estimate','dash-progress','dash-flow','mobile-goals','dash-how','dash-show'].every(id=>{
            const el=document.getElementById(id),r=el.getBoundingClientRect();
            return r.left>=0 && r.right<=innerWidth+1 && el.scrollWidth<=el.clientWidth+2;
          })),w+'px dashboard fits');
          if(w===320)await page.screenshot({path:path.join(target,'dashboard-small.png')});
          if(w===344)await page.screenshot({path:path.join(target,'narrow-board.png')});
        }
      }

      await page.locator('#step-home').click();
      await page.locator('#home-jubilee').click();
      await page.locator('#jubilee-shop[open]').waitFor();
      await capture(page, name + '-shop');
      await page.locator('#jubilee-close').click();

      const cells = page.locator('#board .cell');
      for (const [a, b] of game.campaign(1).solution) {
        if (await page.locator('#result[open]').count()) break;
        await cells.nth(a).click();
        await cells.nth(b).click();
        await page.waitForFunction(() => document.getElementById('result').open || !document.getElementById('retry').disabled);
      }
      await page.locator('#result[open]').waitFor();
      assert.match(await page.locator('#result-title').textContent(), /cleared/i);
      await capture(page, name + '-review');
      await page.locator('#keep-review').click();

      if (name === 'phone') {
        await page.locator('#garden-frame').selectOption('portrait');
        await page.locator('#garden-speed').selectOption('2');
        const shape = await page.evaluate(() => {
          const bytes = highlightData(activeRun);
          return [bytes[6] + (bytes[7] << 8), bytes[8] + (bytes[9] << 8)];
        });
        assert.ok(shape[1] > shape[0]);
        await page.locator('#result-home').click();
        await page.locator('#home-shareboard').click();
        await page.locator('#shareboard-generate').click();
        await page.locator('#shareboard-qr').waitFor();
        if (process.env.ORCHARD_DECODE_QR) {
          const decode = require('jsqr');
          const pixels = await page.locator('#shareboard-qr').evaluate(canvas =>
            Array.from(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data));
          assert.equal(decode(Uint8ClampedArray.from(pixels), 198, 198)?.data, await page.locator('#shareboard-code').inputValue());
        }
        await page.keyboard.press('Escape');
        await page.locator('#step-home').click();
        await page.locator('#home-routes').click();
        await page.locator('#route-kind').selectOption('bridge');
        await page.locator('#route-level').fill('1');
        await page.locator('#route-practice').click();
        await page.locator('#harvest-preview[open]').waitFor();
        await page.locator('#harvest-preview-practice').click();
        assert.match(await page.locator('.harvest-timeline').textContent(), /Bridge closed/);
        const [from, to] = game.routeLevel(game.generate(1), 'bridge').solution[0];
        await cells.nth(from).click();
        await cells.nth(to).click();
        await page.locator('#result[open]').waitFor();
        assert.match(await page.locator('.harvest-timeline').textContent(), /Bridge reconnected/);

        await page.locator('#result-home').click();
        await page.locator('#home-recipes').click();
        await page.locator('#forge-recipe-test').click();
        assert.match(await page.locator('#harvest-recipe-record').textContent(), /1 attempt/);
        await page.locator('#forge-recipes-home').click();
        await page.locator('#home-harvest').click();
        await page.locator('#harvest-profile-new').click();
        await page.locator('#home[open]').waitFor();
        await page.locator('#home-harvest').click();
        assert.equal(await page.locator('#harvest-profile-name').inputValue(), 'Player 2');
        await page.locator('#journey-layout').selectOption('tabletop');
        assert.equal(await page.locator('body').getAttribute('data-journey-layout'), 'tabletop');
        await page.locator('#journey-partner').selectOption('main');
        await page.locator('#journey-captions').check();
        await page.locator('#harvest-back').click();
        await page.locator('#home-routes').click();
        await page.locator('#route-kind').selectOption('pollinate');
        await page.locator('#route-practice').click();
        await page.locator('#harvest-preview-practice').click();
        await page.locator('#journey-step-mode').click();
        const [first, second] = game.routeLevel(game.generate(1), 'pollinate').solution[0];
        await cells.nth(first).click();
        await cells.nth(second).click();
        await page.locator('#journey-step-next').waitFor();
        assert.match(await page.locator('#journey-cue').textContent(), /Fruit matched|Fruit power/);
        await page.locator('#journey-step-rest').click();
        await page.waitForFunction(() => !document.getElementById('retry').disabled);
        assert.match(await page.locator('.harvest-timeline').textContent(), /Blossom 2/);
        await page.locator('#step-home').click();
        await page.locator('#valley-open').click();
        await page.locator('#valley-draft').selectOption('draftrain');
        assert.match(await page.locator('#valley-draft-note').textContent(), /Passion fruit, Jackfruit/);
        await page.locator('#valley-draft-play').click();
        assert.match(await page.locator('#level-title').textContent(), /Seed Draft/);
        assert.ok(await page.locator('#board .cell[data-color="9"], #board .cell[data-color="10"]').count());
        await page.locator('#step-home').click();
        await page.locator('#home-routes').click();
        await page.locator('#route-kind').selectOption('pressure');
        await page.locator('#designs-modifier').selectOption('quick');
        await page.locator('#route-practice').click();
        await page.locator('#harvest-preview-practice').click();
        assert.match(await page.locator('#level-title').textContent(), /Reservoir Pressure/);
        await page.locator('#practice-plan').click();
        assert.match(await page.locator('#designs-plan-result').textContent(), /After first swap/);
        assert.equal(await page.locator('#designs-plan-board .cell').count(), 64);
        await page.locator('#forge-plan-close').click();
        await page.locator('#step-home').click();
        await page.locator('#home-guide').click();
        await page.locator('#valley-serving').selectOption('portion');
        assert.equal(await page.locator('[data-valley-measure]').count(),15);
        assert.match(await page.locator('[data-valley-measure="14"]').textContent(),/131 g/);
        await page.locator('#designs-compare-fruit').click();
        assert.match(await page.locator('#designs-nutrition-result').textContent(), /100 g raw edible portion/);
        await page.locator('#designs-grains').selectOption('custom');
        await page.locator('#garden-weight').fill('125');
        await page.locator('#garden-sort').selectOption('fiber');
        assert.match(await page.locator('#garden-ranked li').first().textContent(), /Passion fruit.*13 g/);
        await page.locator('#designs-nutrition-close').click();
        await page.locator('#guide-close').click();



      }
      // Exercise the installed game UI across viewport changes and persisted route choices.
      if (name === 'fold') {
        await page.locator('#result-home').click();
        await page.locator('#home-harvest').click();
        await page.locator('#journey-layout').selectOption('book');
        await page.locator('#garden-contrast').selectOption('all');
        await page.locator('#designs-battery').check();
        await page.locator('#garden-check').click();
        assert.match(await page.locator('#garden-check-result').textContent(), /Book.*economy/);
        await page.locator('#harvest-back').click();
        await page.locator('#home-routes').click();
        await page.locator('#route-kind').selectOption('reservoir');
        await page.locator('#route-practice').click();
        await page.locator('#harvest-preview-practice').click();
        await page.locator('#garden-controls select').selectOption('1');
        const boardRect = await page.locator('#board').boundingBox();
        const goalsRect = await page.locator('.sidebar .goals-panel').boundingBox();
        assert.ok(boardRect.x + boardRect.width < width / 2 && goalsRect.x > width / 2);
        await page.screenshot({ path: path.join(target, 'rain-gardens-book.png') });
        await page.evaluate(async () => { await trySwap(...engine.legalMoves(state.board)[0]); });
        const position = await page.evaluate(() => [state.board, state.route.east, state.score]);
        assert.equal(position[1], 2);
        await page.evaluate(() => activate(0));
        await page.setViewportSize({ width: 360, height: 740 });
        assert.equal(await page.evaluate(() => selected), 0);
        await page.evaluate(() => activate(0));
        await page.reload();
        await page.locator('#home[open]').waitFor();
        await page.locator('#home-play').click();
        assert.deepEqual(await page.evaluate(() => [state.board, state.route.east, state.score]), position);
        assert.equal(await page.locator('#garden-controls select').inputValue(), '1');
        await page.setViewportSize({ width, height });
        assert.equal(await page.locator('#board .cell').count(), 64);
        await page.locator('#step-home').click();
        await page.locator('#valley-open').click();
        await page.locator('#garden-trip').click();
        for (const [i, kind] of ['pressure', 'shelter', 'compost'].entries()) {
          assert.equal(await page.evaluate(() => activeRun.variant), kind);
          await page.evaluate(async () => {
            for (const pair of level.solution) {
              if (finished) break;
              await trySwap(...pair);
            }
          });
          await page.locator('#result[open]').waitFor();
          if (i < 2) await page.locator('#garden-next').click();
          else assert.match(await page.locator('#garden-outcome').textContent(), /medal earned/);
        }
        await page.locator('#result-home').click();
        await page.locator('#home-backup').click();
        await page.evaluate(() => {
          const incoming = saveEnvelope(true);
          incoming.extras.highlands.stamps.push('monsoon');
          window.fruitBackupReceived(JSON.stringify(incoming));
        });
        assert.match(await page.locator('#garden-merge').textContent(), /Monsoon Passage/);
        assert.equal(await page.locator('#lost-history button').count(), 3);
        await page.locator('#lost-history button').last().click();
        assert.match(await page.locator('#lost-conflict-note').textContent(), /Recovered merge/);
        console.log('Verified book layout, economy rendering, fold resize, saved irrigation choice, expedition and merge preview.');
      }
      if (name === 'tablet') {
        await page.locator('#result-home').click();
        await page.locator('#lost-open').click();
        await page.locator('#lost[open]').waitFor();
        await page.screenshot({ path: path.join(target, 'lost-orchard.png') });
        await page.locator('#lost-path button').nth(3).click();
        assert.ok(await page.locator('#lost-play').isDisabled());
        for (const stop of [0,1,3]) {
          await page.locator('#lost-path button').nth(stop).click();
          await page.locator('#lost-play').click();
          await page.evaluate(async () => {
            for (const pair of level.solution) {
              if (finished) break;
              await trySwap(...pair);
            }
          });
          await page.locator('#result[open]').waitFor();
          assert.match(await page.locator('#result-title').textContent(), /cleared/i);
          await page.locator('#lost-return').click();
        }
        await page.locator('[data-page="village"]').click();
        await page.locator('#lost-build button').first().click();
        assert.match(await page.locator('#lost-build').textContent(), /wheel turns/);
        await page.screenshot({ path: path.join(target, 'lost-village.png') });
        await page.locator('[data-page="team"]').click();
        const coins = await page.evaluate(() => journal.coins);
        await page.locator('#lost-chests button').first().click();
        assert.equal(await page.evaluate(() => journal.coins),coins+15);
        assert.ok(await page.locator('#lost-chests button').first().isDisabled());
        await page.reload();
        await page.locator('#lost-open').click();
        await page.locator('[data-page="team"]').click();
        assert.ok(await page.locator('#lost-chests button').first().isDisabled());
        await page.locator('[data-page="pets"]').click();
        await page.locator('#lost-animals button').nth(2).click();
        await page.locator('[data-page="map"]').click();
        await page.locator('#lost-path button').nth(2).click();
        await page.locator('#lost-practice').click();
        assert.equal(await page.evaluate(() => activeRun.companion.animal),'gecko');
        assert.match(await page.locator('#lost-board').textContent(), /mg per tile/);
        await page.screenshot({ path: path.join(target, 'mineral-market.png') });
        await page.locator('#step-home').click();
        await page.locator('#market-open').click();
        await page.locator('#m-id').fill('1');
        await page.locator('#m-id').press('Tab');
        await page.screenshot({path:path.join(target,'kampala-market.png')});
        for(const [i,kind] of game.markets.entries()){
          await page.locator('#m-places button').nth(i).click();
          await page.locator('#m-start').click();
          assert.equal(await page.evaluate(()=>activeRun.variant),kind);
          const pictures=await page.evaluate(async () => {
            // Inspect the painted board, after style recalculation and the first frame.
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
            const root=getComputedStyle(document.documentElement);
            const tiles=Array.from(document.querySelectorAll('#board .cell:not(.prism) .fruit'));
            const errors=[];
            for(const tile of tiles){
              const id=tile.dataset.color;
              const src=root.getPropertyValue('--art-'+id).trim();
              const bg=getComputedStyle(tile).backgroundImage;
              const urls=value=>[...value.matchAll(/fruit-(?:260|560|864)-[0-9]+(?:-lit|-ripe)?[.]webp/g)].map(m=>m[0]);
              const expected=urls(src),actual=urls(bg);
              if(!expected.length||expected.join()!=actual.join()||
                  !expected.every(url=>url.endsWith('-'+id+'.webp')||url.endsWith('-'+id+'-lit.webp')||url.endsWith('-'+id+'-ripe.webp'))||
                  id!==tile.parentElement.dataset.color) {
                errors.push({id,cell:tile.parentElement.dataset.index,src:src.length,actual:bg.length,image:bg.slice(0,32)});
              }
            }
            return {count:tiles.length,errors:errors.slice(0,4)};
          });
          assert.ok(pictures.count>0,kind+' requires visible fruit');
          assert.deepEqual(pictures.errors,[],kind+' must show each individual fruit on the actual board');
          await page.screenshot({path:path.join(target,'uganda-'+kind+'.png')});
          await page.evaluate(async()=>{
            for(const pair of level.solution){if(finished)break;await trySwap(...pair);}
          });
          await page.locator('#result[open]').waitFor();
          assert.match(await page.locator('#result-title').textContent(),/cleared/i);
          await page.locator('#m-return').click();
        }
        await page.locator('[data-market="cards"]').click();
        assert.equal(await page.locator('#m-album button').count(),15);
        assert.ok(await page.locator('#m-album .found,#m-album .rare').count()>=4);
        await page.screenshot({path:path.join(target,'album.png')});
        await page.locator('[data-market="studio"]').click();
        await page.locator('#m-touch').selectOption('14');
        await page.locator('#m-motion').selectOption('spring');
        await page.reload();
        await page.locator('#market-open').click();
        await page.locator('[data-market="studio"]').click();
        assert.equal(await page.locator('#m-motion').inputValue(),'spring');
        await page.locator('[data-market="play"]').click();
        await page.locator('#m-peer').fill('ABCD0123');
        await page.locator('#m-add').click();
        assert.match(await page.locator('#m-wstatus').textContent(),/added/);
        await page.screenshot({path:path.join(target,'market-friends.png')});
        if(process.env.ORCHARD_DECODE_QR){
          const code=await page.evaluate(()=>{
            pearlInvite('192.168.254.183:52001#123456');
            const c=document.getElementById('pearl-qr');
            return window.jsQR(c.getContext('2d').getImageData(0,0,c.width,c.height).data,c.width,c.height)?.data;
          });
          assert.equal(code,'FR:192.168.254.183:52001#123456');
        }
        await page.locator('#market-home').click();
        await page.locator('#pearl-open').click();
        await page.locator('#p-id').fill('1');
        await page.locator('#p-id').press('Tab');
        await page.locator('#p-path button').last().click();
        assert.equal(await page.locator('#p-play').isDisabled(),false);
        await page.screenshot({path:path.join(target,'pearl-cup.png')});
        for(const kind of ['crown','crystal','blanket','baskets']){
          if(kind!=='crown')await page.locator('#p-modes button').nth(game.festival.indexOf(kind)).click();
          await page.locator('#p-play').click();
          assert.equal(await page.evaluate(()=>activeRun.variant),kind);
          await page.locator('#board').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
          await page.screenshot({path:path.join(target,'pearl-'+kind+'.png')});
          await page.evaluate(async()=>{for(const move of level.solution){if(finished)break;await trySwap(...move);}});
          await page.locator('#result[open]').waitFor({timeout:5000});
          assert.match(await page.locator('#result-title').textContent(),/cleared/i);
          if(kind==='crown')assert.match(await page.locator('#pearl-earned').textContent(),/champion/i);
          await page.locator('#p-studio summary').click();
          await page.locator('#p-add').click();
          await page.locator('#p-quality').selectOption('hd');
          assert.ok(await page.evaluate(()=>pearlCut().frames.some(s=>s.podium)&&pearlCut().hd));
          await page.locator('#pearl-next').click();
        }
        await page.locator('#p-tabs [data-tab="album"]').click();
        assert.equal(await page.locator('#p-grid button').count(),15);
        assert.ok(await page.locator('#p-grid button[data-empty=false]').count()>0);
        await page.screenshot({path:path.join(target,'pearl-season.png')});
        await page.locator('#p-tabs [data-tab="motion"]').click();
        await page.locator('#p-fruit').selectOption('11');
        await page.locator('#p-spin').selectOption('bold');
        await page.screenshot({path:path.join(target,'pearl-motion.png')});
        await page.reload();
        await page.locator('#pearl-open').click();
        await page.locator('#p-tabs [data-tab="motion"]').click();
        assert.equal(await page.locator('#p-spin').inputValue(),'bold');
        assert.equal(await page.evaluate(()=>saveEnvelope(true).extras.festival.cups.includes(1)),true);
        console.log('Verified room QR, Pearl Cup championship and three challenges, seasonal deck, saved controls and highlight reel.');
        await page.locator('#p-home').click();
        await page.locator('#summit-open').click();
        await page.locator('#s-modes button').nth(3).click();
        await page.screenshot({path:path.join(target,'cloud-forest.png')});
        await page.locator('#s-practice').click();
        await page.locator('#s-meter').waitFor({timeout:4000});
        assert.equal(await page.evaluate(()=>activeRun.variant),'guardian');
        await page.locator('#board').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
        await page.screenshot({path:path.join(target,'guardian.png')});
        await page.evaluate(async()=>{for(const move of level.solution){if(finished)break;await trySwap(...move);}});
        await page.locator('#result[open]').waitFor({timeout:5000});
        assert.match(await page.locator('#result-title').textContent(),/cleared/i);
        await page.locator('#result-home').click();
        await page.locator('#summit-open').click();
        await page.locator('#summit .s-tabs button').nth(1).click();
        for(let i=0;i<15;i++){
          await page.locator('#s-pick').selectOption(String(i));
          assert.ok(Number(await page.locator('#s-model').getAttribute('data-mesh'))>200);
          if(i===8)await page.screenshot({path:path.join(target,'fruit-360.png')});
        }
        await page.locator('#s-cut').click();
        await page.locator('#s-fallback').waitFor({timeout:4000});
        await page.locator('#summit .s-tabs button').nth(2).click();
        await page.locator('#c-team').fill('UG24');
        assert.equal(await page.locator('#c-seats span').count(),4);
        await page.locator('#s-home').click();
        await page.locator('#v-open').click();
        await page.locator('#v-speaker').selectOption('deep');
        await page.locator('#v-all').click();
        await page.locator('#v-choice').selectOption('off');
        assert.equal(await page.locator('#v-line option').count(),14);
        await page.screenshot({path:path.join(target,'praise-voices.png')});
        const tone=Buffer.alloc(16044);
        tone.write('RIFF');tone.writeUInt32LE(tone.length-8,4);tone.write('WAVEfmt ',8);
        tone.writeUInt32LE(16,16);tone.writeUInt16LE(1,20);tone.writeUInt16LE(1,22);
        tone.writeUInt32LE(8000,24);tone.writeUInt32LE(16000,28);
        tone.writeUInt16LE(2,32);tone.writeUInt16LE(16,34);tone.write('data',36);
        tone.writeUInt32LE(tone.length-44,40);
        for(let i=0;i<8000;i++)tone.writeInt16LE(Math.round(5000*Math.sin(i*.3456)),44+2*i);
        await page.locator('#v-upload').setInputFiles({name:'test.wav',mimeType:'audio/wav',buffer:tone});
        await page.waitForFunction(()=>!document.getElementById('v-listen').disabled&&document.getElementById('v-choice').value==='mine',null,{timeout:6000});
        await page.locator('#v-listen').click();
        await page.locator('#v-take').selectOption('1');
        await page.locator('#v-upload').setInputFiles({name:'second.wav',mimeType:'audio/wav',buffer:tone});
        await page.waitForFunction(()=>document.getElementById('v-takes').textContent.includes('Take 2 ✓'),null,{timeout:6000});
        await page.locator('#v-balance').selectOption('soft');
        await page.locator('#v-clean').selectOption('strong');
        await page.locator('#v-take').selectOption('0');
        await page.waitForFunction(()=>document.getElementById('v-takes').textContent.includes('Take 1 ✓'));
        await page.locator('#v-upload').setInputFiles({name:'retake.wav',mimeType:'audio/wav',buffer:tone});
        await page.waitForFunction(()=>!document.getElementById('v-undo').disabled,null,{timeout:6000});
        await page.locator('#v-compare').click();
        await page.locator('#v-undo').click();
        await page.waitForFunction(()=>document.getElementById('v-undo').disabled,null,{timeout:6000});
        await page.locator('#v-pin').click();
        await page.waitForFunction(()=>document.getElementById('v-date').textContent.includes('Final film'),null,{timeout:6000});
        await page.locator('#v-protect').click();
        await page.waitForFunction(()=>document.getElementById('v-date').textContent.includes('Protected'),null,{timeout:6000});
        for(const id of ['v-rec','v-import','v-delete','v-undo'])assert.equal(await page.locator('#'+id).isDisabled(),true);
        await page.locator('#v-care').evaluate(el=>el.scrollIntoView({block:'center'}));
        await page.screenshot({path:path.join(target,'27-protected.png')});
        await page.locator('#v-protect').click();
        await page.waitForFunction(()=>document.getElementById('v-status').textContent.includes('again within'),null,{timeout:6000});
        await page.locator('#v-protect').click();
        await page.waitForFunction(()=>!document.getElementById('v-delete').disabled,null,{timeout:6000});
        await page.screenshot({path:path.join(target,'voice-takes.png')});
        await page.locator('#va-edit summary').click();
        await page.waitForFunction(()=>!document.getElementById('va-save').disabled,null,{timeout:5000});
        await page.locator('#va-from').fill('100');
        await page.locator('#va-to').fill('820');
        await page.locator('#va-save').click();
        await page.waitForFunction(()=>document.getElementById('v-status').textContent.includes('selection saved'),null,{timeout:6000});
        await page.screenshot({path:path.join(target,'voice-wave.png')});
        await page.locator('#va-vault summary').click();
        await page.locator('#va-edit summary').click();
        await page.locator('#va-vault').evaluate(el=>el.scrollIntoView({block:'center'}));
        await page.screenshot({path:path.join(target,'voice-backup.png')});
        const testKey=require('node:crypto').randomUUID();
        await page.locator('#va-pass').fill(testKey);
        const downloaded=page.waitForEvent('download',{timeout:10000});
        await page.locator('#va-export').click();
        const encrypted=fs.readFileSync(await (await downloaded).path());
        assert.equal(encrypted.subarray(0,4).toString(),'FRV1');
        await page.locator('#v-delete').click();
        await page.waitForFunction(()=>document.getElementById('v-listen').disabled,null,{timeout:4000});
        // Confirm that checking a backup decrypts and decodes both takes without restoring the missing one.
        await page.locator('#va-conflict').selectOption('check');
        await page.locator('#va-pass').fill(testKey);
        await page.locator('#va-file').setInputFiles({name:'verify.frv',mimeType:'application/octet-stream',buffer:encrypted});
        await page.waitForFunction(()=>document.getElementById('va-msg').textContent.includes('Backup verified · 2 English')&&
          !document.getElementById('va-import').disabled,null,{timeout:10000});
        assert.ok(await page.locator('#v-listen').isDisabled());
        await page.screenshot({path:path.join(target,'backup-verified.png')});
        await page.locator('#va-conflict').selectOption('keep');
        await page.locator('#va-pass').fill(testKey);
        await page.locator('#va-file').setInputFiles({name:'pack.frv',mimeType:'application/octet-stream',buffer:encrypted});
        await page.waitForFunction(()=>document.getElementById('va-msg').textContent.includes('1 take restored')&&
          !document.getElementById('va-save').disabled&&document.getElementById('va-from').value==='100',null,{timeout:10000});
        assert.equal(await page.locator('#va-to').inputValue(),'820');
        console.log('Real browser encrypted two clips and restored the missing take and edited playback range.');
        await page.locator('#v-delete').click();
        await page.waitForFunction(()=>document.getElementById('v-listen').disabled,null,{timeout:4000});
        await page.locator('#v-none').click();
        assert.equal(await page.evaluate(()=>supplies.settings.praise),false);
        await page.locator('#v-close').click();
        await page.locator('#su-open').click();
        await page.locator('#su-palette button').nth(8).click();
        await page.locator('#su-focus').click();
        await page.locator('#su-spray').selectOption('slice');
        assert.equal(await page.evaluate(()=>supplies.grove.sprays[8]),'slice');
        await page.locator('#sun25 .su-nav button').nth(2).click();
        await page.locator('#su-assist').selectOption('adaptive');
        await page.locator('#sun25 .su-nav button').nth(4).click();
        await page.locator('#wo-nation').selectOption('UG');
        await page.locator('#wo-team').fill('HARVEST');
        assert.ok(await page.locator('#wo-share').isDisabled());
        await page.screenshot({path:path.join(target,'world-cup.png')});
        await page.locator('#sun25 .su-nav button').nth(1).click();
        await page.screenshot({path:path.join(target,'golden-prizes.png')});
        await page.reload();
        assert.ok(await page.evaluate(()=>supplies.grove.assist==='adaptive'&&supplies.grove.sprays[8]==='slice'));
        console.log('Verified audio takes, personalised effects, team screen, recovery and coaching settings.');
        console.log('Verified guardian, 15 fruit meshes, cutaway, four team jobs and 14 voice choices with mute.');
        console.log('Verified four Uganda market victories, card album, per-profile effects and friend list.');
        console.log('Verified trail seals, treasure, village restoration, weekly chest, saved claim and companion launch.');
      }
      if(name==='phone'){
        const trial=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
        trial.on('pageerror', e=>{errors.push(e.message);console.error(e);});
        await trial.goto(url);
        await trial.locator('#su-open').waitFor({timeout:6000});
        await trial.screenshot({path:path.join(target,'golden-home.png')});
        await trial.locator('#su-open').click();
        await trial.locator('#sun25 .su-nav button').nth(1).click();
        await trial.locator('#su-tour').click();
        for(let i=1;i<=5;i++){
          await trial.evaluate(async()=>{for(const move of level.solution){if(finished)break;await trySwap(...move);}});
          await trial.locator('#result[open]').waitFor({timeout:4500});
          if(i<5){
            await trial.locator('#result-play').click();
            await trial.locator('#brief-play').click();
          }
        }
        assert.equal(await trial.evaluate(()=>supplies.grove.cups.length),1);
        await trial.screenshot({path:path.join(target,'unbeaten.png')});
        assert.equal(await trial.evaluate(()=>supplies.grove.crown.chain),5);
        await trial.locator('#result-home').click();
        await trial.locator('#sb-open').click();
        await trial.screenshot({path:path.join(target,'museum.png')});
        await trial.locator('#sb-tabs button').nth(1).click();
        await trial.locator('#sb-pick button').nth(10).click();
        await trial.screenshot({path:path.join(target,'legends.png')});
        await trial.locator('#sb-tabs button').nth(2).click();
        await trial.screenshot({path:path.join(target,'showtime.png')});
        await trial.emulateMedia({reducedMotion:'no-preference'});
        assert.equal(await trial.locator('#sb-hero option').count(),15);
        assert.equal(await trial.locator('#sb-milestone option').count(),10);
        await trial.locator('#sb-hero').selectOption('8');
        await trial.locator('#sb-milestone').selectOption('10000');
        const previewState=await trial.evaluate(()=>JSON.stringify([supplies.grove.crown,journal.coins,progress]));
        await trial.locator('#sb-watch').click();
        await trial.locator('#sunburst .sb-film').waitFor({timeout:4000});
        await trial.waitForTimeout(1220);
        await trial.screenshot({path:path.join(target,'milestone-preview.png')});
        await trial.locator('#sunburst .sb-skip').click({timeout:3500});
        assert.equal(await trial.locator('#sunburst .sb-film').count(),0);
        assert.equal(await trial.evaluate(()=>JSON.stringify([supplies.grove.crown,journal.coins,progress])),previewState);
        await trial.locator('#sb-back').click();
        await trial.emulateMedia({reducedMotion:'reduce'});
        await trial.evaluate(()=>{document.getElementById('home').close();start(1000);});
        await trial.evaluate(async()=>{for(const m of level.solution){if(finished)break;await trySwap(...m);}});
        assert.ok(await trial.evaluate(()=>supplies.grove.crown.milestones.includes(1000)));
        console.log('Verified museum, five streak stages, milestone preview and level 1000 prize.');
        await trial.locator('#result-home').click();
        await trial.locator('#su-open').click();
        await trial.evaluate(()=>document.querySelectorAll('#su-palette button')[journal.fruitCleared.indexOf(Math.max(...journal.fruitCleared))].click());
        await trial.screenshot({path:path.join(target,'my-trees.png')});
        await trial.locator('.su-nav button').nth(3).click();
        await trial.locator('#su-fruit').selectOption('8');
        await trial.emulateMedia({reducedMotion:'no-preference'});
        await trial.locator('#su-demo').click();
        await trial.locator('#su-sample canvas').waitFor({timeout:3000});
        await trial.waitForTimeout(320);
        await trial.screenshot({path:path.join(target,'pineapple-cut.png')});
        await trial.locator('#su-return').click();
        await trial.evaluate(()=>{document.getElementById('home').close();start(6);});
        await trial.emulateMedia({reducedMotion:'reduce'});
        await trial.evaluate(async()=>{for(const m of level.solution.slice(0,-1)){if(finished)break;await trySwap(...m);}});
        await trial.emulateMedia({reducedMotion:'no-preference'});
        await trial.evaluate(async()=>{if(!finished)await trySwap(...level.solution.at(-1));});
        await trial.locator('#result[open]').waitFor({timeout:4000});
        await trial.waitForTimeout(480);
        await trial.screenshot({path:path.join(target,'winning-fruit.png')});
        await trial.waitForTimeout(1260);
        await trial.screenshot({path:path.join(target,'reward-coins.png')});
        await trial.evaluate(()=>document.getElementById('review-skip-finale').click());
        assert.equal(await trial.locator('#result .sb-fx').count(),0);
        assert.equal(await trial.evaluate(()=>document.getElementById('review-gold-value').textContent===number(journal.coins)),true);
        await trial.evaluate(()=>{sunChest(document.getElementById('result'),'Treasure preview',1);});
        await trial.waitForTimeout(805);
        await trial.screenshot({path:path.join(target,'treasure-preview.png')});
        await trial.close();
        console.log('Five actual campaign victories, orchard growth and sliced pineapple animation verified.');
      }
      const bench = await browser.newPage({ viewport: { width, height }, reducedMotion: 'no-preference' });
      try {
        await bench.goto(url);
        await bench.locator('#home[open]').waitFor();
        await bench.locator('#home-play').click();
        const metrics = await bench.evaluate(async () => {
          const started = performance.getEntriesByName('fruit-game-ready').at(-1)?.startTime;
          const intervals = [];
          let previous;
          let sampling = true;
          function sample(time) {
            if (previous !== undefined) intervals.push(time - previous);
            previous = time;
            if (sampling) requestAnimationFrame(sample);
          }
          requestAnimationFrame(sample);
          const moves = engine.legalMoves(state.board);
          const candidates = moves.map(move => [move, engine.play(engine.cloneState(state), ...move).combo]);
          const [pair, cascades] = candidates.sort((one, two) => two[1] - one[1])[0];
          await trySwap(...pair);
          sampling = false;
          intervals.sort((a, b) => a - b);
          return { startupMs: started, cascades, samples: intervals.length,
            framesOver25Ms: intervals.filter(value => value > 25).length,
            p95FrameMs: intervals[Math.max(0, Math.ceil(intervals.length * .95) - 1)] ?? 0 };
        });
        assert.ok(metrics.startupMs > 0 && metrics.samples > 0, name + ' benchmark produced measurements');
        benchmarks.push({ layout: name, width, height, ...metrics });
      } finally {
        await bench.close();
      }
      assert.deepEqual(errors, [], name + ' browser errors');
      await page.close();
    }
    if (record) fs.writeFileSync(goldens, JSON.stringify(reference) + '\n');
    fs.writeFileSync(path.join(target, 'performance.json'), JSON.stringify(benchmarks, null, 2) + '\n');
    console.log('Board, shop and Review passed visual checks at phone, foldable and tablet widths.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
