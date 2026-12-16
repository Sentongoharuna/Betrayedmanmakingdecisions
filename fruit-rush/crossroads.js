'use strict';

const routeRecord = supplies.expedition;
const routeNames = Object.entries(engine.routeModes);
const routeKind = $('route-kind');
let pinnedLevel = 0;
routeKind.replaceChildren(...routeNames.map(([id, mode]) => new Option(mode.title, id)));

function renderPinnedRoute() {
  const pins = routeRecord.pins;
  $('pinned-list').replaceChildren(...pins.map((pin, index) => {
    const row = document.createElement('li');
    const earned = (pin.kind === 'mastery' ? journal.masteryTrials : journal.trials).includes(pin.id);
    const open = document.createElement('button');
    open.textContent = (earned ? '✓ ' : '') + 'Level ' + number(pin.id) + ' · ' + (pin.kind === 'mastery' ? 'Mastery' : 'Field');
    open.disabled = pin.id > unlocked;
    open.addEventListener('click', () => {
      $('routes').close();
      previewMission(pin.id, false, null, true);
    });
    const remove = document.createElement('button');
    remove.textContent = 'Remove';
    remove.addEventListener('click', () => {
      pins.splice(index, 1);
      persistSupplies();
      renderPinnedRoute();
    });
    row.append(open, remove);
    return row;
  }));
}

function showRoutes() {
  $('route-level').value = Math.min(unlocked, level.number);
  describeRoute();
  renderPinnedRoute();
  $('routes').showModal();
}

for (const [button, from] of [['home-routes', 'home'], ['map-pins', 'map'], ['review-pins', 'result']]) {
  $(button).addEventListener('click', () => {
    $(from).close();
    showRoutes();
  });
}
$('routes-close').addEventListener('click', () => $('routes').close());
$('routes-home').addEventListener('click', () => closeToHome('routes'));

function describeRoute() {
  const id = $('route-level').valueAsNumber;
  const kind = routeKind.value;
  const reward = routeRecord.routes.includes(kind + ':' + id) ? 'Reward collected.' : 'First clear earns one Harvest.';
  $('route-help').textContent = engine.routeModes[kind].help + ' ' + reward;
  const locked=kind==='crown'&&!engine.markets.every(k=>routeRecord.routes.includes(k+':'+id));
  if(locked)$('route-help').textContent+=' Earn the four city seals in Pearl Cup to play for rewards.';
  const secret=kind==='cavern'&&progress[id]!==3, boss=kind==='guardian'&&id%50!==0;
  if(secret||boss)$('route-help').textContent+=secret?' Earn three stars in the campaign first.':' Guardian rewards open every 50 levels.';
  $('route-play').disabled = secret || boss || locked || !Number.isInteger(id) || id < 1 || id > unlocked;
  $('route-practice').disabled = !Number.isInteger(id) || id < 1 || id > engine.TOTAL;
}

routeKind.addEventListener('change', describeRoute);
$('route-level').addEventListener('input', describeRoute);
for (const [button, trial] of [['route-play', false], ['route-practice', true]]) {
  $(button).addEventListener('click', () => {
    if ($(button).disabled) return;
    const id = $('route-level').valueAsNumber;
    const kind = routeKind.value;
    const enter = () => {
      $('routes').close();
      start(id, trial, null, false, null, null, null, null, { variant: kind, modifier: $('designs-modifier').value });
    };
    if (!window.harvestPreview?.(kind, id, enter)) enter();
  });
}

function updatePin() {
  const marked = routeRecord.pins.some(pin => pin.id === pinnedLevel && pin.kind === $('brief-pin-kind').value);
  $('brief-pin').textContent = marked ? 'Remove pin' : 'Pin level';
  $('brief-pin').disabled = !marked && routeRecord.pins.length >= 5;
  $('brief-pin-status').textContent = routeRecord.pins.length + ' / 5 pinned';
}

window.refreshOrchardPin = (id, hidden) => {
  pinnedLevel = id;
  $('brief-pin-row').hidden = hidden;
  $('brief-pin-status').hidden = hidden;
  updatePin();
};

$('brief-pin-kind').addEventListener('change', updatePin);
$('brief-pin').addEventListener('click', () => {
  const pins = routeRecord.pins;
  const kind = $('brief-pin-kind').value;
  const index = pins.findIndex(pin => pin.id === pinnedLevel && pin.kind === kind);
  if (index >= 0) pins.splice(index, 1);
  else if (pins.length < 5) pins.push({ id: pinnedLevel, kind });
  persistSupplies();
  updatePin();
});

function exactPlanting() {
  const pick = $('brief-giant').value;
  const id = pendingMission?.id;
  const available = pick !== '' && id && journal.fruitBadges.includes(Number(pick));
  $('brief-exact-label').hidden = !available;
  const menu = $('brief-exact');
  if (!available) {
    menu.replaceChildren();
    return;
  }
  const old = menu.value;
  const mission = pendingMission.mission;
  const advantage = mission.field?.[$('brief-advantage').value];
  menu.replaceChildren(new Option('Automatic placement', ''), ...mission.board.flatMap((tile, cell) =>
    engine.color(tile) === Number(pick) && !engine.power(tile) && advantage?.cell !== cell
      ? [new Option('Row ' + (Math.floor(cell / engine.WIDTH) + 1) + ', column ' + (cell % engine.WIDTH + 1), cell)] : []));
  if ([...menu.options].some(option => option.value === old)) menu.value = old;
}
window.refreshExactPlanting = exactPlanting;
for (const id of ['brief-giant', 'brief-advantage', 'brief-style', 'brief-seed', 'loadout-apply']) {
  $(id).addEventListener(id === 'loadout-apply' ? 'click' : 'change', exactPlanting);
}

const fusionIds = ['a', 'b'];
for (const slot of fusionIds) {
  const menu = $('fusion-fruit-' + slot);
  menu.replaceChildren(...nutrition.fruits.map((item, index) => new Option(item.name, index)));
  menu.value = slot === 'a' ? 0 : 6;
  menu.addEventListener('change', () => {
    selectFusionStyle(slot);
    renderFusion();
  });
  $('fusion-style-' + slot).addEventListener('change', () => renderFusion());
  selectFusionStyle(slot);
}

function selectFusionStyle(slot) {
  const color = Number($('fusion-fruit-' + slot).value);
  $('fusion-style-' + slot).replaceChildren(...nutrition.talents[color].modes.map((mode, index) => new Option(mode.name, index)));
}

function renderFusion(execute = false) {
  const demo = engine.createState({ ...engine.generate(engine.PINEAPPLE_LEVEL), goals: [] });
  const pair = [27, 28];
  for (const [index, slot] of fusionIds.entries()) {
    const color = Number($('fusion-fruit-' + slot).value);
    const mode = Number($('fusion-style-' + slot).value);
    demo.board[pair[index]] = color | engine.TALENTS[mode];
  }
  const run = engine.play(demo, ...pair, true);
  const burst = run.frames.find(frame => frame.hits.length);
  const hit = new Set(burst.hits);
  $('fusion-grid').replaceChildren(...burst.board.map((tile, index) => {
    const cell = document.createElement('span');
    cell.className = 'cell' + (hit.has(index) ? ' fusion-target' : '') +
      (pair.includes(index) ? ' giant' : '') + (execute && hit.has(index) ? ' hit' : '');
    cell.append(fruit(engine.color(tile)));
    return cell;
  }));
  $('fusion-report').textContent = (execute ? 'Fusion fired. ' : 'Preview. ') + 'First burst targets ' + hit.size +
    ' tiles' + (execute ? ' · ' + number(demo.score) + ' points including cascades.' : '.');
  if (execute) OrchardAudio.play('fusion');
}
$('fusion-test').addEventListener('click', () => renderFusion(true));
$('fusion-reset').addEventListener('click', () => renderFusion());
$('home-fusion').addEventListener('click', () => {
  $('home').close();
  renderFusion();
  $('fusion-lab').showModal();
});
$('fusion-close').addEventListener('click', () => $('fusion-lab').close());
$('fusion-home').addEventListener('click', () => closeToHome('fusion-lab'));

const labels = {
  'step-home': 'Awaka', 'step-map': 'Maapu', 'step-workshop': 'Okugezaako', 'step-brief': 'Enteekateeka',
  'step-play': 'Zannya', 'step-review': 'Ebyavuddemu', 'home-play': 'Weeyongere', 'home-map': 'Maapu y’ennimiro',
  'home-guide': 'Obusobozi bw’ebibala', 'home-daily': 'Omuzannyo gwa leero', 'home-basket': 'Ekibbo ky’ebiyamba',
  'home-brief': 'Teekateeka omutendera', 'home-workshop': 'Okugezaako okukwataganya', 'home-routes': 'Amakubo g’ennimiro',
  'home-fusion': 'Okugezaako ebibala bibiri', 'home-backup': 'Tereka era ssaamu', 'home-expedition': 'Olugendo lw’ennimiro',
  'brief-play': 'Tandika omutendera', 'result-home': 'Awaka', 'result-map': 'Maapu',
  'moves-caption': 'Enzannya', 'time-caption': 'Obudde', 'keep-review': 'Sigala ku byavuddemu',
  'review-replay': 'Laba engeri gye wazannya', 'practice-undo': 'Jjulula oluzannya', 'retry': 'Ddamu',
  'route-play': 'Tandika ekkubo', 'route-practice': 'Gezaako ekkubo', 'fusion-test': 'Gezaako ebibala byombi',
  'routes-home': 'Awaka', 'fusion-home': 'Awaka', 'backup-home': 'Awaka', 'expedition-home': 'Awaka'
};
for (const id of Object.keys(labels)) $(id).dataset.english = $(id).textContent;
window.updateOrchardLanguage = () => {
  const language = supplies.options.language;
  document.documentElement.lang = language;
  for (const [id, translation] of Object.entries(labels)) $(id).textContent = language === 'lg' ? translation : $(id).dataset.english;
  const settings = { briefings: 'Enteekateeka y’omutendera', hints: 'Obuyambi', effects: 'Entambula', particles: 'Emikolo',
    sound: 'Amaloboozi', music: 'Ennyimba', symbols: 'Obubonero bw’ebibala', aim: 'Laba aw’okutunuulira',
    timed: 'Obudde bw’emizannyo emirala', praise: 'Ebigambo eby’okusiima', trials: 'Londoola ebigendererwa', haptics: 'Okukankana', autoNext: 'Yanguya okudda ku mutendera oguddako' };
  for (const button of document.querySelectorAll('[data-setting]')) {
    const node = button.firstChild;
    button.dataset.english ||= node.textContent.trim();
    node.textContent = (language === 'lg' ? settings[button.dataset.setting] : button.dataset.english) + ' ';
    if (language === 'lg') button.querySelector('b').textContent = button.getAttribute('aria-pressed') === 'true' ? 'Kiggule' : 'Kiggale';
    else button.querySelector('b').textContent = button.getAttribute('aria-pressed') === 'true' ? 'On' : 'Off';
  }
  window.orchardLocalizeRound?.();
  window.playDashboard?.translate();
};
window.orchardLocalizeRound = () => {
  if (supplies.options.language !== 'lg') {
    if ($('home').open) $('home-next').textContent = 'Campaign resumes at Level ' + number(unlocked) + ' · ' +
      number(journal.trials.length) + ' field trials · ' + number(journal.masteryTrials.length) + ' mastery trials.';
    return;
  }
  if ($('home').open) $('home-next').textContent = 'Weeyongere ku mutendera ' + number(unlocked) + '.';
  if ($('briefing').open) {
    const mission = pendingMission.mission;
    $('brief-title').textContent = pendingMission.day !== null ? 'Omuzannyo gwa leero' : 'Omutendera ' + number(mission.number);
    $('brief-info').textContent = 'Enzannya ' + number(mission.moves);
    $('brief-time').textContent = pendingMission.isPractice || (pendingMission.day !== null && !supplies.settings.timed) ? 'Tewali kkomo lya budde' :
      'Obudde ' + timeText(timeLimit(mission, false));
  }
  if ($('result').open) $('result-title').textContent = activeRun.expired ? 'Obudde buwedde' :
    engine.complete(state) ? 'Omutendera guwedde!' : 'Enzannya ziwedde';
  if (!level.route && weeklyWeek === null) $('level-title').textContent = dailyDay === null ? 'Omutendera ' + number(level.number) : 'Omuzannyo gwa leero';
};
window.updateOrchardLanguage();

let clockPoll;
let lessonPause;
let announced = new Set();
function timeText(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
function timeLimit(mission, division, clock = supplies.options.clock) {
  const terrain = mission.crates.length + mission.frost.length + mission.nectar.length;
  const seconds = mission.full ? 120+Math.round((mission.moves-20)*7.5) : Math.max(65, mission.moves * 7 + terrain + (mission.route ? 14 : 0));
  return Math.round(seconds * (division ? 1 : ({ standard: 1, relaxed: 1.5, sprint: .75 })[clock]));
}
function stopClock() {
  clearInterval(clockPoll);
  clockPoll = null;
}
function paintTime(remaining, total) {
  const clock = $('level-clock');
  const label = timeText(remaining);
  if ($('time-left').textContent !== label) $('time-left').textContent = label;
  clock.classList.toggle('urgent', remaining <= 15);
  clock.style.setProperty('--left', Math.min(100, 100 * remaining / Math.max(1, total)) + '%');
}
function tickClock() {
  if (!activeRun?.deadline || finished || practice || lessonPause?.run === activeRun) return;
  const remaining = Math.max(0, Math.ceil((activeRun.deadline - (activeRun.endedAt ?? Date.now())) / 1000));
  paintTime(remaining, (activeRun.deadline - activeRun.startedAt) / 1000);
  window.playDashboard?.time(remaining);
  if ([30, 10, 0].includes(remaining) && !announced.has(remaining)) {
    announced.add(remaining);
    window.journeyCue?.(remaining ? remaining + ' seconds remaining' : 'Countdown ended');
    if (remaining && supplies.options.alerts !== 'off') {
      $('clock-alert').textContent = supplies.options.language === 'lg' ? 'Sekonda ' + remaining + ' zisigadde.' :
        remaining + ' seconds remaining.';
      if (supplies.options.alerts === 'both') {
        OrchardAudio.play('miss');
        buzz(remaining === 10 ? [18, 25, 18] : 12);
      }
    }
  }
  if (busy || engine.complete(state) || (remaining && state.moves > 0)) return;
  if (!remaining && state.moves > 0) {
    activeRun.expired = true;
    activeRun.endedAt = activeRun.deadline;
  }
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  finish(false);
}
function syncClock(begin) {
  stopClock();
  const running = (campaignRound() || supplies.settings.timed || activeRun.challengeClock) && !practice && !finished;
  $('level-clock').hidden = !running;
  if (!running) return;
  if (begin && !activeRun.deadline) {
    announced = new Set();
    $('clock-alert').textContent = '';
    activeRun.startedAt = Date.now();
    activeRun.clockMode = activeRun.challengeClock ?? supplies.options.clock;
    activeRun.deadline = activeRun.startedAt + timeLimit(level, weeklyWeek !== null, activeRun.clockMode) * 1000;
    window.jubileeAttempt?.();
    persistSupplies();
  }
  if (activeRun.deadline) {
    tickClock();
    if (!finished) clockPoll = setInterval(tickClock, 250);
  } else {
    const allowance = timeLimit(level, weeklyWeek !== null, activeRun.challengeClock ?? supplies.options.clock);
    paintTime(allowance, allowance);
  }
}
window.orchardClock = {
  sync: syncClock, stop: stopClock,
  allowance: (mission, ranked) => timeText(timeLimit(mission, ranked)),
  check: tickClock,
  pauseLesson() {
    if (!campaignRound() || !activeRun.deadline || busy || finished || lessonPause) return false;
    tickClock();
    if (finished) return false;
    lessonPause = {run:activeRun, at:Date.now()};
    stopClock();
    return true;
  },
  resumeLesson() {
    const pause = lessonPause;
    lessonPause = null;
    if (!pause || pause.run !== activeRun || finished) return;
    const duration = Math.max(0, Date.now() - pause.at);
    activeRun.startedAt += duration;
    activeRun.deadline += duration;
    persistSupplies();
    syncClock(false);
  },
  beforeMove() {
    if (busy || finished || lessonPause?.run === activeRun) return false;
    if (!activeRun.deadline) syncClock(true);
    else tickClock();
    return !finished && state.moves > 0;
  },
  change() {
    if (!campaignRound() && !supplies.settings.timed && !activeRun.challengeClock) { delete activeRun.deadline; delete activeRun.startedAt; }
    syncClock(false);
  }
};
syncClock(false);
// Closing Home via Back or returning from a menu can reveal a board without pressing Continue.
document.addEventListener('close', () => {
  if (!finished && !practice && !activeRun.deadline && !document.querySelector('dialog[open]')) syncClock(true);
}, true);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tickClock(); });

let praisedAt = 0;
const praiseLuganda = {
  'Sweet cascade!': 'Okoze bulungi!',
  'Brilliant harvest!': 'Ebibala bingi!',
  'Orchard complete. Excellent!': 'Okoze bulungi nnyo!',
  'Swap three matching fruits.': 'Gatta ebibala bisatu ebifaanagana.'
};
window.orchardPraise = text => {
  if (!text) return;
  const language = supplies.options.language;
  const line = language === 'lg' ? praiseLuganda[text] ?? text : text;
  $('play-praise').textContent = line;
  if (!supplies.settings.praise || !supplies.sound || (Date.now() - praisedAt < 1400 && !finished)) return;
  if(window.voice24){praisedAt=Date.now();window.voice24(text);return;}
  const intensity = supplies.options.voiceFx === 'soft' ? .55 : 1;
  if (window.OrchardDevice?.cheerLocalized) {
    praisedAt = Date.now();
    window.OrchardDevice.cheerLocalized(text, language, intensity * supplies.options.effectsVolume / 100);
    return;
  }
  if (!window.speechSynthesis) return;
  const available = speechSynthesis.getVoices().filter(candidate => candidate.localService && candidate.lang.startsWith(language));
  const voice = available.find(candidate => /female|samantha|victoria|zira|susan|karen|aria/i.test(candidate.name)) ?? available[0];
  if (!voice) return;
  const cheer = new SpeechSynthesisUtterance(line);
  cheer.voice = voice;
  cheer.pitch = 1.15;
  cheer.rate = 1.05;
  cheer.volume = intensity * supplies.options.effectsVolume / 100;
  praisedAt = Date.now();
  speechSynthesis.speak(cheer);
};

window.orchardCelebration = (gold, previous) => {
  window.orchardPraise(window.sunPhrase?.()||(level.number%100===0?'Orchard complete. Excellent!':level.route?.kind==='guardian'?'You did it!':review.cascade>3?'Incredible harvest!':'Level complete!'));
  if (motionOff() || !gold || ['mascot', 'instant'].includes(supplies.options.ceremony) || supplies.options.coinsFx === 'off' || typeof Element.prototype.animate !== 'function') return;
  if(window.sunCoins?.(gold,previous))return;
  const panel = $('result');
  const top = $('review-gold').getBoundingClientRect();
  const mark = $('result-mark').getBoundingClientRect();
  const value = $('review-gold-value');
  const total = previous + gold;
  value.textContent = number(previous);
  const count = Math.min(gold, supplies.options.coinsFx === 'soft' ? 4 : 13);
  for (let i = 0; i < count; i++) {
    const coin = document.createElement('span');
    coin.className = 'flying-gold';
    coin.setAttribute('aria-hidden', 'true');
    const angle = i / count * Math.PI * 2;
    coin.style.left = mark.left + mark.width / 2 + 'px';
    coin.style.top = mark.top + mark.height / 2 + 'px';
    coin.style.setProperty('--coin-x', Math.cos(angle) * 95 + 'px');
    coin.style.setProperty('--coin-y', Math.sin(angle) * 62 + 24 + 'px');
    coin.style.setProperty('--target-x', top.left + top.width / 2 - mark.left - mark.width / 2 + 'px');
    coin.style.setProperty('--target-y', top.top + top.height / 2 - mark.top - mark.height / 2 + 'px');
    coin.style.animationDelay = Math.round(i * 29) + 'ms';
    if(window.prizeShow?.mint.card){
      coin.classList.add('mint-flying');coin.append(window.prizeShow.mint.icon(6));
    }else coin.textContent = '✦';
    panel.append(coin);
    coin.addEventListener('animationend', () => {
      coin.remove();
      if (panel.open && journal.coins === total)
        value.textContent = number(previous + Math.round(gold * (i + 1) / count));
      if (panel.open && supplies.sound) {
        if (i === count - 1) note([659, 880, 1175]);
        else if (i % 4 === 0) note([523 * Math.pow(2, i / 12)]);
      }
    }, { once: true });
  }
  panel.addEventListener('close', () => panel.querySelectorAll('.flying-gold').forEach(coin => coin.remove()), { once: true });
};

let quickTimer;
let reviewRun;
function nextLabel() {
  return (supplies.options.language === 'lg' ? 'Zannya omutendera ' : 'Play level ') + number(level.number + 1);
}
function cancelQuickNext() {
  clearInterval(quickTimer);
  quickTimer = null;
  $('keep-review').hidden = true;
  if (reviewRun && reviewRun === activeRun) $('next-now').textContent = nextLabel();
}
function enterNextLevel() {
  if (!finished || !$('result').open || !campaignRound() || level.number >= engine.TOTAL ||
      reviewRun !== activeRun || document.querySelector('dialog[open]:not(#result)')) return;
  const next = level.number + 1;
  cancelQuickNext();
  $('result').close();
  start(next);
  const header = $('round-panel');
  if (header.getBoundingClientRect().top < 0 || board.getBoundingClientRect().bottom > innerHeight)
    header.scrollIntoView({block:'start',behavior:'instant'});
  if (!motionOff()) {
    board.animate?.([{opacity:.25,transform:'translateY(16px) scale(.96)'},{opacity:1,transform:'none'}],
      {duration:330,easing:'cubic-bezier(.18,.73,.24,1)'});
  }
  $('clock-alert').textContent = [$('level-title').textContent, $('moves').textContent + ' ' +
    $('moves-caption').textContent, $('time-left').textContent].join(' · ');
}
$('next-now').addEventListener('click', enterNextLevel);
$('keep-review').addEventListener('click', cancelQuickNext);
$('result').addEventListener('close', () => { if (!$('result').open) cancelQuickNext(); });
// Editing a highlight or opening another review tool is an explicit request to stay.
$('result').addEventListener('click', event => {
  if (event.target.closest('button,input,select,textarea,summary,a') &&
      !event.target.closest('#next-now,#review-skip-finale,.sb-skip')) cancelQuickNext();
}, true);
window.orchardQuickNext = eligible => {
  cancelQuickNext();
  $('round-next').hidden = !eligible;
  reviewRun = eligible ? activeRun : null;
  if (!eligible) return;
  const won = engine.complete(state);
  const milestone = won && level.number % 1000 === 0 && !motionOff();
  let remaining = (supplies.settings.autoNext ? 3 : 5) + (milestone ? 2 : 0) + ($('result').querySelector('.sb-film[data-replay="yes"]')?3:0);
  $('keep-review').hidden = false;
  const paint = () => { $('next-now').textContent = nextLabel() + ' · ' + remaining + 's'; };
  paint();
  quickTimer = setInterval(() => {
    if (!$('result').open || !finished || activeRun !== reviewRun || document.querySelector('dialog[open]:not(#result)')) {
      cancelQuickNext();
      return;
    }
    if (document.hidden) return;
    if (--remaining === 0) enterNextLevel();
    else paint();
  }, 1000);
};

window.orchardShortcut = action => {
  if (action === 'daily') {
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    showDaily();
  } else if (action === 'resume') {
    $('home').close();
    if (!finished) syncClock(true);
  }
};
