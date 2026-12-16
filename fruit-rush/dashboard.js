'use strict';

(() => {
  const forecast = FruitForecast;
  const dlg = $('dash-dialog');
  const tr = (en,lg) => supplies.options.language === 'lg' ? lg : en;
  function put(id,value) {
    const element=$(id);
    if (element.textContent !== value) element.textContent=value;
  }
  const goalName = g => goalPresentation(g).name;
  const pos = i => (1+Math.floor(i/engine.WIDTH)) + ',' + (1+i%engine.WIDTH);
  let model, outlook, nextFrame, previousSeconds, reading, owner, finishedWin;
  let direction, nowPace = 5;
  let messageKey = '', priorSwap = 0;
  const remaining = () => activeRun.deadline && !practice ?
    Math.max(0,Math.ceil((activeRun.deadline-Date.now())/1000)) : Infinity;
  const cellName = i => nutrition.fruits[engine.color(state.board[i])].name;

  function goalText(index) {
    const g=state.goals[index], n=reading.left[index], name=goalName(g);
    if (!n) return name + ' ✓';
    if (supplies.options.language==='lg') {
      if (g.type==='turns') return 'Kyusa ebibala emirundi ' + n;
      if (g.type==='score') return 'Funa obubonero ' + number(n);
      return name + ' · ' + number(n) + ' ezisigadde';
    }
    if (g.type==='turns') return n===1 ? 'Make one more swap' : 'Make '+number(n)+' more swaps';
    if (g.type==='score') return 'Score '+number(n)+' more '+(n===1?'point':'points');
    if (g.type==='crate') return 'Break '+n+' more '+(n===1?'crate':'crates');
    if (g.type==='frost') return 'Melt '+n+' frost '+(n===1?'layer':'layers');
    if (g.type==='nectar') return 'Collect '+n+' more Nectar';
    if (g.type==='nutrition') return name+' · '+n+' points left';
    if (g.type==='route') return name+' · '+n+' left';
    return 'Collect '+n+' '+name+' '+(n===1?'tile':'tiles');
  }

  function progress(values) {
    reading = forecast.progress(state,values);
    put('dash-percent',reading.percent+'%');
    $('dash-fill').style.width=reading.percent+'%';
    const stage = finished ? (engine.complete(state) ? 2 : 1) : !review.moves ? 0 : 1;
    for (const [i,id] of ['flow-match','flow-goals','flow-stars','flow-next'].entries()) {
      $(id).classList.toggle('current',stage===i);
      $(id).classList.toggle('complete',i<stage);
    }
    put('flow-goals',tr('Goals ','Ebisuubirwa ')+reading.done+'/'+state.goals.length);
    const possible = state.moves < reading.minimum || (finished && !engine.complete(state)) ? 0 :
      forecast.stars(state.moves-reading.minimum);
    put('flow-stars', '★'.repeat(possible)+'☆'.repeat(3-possible));
    $('flow-stars').setAttribute('aria-label',tr('Up to '+possible+' stars from moves left','Emmunyeenye ezisoboka '+possible));
    put('flow-next', campaignRound() && level.number<engine.TOTAL ?
      tr('Level ','Lv ')+number(level.number+1) : tr('Review','Ebyavuddemu'));
  }
  function suggestion() {
    if (!reading || busy) return;
    let key=tr('Next goal','Ekiddako'), line;
    if (finished) {
      key=tr('Round over','Guwedde');
      line=finishedWin ? tr('All goals complete','Byonna bituukiridde') :
        activeRun.expired ? tr('Time is up','Obudde buwedde') : tr('Out of moves','Enzannya ziwedde');
    } else if (reading.done===state.goals.length) {
      line=tr('Goals complete','Byonna bituukiridde');
    } else if (tool==='harvest') {
      key='Harvest';line=tr('Tap one fruit to clear it','Koona ku kibala kimu');
    } else if (direction) {
      const [a,b]=direction;
      key=tr('Row, column','Olunyiriri, empagi')+' · '+pos(a)+' → '+pos(b);
      line=cellName(a)+' '+(b>a?(b-a===1?'→':'↓'):(a-b===1?'←':'↑'))+' '+cellName(b);
    } else if (outlook?.exact && outlook.wins) {
      key=tr('Winning move','Okuwangula');
      line=supplies.settings.hints ? tr('Tap Show move to finish','Laba enkyusa ewangula') :
        tr('One swap can win','Enkyusa emu emala');
    } else if (previousSeconds <= 15 && previousSeconds>0) {
      key=tr('Time is short','Obudde butono');
      const target=reading.left.findIndex(n=>n>0);
      line=target<0?tr('Check goals','Laba'):goalText(target);
    } else if (state.moves < reading.minimum || (outlook?.exact && !outlook.wins)) {
      key=tr('Moves running low','Enzannya ntono');
      line=canExtend() ? tr('Use +3 before zero','Yongerako +3 nga tezinnaggwa') :
        tr('Try a booster if available','Gezaako obuyambi');
    } else {
      const open=state.goals.map((_,i)=>i).filter(i=>reading.left[i]>0);
      const focus=open.find(i=>state.goals[i].type!=='turns' && supplies.settings.hints && model?.hint?.gain[i]) ?? open[0];
      line=focus===undefined?tr('Goals complete','Byonna bituukiridde'):goalText(focus);
      if (!state.swaps && level.number===1 && !practice && !level.route) {
        key=tr('First swap','Enkyusa esooka');
        line=tr('Line up 3 matching fruits','Gatta ebibala 3 ebifaanagana');
      }
    }
    put('dash-kicker',key);put('dash-tip',line);
  }
  function gauge(label,detail,percent,colour) {
    const key=[label,detail,percent,colour].join('|');
    if (key===messageKey) return;
    messageKey=key;
    put('dash-win-label',label);put('dash-win',detail);
    const ring=$('dash-gauge');
    ring.style.setProperty('--amount',percent+'%');
    ring.style.setProperty('--ring',colour);
    put('dash-gauge', colour==='#ffd16f' ? '★' : percent+'%');
  }
  function paintEstimate() {
    if (!owner || owner!==activeRun || finished || busy) return;
    if (model) {
      outlook=forecast.summarise(model,state.moves,previousSeconds,nowPace);
      const {wins,total,percent,exact}=outlook;
      const count=wins+'/'+total;
      if (exact && wins) gauge(tr('Win now','Wangula'),count+tr(' swaps',' enkyusa'),100,'#ffd16f');
      else if (exact) gauge(state.moves===1 ? tr('Last swap','Enkyusa esembayo') : tr('Time is short','Obudde butono'),tr('No direct win','Kyetaaga obuyambi'),0,'#ff9f81');
      else if (!total) gauge(tr('Win estimate','Omukisa'),tr('No swaps','Tewali nkyusa'),0,'#ff9f81');
      else gauge(tr('Win estimate','Omukisa'),count+tr(' trials',' emirundi'),percent,percent<35?'#ff9f81':percent<70?'#ffd692':'#8ce8c4');
    }
    suggestion();
    if (dlg.open && !$('dash-stats').hidden) stats();
  }
  function time(seconds) {
    if (seconds===previousSeconds) return;
    previousSeconds=seconds;
    paintEstimate();
  }
  function point() {
    const arrow=$('dash-arrow');
    if (finished || busy || !supplies.settings.hints || tool) direction=null;
    else if (hinted.length===2) direction=hinted.slice();
    else if (!direction?.includes(selected)) direction=null;
    if (direction && selected===direction[1]) direction.reverse();
    arrow.hidden=!direction;
    $('dash-show').hidden=!supplies.settings.hints || finished;
    $('dash-show').disabled=busy;
    put('dash-show',direction?tr('Hide arrow','Kweka'):tr('Show move','Laba enkyusa'));
    if (direction) {
      const [a,b]=direction;
      const start=cells[a].getBoundingClientRect(),end=cells[b].getBoundingClientRect();
      const frame=arrow.parentElement.getBoundingClientRect();
      arrow.style.left=((start.left+end.left+start.width)/2-frame.left)+'px';
      arrow.style.top=((start.top+end.top+start.height)/2-frame.top)+'px';
      arrow.style.setProperty('--angle',(b-a===1?0:b-a===-1?180:b>a?90:-90)+'deg');
      for (const i of direction) cells[i].classList.add('hinted');
    }
    suggestion();
  }
  function refresh() {
    cancelAnimationFrame(nextFrame);
    owner=activeRun;
    model=outlook=null;
    previousSeconds=remaining();
    progress();
    point();
    if (finished) {end(engine.complete(state));return;}
    put('dash-win-label',tr('Win estimate','Omukisa'));
    put('dash-win',tr('Checking…','Lindako…'));
    put('dash-gauge','…');
    $('dash-gauge').style.setProperty('--amount','0%');
    messageKey='';
    if (engine.complete(state)||!state.moves) return;
    const run=activeRun, task=forecast.analyse(state);
    function slice() {
      if (run!==activeRun || busy || finished) return;
      const until=performance.now()+4;
      do {
        const step=task.next();
        if (step.done) {
          model=step.value;
          paintEstimate();
          return;
        }
      } while (performance.now()<until);
      nextFrame=requestAnimationFrame(slice);
    }
    nextFrame=requestAnimationFrame(slice);
  }
  function start() {
    finishedWin=false;
    direction=null;
    priorSwap=review.moves || 0;
    nowPace=activeRun.dashboardPace>=1 && activeRun.dashboardPace<=15 ? activeRun.dashboardPace : 5;
    refresh();
  }
  function move(playedAt) {
    if (activeRun.startedAt && review.moves>priorSwap) {
      const elapsed=playedAt-activeRun.startedAt;
      const duration=(elapsed-(activeRun.dashboardLast || 0))/1000;
      if (duration>0) nowPace=.65*nowPace+.35*Math.min(15,Math.max(1,duration));
      activeRun.dashboardPace=nowPace;
      activeRun.dashboardLast=elapsed;
    }
    priorSwap=review.moves;
  }
  function lock(locked) {
    for(const id of ['dash-estimate','dash-progress','dash-show','dash-how']) $(id).disabled=locked;
    if (locked) {
      cancelAnimationFrame(nextFrame);
      direction=null;
      $('dash-arrow').hidden=true;
      put('dash-kicker',tr('Playing','Ozannya'));put('dash-tip',tr('Resolving the swap…','Lindako…'));
    } else refresh();
  }
  function end(won) {
    finishedWin=won;cancelAnimationFrame(nextFrame);
    progress();point();
    const label=won?tr('Level won','Owangudde'):tr('Level over','Guwedde');
    gauge(label,won?'★'.repeat(forecast.stars(state.moves)):tr('Try again','Ddamu'),won?100:0,won?'#ffd16f':'#ff9f81');
  }
  function translate() {
    put('dash-score-caption',tr('Score','Obubonero'));
    put('dash-progress-label',tr('Goal progress','Omutindo'));
    put('flow-match',tr('Swap','Kyusa'));
    put('dash-how',tr('How to play','Enzannya'));
    put('home-how',tr('How to play · Try a swap','Yiga okukyusa ebibala'));
    put('brief-how',tr('How to play','Yiga okuzannya'));
    put('dash-lesson-tab',tr('How to play','Yiga okuzannya'));
    put('dash-stats-tab',tr('Performance','Omutindo'));
    progress();point();
    if (finished) end(engine.complete(state));else paintEstimate();
  }
  $('dash-show').onclick=()=>{
    if (busy || finished || !supplies.settings.hints || !window.orchardClock.beforeMove()) return;
    if (direction) {
      direction=null;hinted=[];renderBoard();
      setMessage(tr('Choose a swap.','Kyusa ebibala.'));
    } else {
      $('hint').click();
      if (direction) {
        const r=cells[direction[1]].getBoundingClientRect();
        if (r.bottom>innerHeight || r.top<$('round-panel').getBoundingClientRect().bottom)
          board.scrollIntoView({block:'end',behavior:'instant'});
      }
    }
  };
  function positionArrow(){if(direction)point();}
  if(typeof ResizeObserver==='function') new ResizeObserver(positionArrow).observe(board);
  window.addEventListener('resize',positionArrow);
  $('garden-controls').addEventListener('change',()=>{if(!busy&&!finished)refresh();});

  function stats() {
    const personal=campaignRound() ? journal.scores[level.number] : null;
    put('dash-stats-level',$('level-title').textContent);
    const metrics=[
      [tr('Score','Obubonero'),number(state.score)],
      [tr('Moves left','Enzannya'),number(state.moves)],
      [tr('Best cascade','Ebiddiriŋŋana'),review.cascade+'×'],
      [tr('Swaps','Enkyusa'),number(review.moves)],
      [tr('Fusions','Amaanyi'),number(review.fusions)],
      personal ? [tr('Your best','Obusinga'),number(personal)] :
        [tr('Goals','Ebisuubirwa'),reading.done+'/'+state.goals.length]
    ];
    $('dash-metrics').replaceChildren(...metrics.map(([label,value])=>{
      const box=document.createElement('div'),strong=document.createElement('strong');
      strong.textContent=value;box.append(label,strong);return box;
    }));
    const grade=reading.minimum>state.moves?0:forecast.stars(state.moves-reading.minimum);
    const rate=nowPace.toFixed(1);
    let title=tr('Checking possible finishes…','Lindako…'),note='',pace='';
    if (finished) {
      title=$('result-title').textContent;
    } else if (outlook) {
      const {wins,total,exact,available}=outlook;
      if (exact) {
        title=tr(wins+' of '+total+' swaps win now',wins+' ku '+total+' ziwangula kati');
        note=tr('Every valid swap was checked. Tap Show move for a suggestion if hints are on.',
          'Enkyusa zonna zigezeseddwa. Koona ku Laba enkyusa.');
      } else if (total) {
        title=tr(wins+' of '+total+' trials won',wins+' ku '+total+' ziwangudde');
        note=tr('We tried 24 paths on copies of your fruit. Half favour goals and half try varied swaps. They use no boosters. Your own choices and speed can change the outcome.',
          'Tugezesa amakubo 24 ku bifaananyi by’omuzannyo gwo nga tetukozesa buyambi. Enkyusa zo n’obwangu bwo bikyusa ebivaamu.');
      } else title=tr('No legal swap found','Tewali nkyusa');
      if (Number.isFinite(previousSeconds)) {
        pace=tr('At about '+rate+' s per swap, there is time for roughly '+available+' more. ',
          'Enkyusa emu etwala sekonda '+rate+' · osobola okuzannya emirundi '+available+'. ');
        if(!review.moves) pace+=tr('We start at five seconds and adjust to your pace.','Tutandikira ku sekonda ttaano.');
      } else pace=tr('This board has no time limit.','Tewali kkomo lya budde.');
      if(state.route)note+=tr(' Route choices may change the forecast.','Okulonda ekkubo kuyinza okukyusa ebivaamu.');
    }
    put('dash-forecast-title',title);put('dash-explain',note);put('dash-pace',pace);
    put('dash-stars',tr('Star ceiling from remaining moves · '+(finished&&!finishedWin?0:grade)+
      '. Win with 6 or more moves left for 3 stars, 3–5 for 2, or 0–2 for 1. Every goal must be met.',
      'Wangula ng’osigazza enzannya 6 okufuna emmunyeenye 3, 3–5 okufuna 2, oba 0–2 okufuna 1. Tuukiriza ebigendererwa byonna.'));
    put('dash-milestone-label',tr('Score milestones','Obubonero'));
    put('dash-milestone-note',number(state.score)+' / '+number($('jubilee-score').max)+tr(' points. Diamonds show scoring milestones.',' obubonero.'));
    put('dash-tasks-label',tr('Goals left','Ebisigadde'));
    $('dash-tasks').replaceChildren(...state.goals.map((g,i)=>{
      const p=document.createElement('p');p.textContent=goalText(i);return p;
    }));
  }

  // A separate, fixed miniature board teaches adjacent swaps. It has no link to
  // state.board, the refill stream, boosters or the results journal.
  const lessons=[
    {tiles:[0,1,0,2, 4,0,3,4, 1,2,4,1],pair:[1,5],line:[0,1,2],
      title:['Make a row of three','Gatta ebibala bisatu'],
      tip:['Swap the mango with the strawberry below it. Tap both fruits or swipe down.',
        'Kyusa omuyembe ne Strawberry eri wansi waagwo. Koona ku bibala byombi oba sereesa wansi.'],
      win:['Three strawberries match. The fruit above falls into the spaces.','Strawberry ssatu zikwataganye. Ebirala bikka.']},
    {tiles:[1,3,4,2, 3,4,3,1, 2,1,4,0],pair:[5,6],line:[2,6,10],
      title:['Clear the frost','Saanuusa omuzira'],
      tip:['Move the blueberry right to complete the blue column on the ice.',
        'Sereesa Blueberry ku ddyo okugatta bisatu ku muzira.'],
      win:['The match melts a layer of frost. Clear another layer if ice remains.',
        'Omuzira gusaanuuse. Ddamu singa guba gukyaliwo.']},
    {tiles:[4,2,1,0, 1,1,4,1, 0,3,2,4],pair:[2,6],line:[4,5,6,7],
      title:['Make a Crossbeam','Kola Crossbeam'],
      tip:['Move the top mango down to make four mangoes in a row.',
        'Sereesa omuyembe ogw’okungulu wansi okugatta emiyembe ena.'],
      win:['Four in a line create a Crossbeam. Swap it to fire along the board.',
        'Ebibala bina bikola Crossbeam. Gikyuse okukozesa amaanyi gaayo.']}
  ];
  let lesson=0, picked=-1, solved=false, pointerStart=null, ignoreTapUntil=0;
  const demo=$('demo-grid');
  function demoDraw() {
    const task=lessons[lesson],tiles=task.tiles.slice();
    const [a,b]=task.pair;
    if(solved) [tiles[a],tiles[b]]=[tiles[b],tiles[a]];
    const lang=supplies.options.language==='lg'?1:0;
    put('demo-step',tr('Practice ','Okugezaako ')+(lesson+1)+' / '+lessons.length);
    put('demo-title',task.title[lang]);
    put('demo-instructions',task.tip[lang]);
    put('demo-feedback',solved ? task.win[lang]:tr('Try the two outlined fruits.','Gezaako ebibala ebirambiddwa.'));
    put('demo-replay',solved ? tr('Try again','Ddamu'):tr('Show me','Ndaga'));
    put('demo-next',lesson===2 ? tr('First lesson','Essomo erisooka'):tr('Next lesson','Eddako'));
    demo.classList.toggle('solved',solved);
    const focused=demo.contains(document.activeElement)?document.activeElement.dataset.tile:null;
    demo.replaceChildren(...tiles.map((v,i)=>{
      const button=document.createElement('button');
      button.type='button';button.dataset.tile=i;
      button.setAttribute('aria-label',nutrition.fruits[v].name+' · '+(1+Math.floor(i/4))+', '+(1+i%4)+
        (!solved&&task.pair.includes(i)?tr(' · Try this tile',' · Gezaako kino'):''));
      button.setAttribute('aria-pressed',String(i===picked));
      button.classList.toggle('demo-pair',!solved && task.pair.includes(i));
      button.classList.toggle('demo-match',solved && task.line.includes(i));
      button.classList.toggle('demo-ice',lesson===1 && i===6 && !solved);
      button.append(fruit(v));
      if (!solved && i===a) {
        const arrow=document.createElement('i');
        arrow.textContent=b===a+1?'→':'↓';arrow.setAttribute('aria-hidden','true');
        button.append(arrow);
      }
      return button;
    }));
    if(focused!=null)demo.children[focused].focus({preventScroll:true});
  }
  function attempt(a,b) {
    const task=lessons[lesson];
    picked=-1;
    const valid=task.pair.includes(a)&&task.pair.includes(b)&&a!==b;
    solved=valid;
    demoDraw();
    if (!valid) {
      put('demo-feedback',tr('Try the highlighted neighbours. Swap across or down.','Kyusa ebibala ebirambiddwa ebiriraanaganye.'));
      return;
    }
    if (motionOff()) return;
    const x=demo.children[a].getBoundingClientRect(),y=demo.children[b].getBoundingClientRect();
    for(const [i,m] of [[a,1],[b,-1]])demo.children[i].firstChild.animate?.([
      {transform:'translate('+((y.left-x.left)*m)+'px,'+((y.top-x.top)*m)+'px)'},
      {transform:'none'}],{duration:330,easing:'ease-out'});
    task.line.forEach((i,k)=>demo.children[i].animate?.([{transform:'scale(1)'},{transform:'scale(1.12)'},{transform:'none'}],
      {delay:330+45*k,duration:260}));
  }
  demo.onclick=e=>{
    const tile=e.target.closest('button');
    if (!tile || solved || (e.detail && performance.now()<ignoreTapUntil))return;
    const i=Number(tile.dataset.tile);
    if(picked<0||picked===i) {picked=picked===i?-1:i;demoDraw();}
    else attempt(picked,i);
  };
  demo.onpointerdown=e=>{
    const tile=e.target.closest('button');
    if(!tile||solved||!e.isPrimary)return;
    pointerStart={i:+tile.dataset.tile,x:e.clientX,y:e.clientY,id:e.pointerId};
    tile.setPointerCapture(e.pointerId);
  };
  demo.onpointercancel=()=>{pointerStart=null;};
  demo.onpointerup=e=>{
    if(!pointerStart||pointerStart.id!==e.pointerId)return;
    const {i,x,y}=pointerStart;pointerStart=null;
    const dx=e.clientX-x,dy=e.clientY-y;
    if(Math.max(Math.abs(dx),Math.abs(dy))<12)return;
    ignoreTapUntil=performance.now()+300;
    attempt(i,i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):4*Math.sign(dy)));
  };
  $('demo-replay').onclick=()=>{
    if (solved) {picked=-1;solved=false;demoDraw();}
    else attempt(...lessons[lesson].pair);
  };
  $('demo-next').onclick=()=>{lesson=(lesson+1)%lessons.length;picked=-1;solved=false;demoDraw();};
  function rules() {
    const items=[
      tr('Swap neighbours across or down. Match at least three in a line. A valid swap costs one move, even when more matches fall into place.',
         'Kyusa ebibala ebiriraanaganye ku ludda oba okuva waggulu okudda wansi. Gatta bisatu oba okusingawo. Enkyusa emu etwala oluzannya lumu.'),
      tr('Fill every goal bar. Swaps count valid moves. Break crates and frost by matching on them. Match on or beside Nectar to collect it.',
         'Maliriza ebigendererwa byonna. Gatta ku bisanduuko oba ku muzira. Gatta ku Nectar oba okumpi nayo.'),
      tr('Four in a line make a Crossbeam. A T or L makes a Sunburst. Five make a Prism. Swap two powered fruits to combine them.',
         'Bina mu lunyiriri bikola Crossbeam. T oba L bikola Sunburst. Bitaano bikola Prism. Kyusa bibiri eby’amaanyi.'),
      tr('The first counter to reach zero ends a campaign level. A winning last swap still counts. Use +3 moves before zero. Review opens the next level automatically. Retry missed levels from Map.',
         'Obudde oba enzannya bwe biggwa, omutendera gukoma. Osobola okuwangula ku luzannya olusembayo. Kozesa +3 nga tezinnaggwa. Ddamu omutendera ku Maapu.')
    ];
    $('dash-rules').replaceChildren(...items.map((text,i)=>{
      const p=document.createElement('p'),b=document.createElement('b');
      b.textContent=(i+1)+'  ';p.append(b,text);return p;
    }));
  }
  function tab(training) {
    $('dash-lesson').hidden=!training;$('dash-stats').hidden=training;
    $('dash-lesson-tab').setAttribute('aria-pressed',String(training));
    $('dash-stats-tab').setAttribute('aria-pressed',String(!training));
    put('dash-dialog-title',training?tr('How to play','Yiga okuzannya'):tr('Performance','Omutindo'));
    if(training){demoDraw();rules();}else stats();
    dlg.scrollTop=0;
    $(training?'dash-lesson':'dash-stats').scrollTop=0;
  }
  let returnTo;
  function open(training,from) {
    if (busy || dlg.open) return;
    returnTo=from;
    const held=window.orchardClock.pauseLesson();
    if ($('result').open) {window.orchardClock.resumeLesson();return;}
    const live=activeRun.deadline&&!practice&&!finished;
    put('dash-clock-note', held ? tr('Campaign paused · Your moves are safe','Omuzannyo guyimiriziddwa') :
      live ? tr('This challenge clock keeps running.','Obudde bukyagenda.') : tr('Try the lesson without spending moves.','Gezaako nga tosaasaanya nzannya.'));
    put('dash-back',from==='home'?tr('Back to Home','Ddayo awaka'):from==='brief'?tr('Back to briefing','Ddayo ku nteekateeka'):tr('Return to game','Ddayo mu muzannyo'));
    $('dash-stats-tab').hidden=from==='brief';
    picked=-1;solved=false;lesson=0;
    tab(training);
    dlg.showModal();dlg.scrollTop=0;
  }
  $('dash-how').onclick=()=>open(true,'board');
  $('home-how').onclick=()=>open(true,'home');
  $('brief-how').onclick=()=>open(true,'brief');
  $('dash-progress').onclick=$('dash-estimate').onclick=()=>open(false,'board');
  $('dash-lesson-tab').onclick=()=>tab(true);
  $('dash-stats-tab').onclick=()=>tab(false);
  // The native close event is queued until a later animation frame. Release
  // the input lock now so a tap immediately after Return is a real first tap.
  function resumeBoard() {
    if (dlg.open || !returnTo) return;
    const from=returnTo;
    returnTo=null;
    window.orchardClock.resumeLesson();
    if (from==='board' && !finished)positionArrow();
  }
  function dismiss() { dlg.close();resumeBoard(); }
  $('dash-close').onclick=$('dash-back').onclick=dismiss;
  dlg.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
  dlg.addEventListener('close',resumeBoard);
  window.playDashboard={start,progress,lock,refresh,point,move,end,time,translate,hint:()=>model?.hint};
  translate();start();
})();
