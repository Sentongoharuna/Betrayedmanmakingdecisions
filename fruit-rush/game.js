'use strict';

const engine = FruitEngine;
const $ = id => document.getElementById(id);
const nutrition = FruitGuide;
const regions = ['Sunrise Grove', 'Mango Hills', 'Rainwater Valley', 'Plum Ridge', 'Azure Terraces',
  'Peach Highlands', 'Firefly Fields', 'Moonlit Canopy', 'Amber Coast', 'Starlight Orchard'];
const stories = [
  'Bring the first harvest in before the morning mist lifts.',
  'Gather golden mangos along the terraced hillside.',
  'Free the valley crop after a night of heavy rain.',
  'Pack the ridge harvest before the evening frost.',
  'Climb the sea-facing terraces and open the market crates.',
  'Pick ripe peaches as the sun warms the high fields.',
  'Follow the lights to the orchard’s late harvest.',
  'Clear frosted plots under the mountain moon.',
  'Fill the baskets before the boats leave the coast.',
  'Finish the final harvest beneath the starlit canopy.'
];
const profileKey = 'fruit-rush-profiles-v1';
let profileBook = { active: 'main', slots: [{ id: 'main', name: 'Player 1' }] };
try {
  const stored = JSON.parse(localStorage.getItem(profileKey));
  const slots = stored?.slots?.filter(slot => /^(main|p[0-9a-z-]{1,32})$/.test(slot.id) && typeof slot.name === 'string');
  if (slots?.some(slot => slot.id === stored.active)) profileBook = { active: stored.active, slots: slots.slice(0, 8) };
} catch {}
const profileStorage = key => profileBook.active === 'main' ? key : key + ':' + profileBook.active;
const saveKey = profileStorage('fruit-rush-campaign-v1');
const supplyKey = profileStorage('fruit-rush-supplies-v2');
const slotKey = profileStorage('fruit-rush-save-v3');
const expedition = OrchardExpedition;
let savedSlot;
try {
  savedSlot = expedition.parseBackup(localStorage.getItem(slotKey));
  for (const [name, values] of Object.entries(savedSlot?.extras ?? {})) {
    const key = profileStorage(expedition.extraKeys[name]);
    const old = JSON.parse(localStorage.getItem(key)) ?? {};
    localStorage.setItem(key, JSON.stringify({ ...old, ...values, settings: { ...old.settings, ...values.settings } }));
  }
} catch {}
let activeRun = null;
let weeklyWeek = null;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const formatter = new Intl.NumberFormat('en');
const number = value => formatter.format(value);
const motionOff = () => reducedMotion.matches || !supplies.settings.effects;
const pace = () => ({ slow: 1.6, normal: 1, fast: .65 })[supplies.options.pace];
const delay = time => new Promise(resolve => setTimeout(resolve, motionOff() ? 0 : time * pace()));

let progress = {};
try {
  const saved = savedSlot?.progress ?? JSON.parse(localStorage.getItem(saveKey));
  for (const [index, stars] of Object.entries(saved || {})) {
    const id = Number(index);
    if (Number.isInteger(id) && String(id) === index && id >= 1 && id <= engine.TOTAL &&
        Number.isInteger(stars) && stars >= 1 && stars <= 3) progress[id] = stars;
  }
} catch {
  // Storage may be unavailable in a restricted browser session.
}
const supplies = {
  reached: 1, grove: Grove25.read(), harvest: 3, replant: 2, water: 1, giants: 0, last: '', sound: false, journal: FruitJournal.read(),
  settings: { briefings: true, hints: true, effects: true, particles: true, music: false, haptics: false, symbols: false, trials: true, aim: true, timed: true, praise: false, autoNext: false }, lessons: [],
  options: { input: 'both', pace: 'normal', trialView: 'both', effectsVolume: 100, musicVolume: 100,
    readability: 'standard', graphics: 'balanced', talentSound: 'signature', haptic: 'normal', language: 'en', handedness: 'both', layout: 'auto', clock: 'standard', gameMode: 'system', coinsFx: 'full', winFx: 'full', scoreFx: 'full', voiceFx: 'soft', alerts: 'both', ceremony: 'full', mascot: 'adaptive', audioFocus: 'duck' },
  talents: Array(nutrition.fruits.length).fill(0),
  placements: Array.from({ length: nutrition.fruits.length }, () => ['center', 'center']),
  drillPreview: true, cosmetics: ['orchard'], cosmetic: 'orchard', timeRecords: {}, race: null, loadouts: [null, null, null], expedition: {}
};
const rewardNames = { harvest: 'Harvest', replant: 'Replant', water: '+3 moves' };
try {
  const saved = savedSlot?.supplies ?? (JSON.parse(localStorage.getItem(supplyKey)) || {});
  for (const key of ['harvest', 'replant', 'water', 'giants']) {
    if (Number.isSafeInteger(saved[key]) && saved[key] >= 0) supplies[key] = saved[key];
  }
  if (typeof saved.last === 'string') supplies.last = saved.last;
  if (Number.isInteger(saved.reached) && saved.reached >= 1 && saved.reached <= engine.TOTAL) supplies.reached = saved.reached;
  supplies.grove=Grove25.read(saved.grove);
  supplies.sound = saved.sound === true;
  supplies.journal = FruitJournal.read(saved.journal);
  for (const key of Object.keys(supplies.settings)) {
    if (typeof saved.settings?.[key] === 'boolean') supplies.settings[key] = saved.settings[key];
  }
  for (const [key, options] of Object.entries({ input: ['both', 'tap', 'swipe'], pace: ['normal', 'slow', 'fast'], trialView: ['both', 'field', 'mastery'],
    readability: ['standard', 'contrast', 'large'], graphics: ['economy', 'balanced', 'detail'],
    talentSound: ['signature', 'classic', 'silent'], haptic: ['soft', 'normal', 'strong'], language: ['en', 'lg'], handedness: ['both', 'left', 'right'], layout: ['auto', 'stack'], clock: ['standard', 'relaxed', 'sprint'], gameMode: ['system', 'manual'], coinsFx: ['off', 'soft', 'full'],
    winFx: ['off', 'soft', 'full'], scoreFx: ['off', 'soft', 'full'], voiceFx: ['soft', 'full'], alerts: ['off', 'text', 'both'], ceremony: ['full', 'coins', 'mascot', 'instant'], mascot: ['adaptive', 'orchard', 'quiet'], audioFocus: ['duck', 'pause'] })) {
    if (options.includes(saved.options?.[key])) supplies.options[key] = saved.options[key];
  }
  for (const key of ['effectsVolume', 'musicVolume']) {
    const volume = saved.options?.[key];
    if (Number.isFinite(volume) && volume >= 0 && volume <= 100) supplies.options[key] = volume;
  }
  supplies.talents = supplies.talents.map((_, index) => saved.talents?.[index] === 1 ? 1 : 0);
  supplies.placements = supplies.placements.map((modes, index) => modes.map((_, mode) =>
    ['edge', 'goal'].includes(saved.placements?.[index]?.[mode]) ? saved.placements[index][mode] : 'center'));
  supplies.drillPreview = saved.drillPreview !== false;
  supplies.loadouts = supplies.loadouts.map((_, index) => {
    const load = saved.loadouts?.[index];
    return Number.isInteger(load?.fruit) && nutrition.fruits[load.fruit] &&
      [null, 0, 1].includes(load.mode) && ['center', 'edge', 'goal'].includes(load.placement) ? load : null;
  });
  const skins = ['orchard', 'sunset', 'lagoon', 'violet'];
  if (Array.isArray(saved.cosmetics)) supplies.cosmetics = skins.filter(item => item === 'orchard' || saved.cosmetics.includes(item));
  if (supplies.cosmetics.includes(saved.cosmetic)) supplies.cosmetic = saved.cosmetic;
  supplies.timeRecords = Object.fromEntries(Object.entries(saved.timeRecords ?? {}).filter(([id, entry]) =>
    /^(campaign|waterway|vines|drops|gates|fork|delivery|finale|islands|chutes|lanes|weeds|shields|shortcut|detour|bridge|sluice|switchlane|nursery|lock|dispenser|crossgate|medley|pollinate|valves|packing|tide|lantern|storm|relay|carry|ripe|lift|draftsun|draftcanopy|draftrain|trek|teamharvest|pressure|graft|weighted|shelter|compost|reservoir|scion|pulley|monsoon|mulch|flutter|glow|minerals|goldgate|honey|roots|cache|monkey|crystal|blanket|baskets|crown|guardian|cavern|press|orchid|prismfall|fork|delivery|finale):[1-9]\d{0,4}:(standard|sprint|relaxed)$/.test(id) &&
    Number.isInteger(entry) && entry > 0 && entry <= 1800));
  if (saved.race && saved.race.day === null && saved.race.week === null && Array.isArray(saved.race.actions) &&
    saved.race.actions.length <= 64) supplies.race = saved.race;
  supplies.expedition = readExpedition(saved.expedition);
  if (Array.isArray(saved.lessons)) {
    supplies.lessons = engine.lessons.map(lesson => lesson.id).filter(id => saved.lessons.includes(id));
  }
} catch {
  // Continue with the starting basket when storage is restricted.
}

function readExpedition(raw = {}) {
  raw ||= {};
  const ids = value => [...new Set((Array.isArray(value) ? value : []).filter(day => Number.isInteger(day) && day >= 0 && day <= 1000000))];
  const best = Object.fromEntries(Object.entries(raw.best || {}).filter(([id, record]) =>
    /^\d+$/.test(id) && Number(id) >= 1 && Number(id) <= engine.TOTAL &&
    [record?.score, record?.moves, record?.cascade].every(value => Number.isSafeInteger(value) && value >= 0)));
  const week = expedition.weekOf(FruitJournal.dayNumber());
  const records = Array.isArray(raw.cards) ? raw.cards.slice(0, 100).filter(card => card?.week === week)
    .map(card => expedition.verifyCard(card, week)).filter(Boolean) : [];
  return {
    stamps: ids(raw.stamps), orders: ids(raw.orders), teamRewards: ids(raw.teamRewards), chainClaims: ids(raw.chainClaims), weeklyWins: ids(raw.weeklyWins),
    division: expedition.divisionOf(raw.division), role: expedition.roleOf(raw.role), advanced: expedition.verifyCard(raw.advanced, week),
    chainDay: Number.isInteger(raw.chainDay) ? raw.chainDay : -1, chainStep: [0, 1, 2, 3].includes(raw.chainStep) ? raw.chainStep : 0,
    duel: raw.duel?.week === week && Array.isArray(raw.duel.scores) ? {
      week, division: expedition.divisionOf(raw.duel.division),
      bestOf: raw.duel.bestOf === 3 ? 3 : 1,
      scores: raw.duel.scores.slice(0, 6).filter(score => Number.isSafeInteger(score?.score) && Number.isSafeInteger(score?.moves))
        .map((score, index) => ({ ...score, player: score.player === 1 || score.player === 2 ? score.player : index % 2 + 1 }))
    } : null,
    routes: [...new Set((Array.isArray(raw.routes) ? raw.routes : []).filter(id =>
      typeof id === 'string' && /^(waterway|vines|drops|gates|fork|delivery|finale|islands|chutes|lanes|weeds|shields|shortcut|detour|bridge|sluice|switchlane|nursery|lock|dispenser|crossgate|medley|pollinate|valves|packing|tide|lantern|storm|relay|carry|ripe|lift|draftsun|draftcanopy|draftrain|trek|teamharvest|pressure|graft|weighted|shelter|compost|reservoir|scion|pulley|monsoon|mulch|flutter|glow|minerals|goldgate|honey|roots|cache|monkey|crystal|blanket|baskets|crown|guardian|cavern|press|orchid|prismfall):[1-9]\d{0,4}$/.test(id)))],
    medalOrchards: Object.fromEntries(Object.entries(raw.medalOrchards ?? {}).filter(([key, medals]) =>
      /^\d+$/.test(key) && Number(key) >= 1 && Number(key) <= 100 && Array.isArray(medals))
      .map(([key, medals]) => [key, ids(medals).filter(id => id < nutrition.fruits.length * 2)])),
    pins: (Array.isArray(raw.pins) ? raw.pins : []).slice(0, 5).filter(pin => Number.isInteger(pin?.id) &&
      pin.id >= 1 && pin.id <= engine.TOTAL && ['field', 'mastery'].includes(pin.kind)),
    orderDay: Number.isInteger(raw.orderDay) ? raw.orderDay : -1,
    orderKind: ['fruit', 'cascade', 'clean'].includes(raw.orderKind) ? raw.orderKind : 'fruit',
    player: expedition.playerName(raw.player), team: expedition.teamName(raw.team), cards: records,
    latest: expedition.verifyCard(raw.latest, week), best
  };
}

const journal = supplies.journal;
supplies.expedition = readExpedition(supplies.expedition);
let tool = '';
let unlocked = campaignPosition();
let level;
let state;
let practice = false;
let dailyDay = null;
let selected = -1;
let hinted = [];
let busy = false;
let finished = false;
let pointer = null;
let suppressClick = false;
let orchardShown = 1;
let resultAction;
let pendingMission;
let review;
let lastJubilee;

function campaignPosition() {
  // Reaching a board and clearing its goals are separate achievements.
  let next = supplies.reached;
  while (progress[next] && next < engine.TOTAL) next++;
  return next;
}

function campaignRound() {
  return !practice && dailyDay === null && weeklyWeek === null && !level.route &&
    !activeRun.duel && !activeRun.rules && !activeRun.challengeClock;
}

function renderMoves() {
  const counter = $('moves');
  counter.textContent = state.moves;
  counter.parentElement.classList.toggle('low', state.moves <= 4);
  counter.parentElement.style.setProperty('--left', Math.min(100, 100 * state.moves / Math.max(1, activeRun.moveBudget)) + '%');
}

function fruit(c) {
  const span = document.createElement('span');
  span.className = 'fruit';
  span.dataset.color = c;
  span.setAttribute('aria-hidden', 'true');
  return span;
}

const board = $('board');
const cells = Array.from({ length: engine.CELLS }, (_, i) => {
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.dataset.index = i;
  const effect = document.createElement('span');
  effect.className = 'juice-splash';
  effect.setAttribute('aria-hidden', 'true');
  const grade = document.createElement('span');
  grade.className = 'fruit-grade';
  grade.setAttribute('aria-hidden', 'true');
  const symbol = document.createElement('span');
  symbol.className = 'fruit-symbol';
  symbol.setAttribute('aria-hidden', 'true');
  const marker = document.createElement('span');
  marker.className = 'route-marker';
  marker.setAttribute('aria-hidden', 'true');
  cell.append(fruit(0), effect, symbol, marker, grade);
  cell.tabIndex = i === 0 ? 0 : -1;
  board.append(cell);
  return cell;
});

function renderBoard(values = state.board, crates = state.crates, hits = [], moved = [],
                     frost = state.frost, blasts = [], nectar = state.nectar, route = engine.routeView(state.route)) {
  const boxed = new Set(crates);
  const popping = new Set(hits);
  const falling = new Map(moved);
  const icy = new Map(frost);
  const fired = new Set(blasts);
  const golden = new Set(nectar);
  const routeBlocks = new Map(route?.blockers ?? []);
  const nutritionGoal = state.goals.find(goal => goal.type === 'nutrition');
  const aim = aimedTalent(values);
  window.harvestTimeline?.(route);
  window.summitMeter?.(route);
  cells.forEach((cell, index) => {
    const c = engine.color(values[index]);
    if (c < 0) {
      cell.className = 'cell board-gap';
      cell.disabled = true;
      cell.dataset.color = '';
      cell.dataset.routeTile = '';
      cell.removeAttribute('aria-pressed');
      cell.setAttribute('aria-label', 'Orchard gap');
      return;
    }
    cell.disabled = false;
    const power = engine.power(values[index]);
    const talent = engine.TALENTS.indexOf(power);
    const powerName = talent !== -1 ? nutrition.talents[c].modes[talent].name + ' ' : power === engine.GIANT ? 'Giant ' : power === engine.PRISM ? 'Prism ' : power === engine.BURST ? 'Sunburst ' : power ? 'Crossbeam ' : '';
    const row = Math.floor(index / engine.WIDTH);
    const col = index % engine.WIDTH;
    cell.className = 'cell';
    cell.classList.toggle('alt', (row + col) % 2 === 1);
    const layers = routeBlocks.get(index);
    const milestone = route?.objective;
    const pos=route?.track?.indexOf(index)??-1;
    const skyMark=pos<0?'':route.kind==='orchid'?'orchid':route.kind==='cavern'?(pos?'darkgem':'gem'):route.kind==='prismfall'?'prismfall':
      route.kind==='press'?(pos<route.stage?'flow':layers?'primed':'pipe'):'';
    const trailMark = skyMark || (layers && engine.festival.includes(route.kind) ? (route.track.includes(index)?'crystal':'blanket') :
      route?.kind === 'monkey' && route.track.includes(index) ? 'monkey' :
      route?.kind === 'roots' && route.track.includes(index) ? (route.track[0] === index ? 'root-tip' : 'root') :
      layers && ['honey','cache'].includes(route.kind) ? route.kind :
      route?.kind === 'flutter' && route.track.includes(index) ? 'butterfly' :
      route?.kind === 'glow' && layers ? 'firefly' :
      route?.kind === 'goldgate' && route.pending.includes(index) ? (route.stage < 2 ? 'gold-key' : 'gold-lock') :
      milestone?.cell === index ? route.kind : milestone?.valveCell === index ? 'valve' :
      milestone?.alternative === index ? 'carry-power' : route?.pockets?.includes(index) ? (route.kind === 'ripe' ? 'ripe' : 'tide') :
        ['pulley', 'weighted'].includes(route?.kind) && Object.values(route.weights).includes(index) ? 'counterweight' :
        ['pulley', 'weighted', 'lift'].includes(route?.kind) && route.exits.includes(index) ? 'lift-exit' : '');
    const routeTile = trailMark || (route?.trigger === index ? (route.kind === 'switchlane' ? 'switch' : route.kind) :
      route?.pending.includes(index) ? (route.kind === 'pressure' ? 'pressure' : 'gate') :
      route?.kind === 'shelter' && route.track.includes(index) ? 'shelter' :
      route?.transport?.includes(index) ? (['monsoon', 'shelter', 'lanes', 'switchlane', 'medley', 'storm'].includes(route.kind) ? 'lane' : route.kind === 'sluice' ? 'sluice' : 'chute') : route?.pods.includes(index) ? (['pulley', 'weighted', 'lift'].includes(route.kind) ? 'lift-basket' : 'pod') :
      layers ? (['vines', 'weeds'].includes(route.kind) ? 'vine' : route.kind === 'shields' ? 'shield' : ['graft', 'compost', 'scion', 'mulch'].includes(route.kind) ? route.kind : 'dam') : route?.track.includes(index) && !engine.festival.includes(route.kind) ? 'water' :
      ['drops', 'delivery'].includes(route?.kind) && (route.kind !== 'delivery' || route.podTags?.[col]) &&
      (row === engine.WIDTH - 1 || route.exits.includes(index)) ? 'exit' : '');
    cell.dataset.routeTile = routeTile;
    const podTag = route?.podTags?.[col];
    cell.dataset.podTag = podTag ?? '';
    cell.children[3].textContent = routeTile === 'vine' ? layers : podTag && ['pod', 'exit'].includes(routeTile) ? podTag : ({ honey:'⬢', cache:'?', monkey:'🐒', root:'⌇', 'root-tip':'✳', gate: '▦', pod: '❧', dam: '▤', water: '≈', exit: '⇣', lane: route?.kind === 'lanes' ? '↻' : route?.direction < 0 ? '←' : '→', chute: '⇄', shield: '◈', bridge: route?.opened ? '✓' : '⊕', sluice: index === route?.transport?.[0] ? '⇢' : '⇥', switch: '↶', nursery: route?.delivered ? '✓' : route?.produced ? '❧' : '♧', lock: route?.opened ? '✓' : '◇', dispenser: '◉', crossgate: '✚', pollinate: '✿', valves: '≋', valve: '↶', lantern: '◈', tide: '≈', ripe: route?.turns >= 2 ? '✺' : '·', trek: '◉', 'lift-exit': '⇡', 'lift-basket': '▥', pressure: '◉', graft: '✧', compost: '✦', shelter: route?.shelters?.includes(index) ? '▰' : '⌂', counterweight: '⇵', carry: '+1', 'carry-power': '✦' }[routeTile] ?? '');
    if (route?.kind === 'pulley' && ['counterweight', 'lift-basket'].includes(routeTile)) {
      const pair = Object.entries(route.weights).findIndex(([column, cell]) =>
        routeTile === 'counterweight' ? cell === index : Number(column) === col);
      cell.children[3].textContent = (routeTile === 'counterweight' ? '↓' : '↑') + (pair + 1);
    }
    if (routeTile === 'scion' || routeTile === 'mulch') cell.children[3].textContent = routeTile === 'scion' ? '✧' : '♻';
    if (route?.kind === 'reservoir' && route.track.includes(index)) cell.children[3].textContent = route.track[0] === index ? 'W' : 'E';
    if(skyMark)cell.children[3].textContent=({orchid:'✿'+(1+Math.floor(pos/2)),gem:'◆',darkgem:'◇',prismfall:'↻'})[skyMark]??String(pos+1);
    if(routeTile==='crystal')cell.children[3].textContent='◆';
    if(routeTile==='blanket')cell.children[3].textContent=layers===2?'Ⅱ':'◉';
    if (routeTile === 'butterfly') cell.children[3].textContent = '🦋';
    if (routeTile === 'firefly') cell.children[3].textContent = '✦' + layers;
    if (routeTile === 'gold-key') cell.children[3].textContent = '⚿';
    if (routeTile === 'gold-lock') cell.children[3].textContent = '▣';
    cell.classList.toggle('crate', boxed.has(index));
    cell.classList.toggle('charged', power !== 0);
    cell.classList.toggle('burst', power === engine.BURST);
    cell.classList.toggle('giant', power >= engine.GIANT);
    cell.classList.toggle('gilded', !!activeRun?.gilded&&power>=engine.GIANT);
    cell.classList.toggle('talented', talent !== -1);
    cell.children[2].textContent = nutrition.talents[c].symbol;
    cell.classList.toggle('prism', power === engine.PRISM);
    cell.classList.toggle('frost', icy.has(index));
    cell.classList.toggle('nectar', golden.has(index));
    cell.classList.toggle('deep-frost', icy.get(index) === 2);
    cell.classList.toggle('blast', fired.has(index));
    cell.classList.toggle('selected', selected === index);
    cell.classList.toggle('aim-hit', aim?.hits.includes(index) ?? false);
    cell.classList.toggle('aim-destination', aim?.to === index);
    cell.classList.toggle('hinted', hinted.includes(index));
    cell.classList.toggle('hit', popping.has(index));
    const rows = falling.get(index);
    cell.classList.toggle('fall', rows !== undefined);
    const piece = cell.firstChild;
    if (rows !== undefined) {
      piece.style.setProperty('--drop-rows', rows);
    } else {
      piece.style.removeProperty('--drop-rows');
    }
    const info = nutrition.fruits[c];
    const matchesGoal = nutritionGoal?.group === info.group;
    cell.dataset.color = c;
    cell.firstChild.dataset.color = c;
    window.harvest27?.skin(cell,c);
    cell.lastChild.textContent = info.grade;
    cell.lastChild.hidden = !matchesGoal;
    cell.setAttribute('aria-pressed', String(selected === index));
    cell.setAttribute('aria-label',
      powerName + info.name + (matchesGoal ? ', grade ' + info.grade + ' ' + nutrition.groups[info.group].name : '') + (boxed.has(index) ? ' on crate' : '') +
      (golden.has(index) ? ', Nectar tile' : '') +
      (icy.has(index) ? ', ' + icy.get(index) + ' frost layers' : '') +
      (aim?.to === index ? ', suggested talent landing' : '') +
      (routeTile ? ', ' + routeTile + (layers ? ' ' + layers + ' layers' : '') : '') +
      ', row ' + (row + 1) + ', column ' + (col + 1) +
      (selected === index ? ', selected, activate again to cancel' :
        selected >= 0 && engine.adjacent(selected, index) ? ', activate to swap' : ''));
  });
  window.valleyTools?.();
  window.designsBoard?.();
  window.gardenBoard?.();
  window.playDashboard?.point();
}

function aimedTalent(values) {
  if (!supplies.settings.aim || selected < 0 || !engine.TALENTS.includes(engine.power(values[selected]))) return null;
  const options = engine.legalMoves(values).flatMap(pair => {
    if (!pair.includes(selected)) return [];
    const to = pair.find(cell => cell !== selected);
    return [{ to, hits: engine.talentPreview(values, selected, to) }];
  });
  return options.sort((a, b) => b.hits.length - a.hits.length)[0];
}

function goalPresentation(goal) {
  const icon = document.createElement('span');
  icon.className = 'mini';
  icon.setAttribute('aria-hidden', 'true');
  const group = goal.type === 'nutrition' ? nutrition.groups[goal.group] : null;
  if (goal.type === 'fruit') icon.append(fruit(goal.color));
  else icon.textContent = group?.icon ?? { crate: '▧', frost: '❄', nectar: '✧', score: '✦', turns: '⇄', route: '❧' }[goal.type];
  const name = goal.type === 'route' && level.route?.kind === 'minerals' ? level.route.mineral + ' (mg)' :
    goal.type === 'fruit' ? nutrition.fruits[goal.color].name :
    group?.name ?? { crate: 'Crates', frost: 'Frost', nectar: 'Nectar', score: 'Score', turns: 'Swaps', route: engine.routeModes[level.route?.kind]?.title }[goal.type];
  return { name, icon };
}

function drawGoals(container) {
  container.replaceChildren(...state.goals.map(goal => {
    const row = document.createElement('div');
    row.className = 'goal';
    const label = document.createElement('span');
    label.className = 'goal-label';
    const { name, icon } = goalPresentation(goal);
    label.append(icon, name);
    const amount = document.createElement('b');
    const meter = document.createElement('progress');
    meter.className = 'goal-meter';
    meter.max = goal.amount;
    meter.setAttribute('aria-label', name + ' objective');
    row.append(label, amount, meter);
    return row;
  }));
}

function updateProgress(score = state.score, values = state.goals.map(goal => engine.goalValue(state, goal))) {
  $('score').textContent = number(score);
  $('live-score').textContent = number(score);
  window.playDashboard?.progress(values);
  for (const container of [$('goals'), $('mobile-goals')]) {
    [...container.children].forEach((row, index) => {
      const current = values[index];
      const target = state.goals[index].amount;
      const done = current >= target;
      row.classList.toggle('goal-complete', done);
      row.querySelector('b').textContent = done ? '✓ ' + number(target) : number(current) + ' / ' + number(target);
      row.querySelector('progress').value = Math.min(current, target);
    });
  }
}

function renderStats() {
  $('world').textContent = 'Orchard ' + level.orchard;
  $('progress').textContent = number(Object.keys(progress).length);
  $('orchard-progress').value = clearedIn(level.orchard);
  const region = Math.floor((level.orchard - 1) / 10);
  paintOrchard(region);
  $('region').textContent = regions[region].toUpperCase();
  $('chapter').textContent = 'Chapter ' + (region + 1);
  $('chapter-title').textContent = regions[region];
  $('chapter-note').textContent = level.mystery ? 'Follow the hidden nectar trail. Clear the grove to earn a Harvest booster.' : stories[region];
  const challenge = dailyDay !== null || level.number % 10 === 0;
  $('difficulty').textContent = level.mystery ? 'Mystery Grove' : challenge ? 'Challenge' : '';
  $('difficulty').hidden = !challenge && !level.mystery;
  $('difficulty').classList.toggle('challenge', challenge);
  const rating = progress[level.number] || 0;
  const points = dailyDay === null ? journal.scores[level.number] : journal.lastDay === dailyDay ? journal.dailyScore : 0;
  $('best').textContent = [points ? 'Best ' + number(points) : '', dailyDay === null && rating ? '★'.repeat(rating) : ''].filter(Boolean).join(' · ');
  $('gold-total').textContent = number(journal.coins);
  $('level-title').textContent = level.route ? engine.routeModes[level.route.kind].title + ' · ' + number(level.number)
    : weeklyWeek !== null ? (activeRun.duel ? 'Pass and Play · ' + activeRun.duel : 'Weekly Challenge')
      : dailyDay === null ? 'Level ' + number(level.number) : 'Daily Orchard';
  $('practice-badge').hidden = !practice;
  window.orchardLocalizeRound?.();
  renderMoves();
  updateProgress();
  renderLiveTrial();
}

function setMessage(message) {
  $('message').textContent = message;
}

function start(id, isPractice = false, day = null, withSeed = false, giant = null, advantage = null, week = null, restored = null, mode = {}) {
  if(!isPractice && ((mode.variant==='guardian'&&id%50!==0)||(mode.variant==='cavern'&&progress[id]!==3)))isPractice=true;
  dailyDay = day;
  weeklyWeek = week;
  if(!restored&&activeRun?.full&&!finished&&activeRun.actions.length&&supplies.grove.tour?.next===activeRun.id){
    supplies.grove.tour=null;
  }
  const full=!mode.variant && !mode.rules && !isPractice && day===null && week===null;
  const base = restored?.level ?? (full?engine.campaign(id):day === null ? engine.generate(id) : engine.generateDaily(day));
  level = !restored && mode.variant ? engine.routeBoard(base, mode.variant, mode.modifier) : base;
  const battle=mode.variant==='guardian'&&mode.battle===true;
  const assist=full&&!restored?Grove25.assist(supplies.grove,id):0;
  if(!restored&&battle)level=engine.guardianBattle(level);
  if(assist)level={...level,moves:level.moves+assist};
  state = restored?.state ?? engine.createState(level);
  activeRun = restored ? mode.run ?? savedSlot.run : { id, day, week, full, battle, assist, practice: isPractice, seed: false, giant: null, advantage,
    variant: mode.variant, division: mode.division, duel: mode.duel, round: mode.round, challengeClock: mode.clock,
    ghost: mode.ghost, routeModifier: mode.modifier, rules: mode.rules,
    boardProof: engine.boardFingerprint(level), actions: [] };
  review = restored?.review ?? { moves: 0, cascade: 0, fusions: 0, boosted: false, advantage: false, talents: new Set(), impact: 0 };
  if (!restored) {
    if (mode.companion && mode.modifier !== 'clean' && engine.bringCompanion(state, mode.companion)) {
      activeRun.companion = mode.companion;
      review.boosted = true;
    }
    if (advantage && level.field) {
      engine.applyAdvantage(state, level.field[advantage]);
      review.boosted = true;
      review.advantage = true;
    }
    if (giant !== null && !isPractice && day === null && week === null && supplies.giants > 0 &&
        (giant.mode === null || talentUnlocked(giant.fruit)) && engine.seedGiant(state, giant.fruit, giant.mode, giant.placement,
          journal.fruitBadges.includes(giant.fruit) ? giant.exact ?? null : null)) {
      supplies.giants--;
      if(supplies.grove.stock>0&&full){supplies.grove.stock--;activeRun.gilded=true;state.moves++;}
      activeRun.giant = giant;
      review.boosted = true;
    } else if (withSeed && !isPractice && day === null && week === null && supplies.harvest > 0 && engine.seedCrossbeam(state)) {
      supplies.harvest--;
      activeRun.seed = true;
      review.boosted = true;
    }
  }
  if(full&&!restored&&!supplies.grove.tour){
    const chosen=Crown26.equip(supplies.grove.crown,supplies.expedition.routes,state);
    if(chosen!==null){activeRun.legend=chosen;review.boosted=true;}
  }
  if (restored && state.moves > 0 && !engine.complete(state)) delete activeRun.endedAt;
  activeRun.moveBudget = Math.max(1, state.moves + (state.swaps || 0));
  $('step-review').disabled = true;
  $('step-review').removeAttribute('aria-current');
  practice = isPractice;
  selected = -1;
  hinted = [];
  busy = false;
  finished = false;
  pointer = null;
  $('hint').disabled = !supplies.settings.hints;
  $('retry').disabled = false;
  $('map-open').disabled = false;
  $('daily-open').disabled = false;
  $('journal-open').disabled = false;
  $('guide-open').disabled = false;
  $('supplies').disabled = false;
  drawGoals($('goals'));
  drawGoals($('mobile-goals'));
  renderStats();
  renderBoard();
  tool = '';
  renderTools();
  renderEvents();

  window.journeyPractice?.();
  OrchardAudio.setLandscape?.(Math.floor((level.orchard - 1) / 10));
  window.valleyRound?.();
  window.designsRound?.();
  window.gardenRound?.();
  window.lostRound?.();
  window.marketRound?.();
  window.pearlRound?.();
  window.summitRound?.();
  window.groveStart?.();window.sunStart?.();
  window.playDashboard?.start();
  window.prizeShow?.start();window.harvest27?.start();
  window.jubileeRound?.();
  window.forgeWeeklyStart?.();
  window.orchardClock?.sync(!restored && !mode.run);
  if (finished) return;
  if (!restored || mode.run) persistSupplies();
  if (restored && !finished && (engine.complete(state) || state.moves === 0)) {
    finish(engine.complete(state));
    return;
  }
  if (restored) {
    setMessage('Restored your board with ' + number(state.moves) + ' moves left.');
    return;
  }
  if (level.route) {
    setMessage(engine.routeModes[level.route.kind].help);
    return;
  }
  if (week !== null) {
    setMessage('Same starting board for every entrant. Win to create a shareable result card.');
    return;
  }
  if (level.mystery) {
    setMessage('Mystery Grove revealed. Follow the goals to uncover its reward.');
    return;
  }
  const nutrient = state.goals.find(goal => goal.type === 'nutrition');
  if (nutrient) {
    setMessage('Clear graded fruit to earn ' + nutrition.groups[nutrient.group].name.toLowerCase() + ' points.');
    return;
  }
  setMessage(dailyDay !== null ? 'Collect Nectar and reach the score goal.' : {
    1: 'Swap neighbors to match three.',
    2: 'Collect both fruits to clear the level.',
    3: 'Clear fruit over a crate to break it.',
    7: 'Clear fruit over frost to thaw it.',
    14: 'Clear fruit on or beside golden Nectar tiles.',
    [engine.MELON_LEVEL]: 'Match watermelon slices to fill the goal.',
    [engine.GRAPE_LEVEL]: 'Match grape clusters to fill the goal.',
    [engine.PINEAPPLE_LEVEL]: 'Match pineapples with golden skins and spiky green crowns.'
  }[id] || 'Complete the goals within your moves.');
}

function clearSelection() {
  selected = -1;
  hinted = [];
}

function focusCell(index) {
  for (const cell of cells) cell.tabIndex = -1;
  cells[index].tabIndex = 0;
  if (cells[index].disabled) {
    const open = cells.find(cell => !cell.disabled);
    if (!open) return;
    open.tabIndex = 0;
    open.focus({ preventScroll: true });
  } else cells[index].focus({ preventScroll: true });
}

function activate(index) {
  if (busy || finished || window.orchardClock?.beforeMove() === false) return;
  window.jubileeAttempt?.();
  if (tool === 'harvest' && weeklyWeek === null) {
    const choice = window.gardenChoice?.();
    const playedAt = Date.now();
    if (activeRun.deadline && playedAt >= activeRun.deadline && !practice) { window.orchardClock?.check(); return; }
    const result = engine.tap(state, index, true);
    if (result) {
      if (engine.complete(state)) activeRun.endedAt = playedAt;
      logMove(choice == null ? ['harvest', index] : ['harvest', index, null, choice]);
      spend('harvest');
      void showMove(result);
    }
    return;
  }
  if (selected !== -1 && engine.adjacent(selected, index)) {
    void trySwap(selected, index);
    return;
  }
  hinted = [];
  selected = selected === index ? -1 : index;
  OrchardAudio.play('pick', { pan: window.gardenPan?.([index]) });
  renderBoard();
}

function lock(locked) {
  busy = locked;
  window.playDashboard?.lock(locked);
  window.journeyPractice?.();
  window.valleyTools?.();
  window.designsBoard?.();
  window.gardenBoard?.();
  $('hint').disabled = locked || finished || !supplies.settings.hints;
  for (const id of ['home', 'map', 'workshop', 'brief', 'play']) $('step-' + id).disabled = locked;
  $('step-review').disabled = locked || !finished;
  $('retry').disabled = locked;
  $('map-open').disabled = locked;
  $('supplies').disabled = locked;
  $('daily-open').disabled = locked;
  $('journal-open').disabled = locked;
  $('guide-open').disabled = locked;
  renderTools();
}

async function slide(a, b, failed = false) {
  if (motionOff() || typeof cells[a].firstChild.animate !== 'function') return;
  const from = cells[a].getBoundingClientRect();
  const to = cells[b].getBoundingClientRect();
  const x = to.x - from.x;
  const y = to.y - from.y;
  const duration = (failed ? 205 : 150) * pace();
  if(await window.pearlSwap?.(a,b,x,y,failed,duration))return;
  await Promise.all([a, b].map((index, order) => {
    const direction = order === 0 ? 1 : -1;
    const travel = 'translate(' + x * direction + 'px,' + y * direction + 'px)';
    cells[index].style.zIndex = 2;
    const piece = cells[index].firstChild;
    const pose = getComputedStyle(piece).transform;
    const rotation = pose === 'none' ? '' : ' ' + pose;
    return piece.animate(
      failed ? [{ transform: pose }, { transform: travel + rotation, offset: .44 }, { transform: pose }] :
        [{ transform: pose }, { transform: travel + rotation }],
      { duration, easing: failed ? 'ease-in-out' : 'cubic-bezier(.25,.78,.35,1)' }
    ).finished.catch(() => {}).finally(() => { cells[index].style.zIndex = ''; });
  }));
}

async function trySwap(a, b) {
  if (busy || finished || window.orchardClock?.beforeMove() === false) return;
  window.jubileeAttempt?.();
  clearSelection();
  const choice = window.gardenChoice?.();
  window.groveCompare?.(a,b);
  const playedAt = Date.now();
  if (activeRun.deadline && playedAt >= activeRun.deadline && !practice) { window.orchardClock?.check(); return; }
  const result = engine.play(state, a, b, true);
  lock(true);
  if (result) {
    // Settle the swap at input time. Its cascade can finish after the deadline.
    if (!state.moves || engine.complete(state)) activeRun.endedAt = playedAt;
    renderMoves();
    review.moves++;
    FruitRewards.earn(journal,activeRun,state.swaps,result);
    window.playDashboard?.move(playedAt);
    window.sunMove?.(result,a,b);window.harvest27?.swap(result,a,b);
    logMove(choice == null ? ['swap', a, b] : ['swap', a, b, choice]);
    persistSupplies();
    window.pearlProgress?.();
  }
  await slide(a, b, !result);
  if (!result) {
    renderBoard();
    setMessage(state.route?.kind==='honey'&&(state.route.blockers.has(a)||state.route.blockers.has(b)) ?
      'Sticky honey · clear beside this tile first.' : 'That swap needs a match.');
    OrchardAudio.play('miss');
    lock(false);
    window.orchardClock?.check();
    return;
  }
  await showMove(result);
}

async function showMove(result) {
  clearSelection();
  lock(true);
  if(!engine.complete(state)&&!practice)window.orchardPraise?.(result.fusion?'What a combo!':review.moves===1?'Sweet match!':review.moves%6===0?'Excellent work!':'');
  review.cascade = Math.max(review.cascade, result.combo);
  if (result.fusion) review.fusions++;
  review.impact = Math.max(review.impact, ...result.frames.map(frame => frame.hits.length));
  renderMoves();
  const message = result.fusion || (result.shuffled ? 'Fresh board' : result.combo > 1 ? result.combo + '× cascade!' : 'Good match!');
  setMessage(message);
  board.style.setProperty('--cell-step', Math.abs(cells[engine.WIDTH].offsetTop - cells[0].offsetTop) + 'px');
  if(engine.complete(state)&&window.summitCinema?.()) {
    const wait=OrchardAudio.downbeat(); if(wait)await new Promise(done=>setTimeout(done,wait));
  }
  let beat = 0;
  let priorScore = result.frames[0]?.score ?? state.score;
  let hadFinale = Boolean(result.frames[0]?.route?.finaleShown);
  let carryStage = result.frames[0]?.route?.stage ?? 0;
  for (const [index, frame] of result.frames.entries()) {
    renderBoard(frame.board, frame.crates, frame.hits, frame.moved, frame.frost, frame.blasts, frame.nectar, frame.route);
    if (frame.route?.kind === 'carry' && frame.route.stage > carryStage) {
      carryStage = frame.route.stage;
      if (carryStage < frame.route.total) showBoardEffect('combo-toast', 'Carried ' + frame.route.carry);
    }
    if (!hadFinale && frame.route?.finaleShown) {
      hadFinale = true;
      showBoardEffect('combo-toast', 'Finale board open!');
    }
    if(frame.moved.length) {window.groveDrop?.(frame);window.marketDrop?.(frame);window.pearlImpact?.(frame);}
    const gained = frame.score - priorScore;
    if (gained > 0 && supplies.options.scoreFx !== 'off') {
      showBoardEffect('score-pop', '+' + number(gained));
    }
    window.jubileeScore?.(frame.score);
    const factor = Math.max(window.lostSpeed?.(result,frame,index) ?? 1,window.summitBeat?.(result,frame,index)??1);
    priorScore = frame.score;
    updateProgress(frame.score, frame.goals);
    if (frame.hits.length) {
      beat++;
      if (!practice && !activeRun.coached && !activeRun.duel && !tool && activeRun.actions.at(-1)?.[0]==='swap')
        window.prizeShow?.burst(frame,beat,result.fusion);
      window.journeyCue?.(frame.blasts.length ? 'Fruit power activated' : beat > 1 ? 'Cascade ' + beat : 'Fruit matched');
      if (window.journeyStep) await window.journeyStep(frame, beat);
      window.forgeBurst?.(frame, beat - 1);
      window.lostLiquid?.(frame,factor);
      window.marketSplash?.(frame,beat,factor);
      window.summitSplash?.(frame,factor);
      window.groveSplash?.(frame,beat,factor);
      OrchardAudio.play(beat === 1 && result.fusion ? 'fusion' : frame.blasts.length && !frame.blasts.some(cell =>
        engine.TALENTS.includes(engine.power(frame.board[cell])) && supplies.options.talentSound !== 'classic') ? 'power' :
        frame.blasts.length ? 'quiet' : 'match', { beat, pan: window.gardenPan?.(frame.hits) });
      const signature=window.sunPulse?.(frame,beat,result.fusion)||window.summitPulse?.(frame,beat);
      if (!signature && beat === 1 && !window.marketTouch?.(frame)) buzz(result.fusion ? [25, 35, 28] : frame.blasts.length ? 25 : 12, frame.blasts.length ? 'powerPulse' : 'matchPulse');
      if (!signature && beat > 1 && window.lostPulse?.()) buzz(Math.min(26, 6 + beat * 3), frame.blasts.length ? 'powerPulse' : 'matchPulse');
      animateJuice(frame);
      if (particlesOn() && !document.body.classList.contains('valley-lowflash')) window.gardenJuice?.(frame);
      if (beat === 1 && result.fusion) showBoardEffect('combo-toast', result.fusion);
      else if (frame.blasts.some(cell => engine.power(frame.board[cell]) >= engine.GIANT)) showBoardEffect('combo-toast', 'Giant Harvest');
      else if (beat > 1) {
        showBoardEffect('combo-toast', beat + '× cascade · ' + (beat >= 4 ? 'Brilliant!' : 'Juicy!'));
        window.orchardPraise?.(beat === 3 ? 'Sweet cascade!' : beat === 5 ? 'Brilliant harvest!' : '');
      }
      for (const cell of frame.blasts) {
        const tile = frame.board[cell];
        const mode = engine.TALENTS.indexOf(engine.power(tile));
        if (mode !== -1) {
          const color = engine.color(tile);
          review.talents.add(color * 2 + mode);
          if (supplies.options.talentSound === 'signature') OrchardAudio.play('talent', { color, mode, pan: window.gardenPan?.([cell]) });
          if(!signature&&!window.marketPulse?.(color,mode))buzz(nutrition.talents[color].haptic[mode], 'powerPulse');
        }
        showPower(cell, engine.power(tile));
      }
    }
    if (factor > 1 && board.getAnimations) {
      for (const animation of board.getAnimations({subtree:true})) {
        if (animation.effect?.getTiming().iterations !== Infinity) animation.playbackRate = 1 / factor;
      }
    }
    await delay(factor * (index === 0 ? 42 : frame.hits.length ? 150 : frame.moved.length ? 225 : 110));
  }
  renderBoard();
  renderStats();
  window.journeyBoardCue?.();
  window.jubileeGhost?.();
  window.groveMeter?.();window.sunCue?.();
  window.forgeWeeklySplit?.();
  window.valleySplit?.();
  if (activeRun.variant) persistSupplies();
  window.designsProgress?.();
  lock(false);
  if (engine.complete(state)) return finish(true);
  else if (!state.moves) finish(false);
  else window.orchardClock?.check();
}

function showBoardEffect(className, label = '') {
  if (motionOff()) return null;
  const effect = document.createElement('span');
  effect.className = className;
  if (className === 'score-pop' && window.prizeShow?.mint) window.prizeShow.mint.points(effect, label);
  else effect.textContent = label;
  const layer = $('effects');
  if (label) layer.querySelector('.' + className)?.remove();
  layer.append(effect);
  effect.addEventListener('animationend', () => effect.remove(), { once: true });
  return effect;
}

function showPower(index, power) {
  const effect = showBoardEffect('power-flash ' + (power >= engine.GIANT ? 'giant-flash' : power === engine.LINE ? 'crossbeam' :
    power === engine.BURST ? 'sunburst' : 'prism-flash'));
  if (!effect) return;
  const bounds = $('effects').getBoundingClientRect();
  const tile = cells[index].getBoundingClientRect();
  effect.style.setProperty('--impact-x', (tile.left - bounds.left + tile.width / 2) + 'px');
  effect.style.setProperty('--impact-y', (tile.top - bounds.top + tile.height / 2) + 'px');
  effect.style.setProperty('--impact-size', tile.width + 'px');
}

const juiceColors = ['#ff727f', '#ffd65a', '#c9ef79', '#cda8f9', '#8ee8ff',
  '#ffb29a', '#ff839b', '#d2f08a', '#ffd486', '#df8bff', '#efe977', '#ffe044', '#ff895b', '#b7e969', '#ffac24'];

function particlesOn() {
  return !motionOff() && supplies.settings.particles && document.body.dataset.graphics !== 'economy' && window.journeyParticles?.() !== false;
}

function addSparks(layer, count, centerX, centerY, color, size) {
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const reach = size * (.55 + (i % 5) * .13);
    const spark = document.createElement('span');
    spark.className = i % 3 ? 'orchard-spark' : 'orchard-spark diamond';
    spark.style.left = centerX;
    spark.style.top = centerY;
    spark.style.setProperty('--spark-x', Math.round(Math.cos(angle) * reach) + 'px');
    spark.style.setProperty('--spark-y', Math.round(Math.sin(angle) * reach) + 'px');
    spark.style.setProperty('--spark-color', color || juiceColors[i % juiceColors.length]);
    spark.style.setProperty('--spark-delay', (i % 4) * 14 + 'ms');
    spark.addEventListener('animationend', () => spark.remove(), { once: true });
    fragment.append(spark);
  }
  layer.append(fragment);
}

function animateJuice(frame) {
  if (!particlesOn()) return;
  const layer = $('effects');
  const bounds = layer.getBoundingClientRect();
  const step = Math.max(1, Math.ceil(frame.hits.length / 10));
  frame.hits.forEach((cell, index) => {
    if (index % step !== 0) return;
    const tile = cells[cell].getBoundingClientRect();
    addSparks(layer, frame.blasts.length ? 7 : 5,
      (tile.left + tile.width / 2 - bounds.left) + 'px',
      (tile.top + tile.height / 2 - bounds.top) + 'px',
      juiceColors[engine.color(frame.board[cell])], tile.width * .79);
  });
}

function buzz(pattern, channel = 'matchPulse', preview = false) {
  if (!preview && !supplies.settings.haptics) return;
  const intensity = { soft: .55, normal: 1, strong: 1.5 }[supplies.options.haptic];
  const strength = window.designsPulse?.(channel) ?? 1;
  if (!strength) return;
  const values = (Array.isArray(pattern) ? pattern : [pattern]).map(time => Math.round(time * intensity * strength));
  if (window.OrchardDevice) window.OrchardDevice.pulse(JSON.stringify(values));
  else if (typeof navigator.vibrate === 'function') navigator.vibrate(values);
}

function note(tones) {
  OrchardAudio.play('reward', { tones });
}

function localDay() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
}

function saveEnvelope(includeExtras = false) {
  const snapshot = {
    format: 'Fruit Rush', version: 1, savedAt: new Date().toISOString(), progress, supplies,
    run: !finished && activeRun && (activeRun.actions.length || activeRun.deadline || activeRun.legend!==undefined || activeRun.advantage || activeRun.giant || activeRun.seed || activeRun.variant || activeRun.practice || weeklyWeek !== null) &&
      activeRun.actions.length <= expedition.cap ? activeRun : null
  };
  if (includeExtras) {
    const raw = {};
    for (const [name, key] of Object.entries(expedition.extraKeys)) {
      try { raw[name] = JSON.parse(localStorage.getItem(profileStorage(key))); } catch {}
    }
    snapshot.extras = expedition.extras(raw);
  }
  return snapshot;
}

function logMove(action) {
  if (activeRun && activeRun.actions.length <= expedition.cap) activeRun.actions.push(action);
}

function persistSupplies() {
  try {
    localStorage.setItem(slotKey, JSON.stringify(saveEnvelope()));
    if (window.OrchardDevice?.widgetStatus) window.OrchardDevice.widgetStatus(JSON.stringify({
      level: campaignPosition(), resume: Boolean(!finished && activeRun?.actions.length),
      today: journal.lastDay === FruitJournal.dayNumber()
    }));
  } catch {
    setMessage('Supplies are saved for this session.');
  }
}

function renderTools() {
  $('harvest-count').textContent = supplies.harvest;
  $('replant-count').textContent = supplies.replant;
  $('water-count').textContent = supplies.water;
  $('harvest').disabled = activeRun?.routeModifier === 'clean' || weeklyWeek !== null || dailyDay !== null || finished || busy || (supplies.harvest === 0 && !practice);
  $('replant').disabled = activeRun?.routeModifier === 'clean' || weeklyWeek !== null || dailyDay !== null || finished || busy || (supplies.replant === 0 && !practice);
  $('water').disabled = finished || busy || !canExtend();
  $('harvest').setAttribute('aria-pressed', String(tool === 'harvest'));
  window.forgePlanner?.();
  $('practice-undo').hidden = !practice;
  $('practice-undo').disabled = busy || !activeRun?.actions.length;
  $('supplies').classList.toggle('ready', supplies.last !== localDay());
  $('sound').setAttribute('aria-pressed', String(supplies.sound));
  $('sound').textContent = supplies.sound ? 'Sound on' : 'Sound off';
}

function canExtend() {
  if (campaignRound() && (finished || state.moves <= 0 || activeRun.deadline <= Date.now())) return false;
  return activeRun?.routeModifier !== 'clean' && !activeRun?.expired && weeklyWeek === null && dailyDay === null && !state.extended && (practice || supplies.water > 0);
}

function useExtension() {
  if (busy || (!finished && window.orchardClock?.beforeMove() === false) || !canExtend() || !engine.extend(state)) return;
  delete activeRun.endedAt;
  activeRun.moveBudget += 3;
  if ($('result').open) $('result').close();
  $('step-review').disabled = true;
  finished = false;
  logMove(['water']);
  spend('water');
  clearSelection();
  renderStats();
  renderBoard();
  lock(false);
  setMessage('Three extra moves added.');
  note([392, 523, 659]);
}

$('water').addEventListener('click', useExtension);
$('result-rescue').addEventListener('click', useExtension);

function spend(name) {
  tool = '';
  if (!practice) supplies[name]--;
  review.boosted = true;
  renderLiveTrial();
  persistSupplies();
  renderTools();
}

$('sound').addEventListener('click', () => {
  toggleSetting('sound');
});
$('harvest').addEventListener('click', () => {
  tool = tool ? '' : 'harvest';
  clearSelection();
  renderTools();
  renderBoard();
  setMessage(tool ? 'Choose one fruit to clear without using a move.' : 'Harvest cancelled.');
});
$('replant').addEventListener('click', () => {
  if (busy || finished || weeklyWeek !== null || window.orchardClock?.beforeMove() === false || !engine.replant(state)) return;
  logMove(['replant']);
  spend('replant');
  clearSelection();
  renderBoard();
  window.playDashboard?.refresh();
  setMessage('Fresh fruit planted. Your moves and goals stay in place.');
  note([370, 554]);
});

function showBasket() {
  const claimed = supplies.last === localDay();
  const storage = $('basket-status');
  storage.textContent = claimed ? 'Collected today. A new basket arrives tomorrow.' : 'Collect today’s free boosters.';
  $('basket-claim').disabled = claimed;
}
$('supplies').addEventListener('click', () => {
  showBasket();
  $('basket').showModal();
});
$('basket-close').addEventListener('click', () => $('basket').close());
$('basket-claim').addEventListener('click', () => {
  if (supplies.last === localDay()) return;
  supplies.last = localDay();
  supplies.harvest++;
  supplies.replant++;
  persistSupplies();
  showBasket();
  renderTools();
  note([392, 523, 784]);
});

function renderEvents() {
  const played = journal.lastDay === FruitJournal.dayNumber();
  $('daily-pill').textContent = played ? 'Won today' : 'New puzzle';
  const totals = FruitJournal.stats(journal, progress);
  const rewards = FruitJournal.milestones.filter(item => totals[item.stat] >= item.target && !journal.claimed.includes(item.id));
  $('journal-pill').textContent = rewards.length ? rewards.length + (rewards.length === 1 ? ' reward' : ' rewards') : number(totals.stars) + ' stars';
}

function showDaily() {
  const today = FruitJournal.dayNumber();
  const played = journal.lastDay === today;
  $('daily-date').textContent = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(new Date());
  $('daily-streak').textContent = journal.lastDay === today || journal.lastDay === today - 1 ? journal.streak : 0;
  $('daily-best').textContent = journal.bestStreak;
  $('daily-wins').textContent = journal.dailyWins;
  $('daily-info').textContent = played
    ? 'Today’s best is ' + number(journal.dailyScore) + ' points. Replay to improve it.'
    : 'Win today’s puzzle to earn +3 moves for the campaign. Each day has one board and uses no boosters.';
  $('daily-play').textContent = played ? 'Replay today’s puzzle' : 'Play today’s puzzle';
  $('daily-campaign').hidden = dailyDay === null;
  $('daily').showModal();
}

function skillSummary(item) {
  const giant = item.giants + ' Giant Fruit ' + (item.giants === 1 ? 'charge' : 'charges');
  return item.water ? giant + ' and ' + item.water + ' × +3 moves' : giant;
}

function renderPlayerTrack(track) {
  const { grade, ladder, totals, awards } = track;
  const next = ladder.find(item => !item.earned);
  $('rank-title').textContent = 'Grade ' + grade.label + ' · ' + grade.name;
  $('rank-next').textContent = next
    ? 'Next grade ' + next.label + ' · ' + number(totals.cleared) + ' / ' + number(next.levels) +
      ' clears · ' + number(totals.stars) + ' / ' + number(next.stars) + ' stars'
    : 'Highest grade earned.';
  $('rank-ladder').replaceChildren(...ladder.map(item => {
    const row = document.createElement('li');
    row.className = item.earned ? 'earned' : '';
    if (item.label === grade.label) row.setAttribute('aria-current', 'true');
    const badge = document.createElement('b');
    badge.textContent = item.label;
    const name = document.createElement('span');
    name.textContent = item.name;
    const detail = document.createElement('small');
    detail.textContent = item.levels
      ? number(item.levels) + ' clears · ' + number(item.stars) + ' stars · ' + skillSummary(item)
      : 'Starting grade';
    row.append(badge, name, detail);
    return row;
  }));
  $('skill-awards').replaceChildren(...awards.map(item => {
    const row = document.createElement('div');
    row.className = 'skill-row';
    const label = document.createElement('strong');
    label.textContent = item.name;
    const status = document.createElement('span');
    status.textContent = item.earned ? 'Earned' : number(item.value) + ' / ' + number(item.target);
    const description = document.createElement('small');
    description.textContent = item.description + ' Reward: ' + skillSummary(item) + '.';
    row.append(label, status, description);
    return row;
  }));
}

function showJournal() {
  const track = FruitJournal.skillTrack(journal, progress);
  const totals = track.totals;
  renderPlayerTrack(track);
  $('journal-cleared').textContent = number(totals.cleared);
  $('journal-stars').textContent = number(totals.stars);
  $('milestones').replaceChildren(...FruitJournal.milestones.map(item => {
    const row = document.createElement('div');
    row.className = 'milestone-row';
    const status = document.createElement('div');
    const heading = document.createElement('strong');
    heading.textContent = item.name;
    const meter = document.createElement('small');
    meter.textContent = item.label + ' · ' + Math.min(totals[item.stat], item.target) + ' / ' + item.target;
    status.append(heading, meter);
    const claim = document.createElement('button');
    const claimed = journal.claimed.includes(item.id);
    claim.textContent = claimed ? 'Claimed' : rewardNames[item.reward];
    claim.disabled = claimed || totals[item.stat] < item.target;
    claim.setAttribute('aria-label', claimed ? item.name + ' reward claimed' : 'Claim ' + item.name + ' reward');
    claim.addEventListener('click', () => {
      const reward = FruitJournal.claim(journal, progress, item.id);
      if (!reward) return;
      supplies[reward]++;
      persistSupplies();
      renderEvents();
      renderTools();
      showJournal();
      $('journal-close').focus();
      $('reward-message').textContent = rewardNames[reward] + ' added to your boosters.';
      note([392, 523, 784]);
    });
    row.append(status, claim);
    return row;
  }));
}

$('daily-open').addEventListener('click', showDaily);
$('daily-close').addEventListener('click', () => $('daily').close());
$('daily-play').addEventListener('click', () => {
  $('daily').close();
  previewMission(null, false, FruitJournal.dayNumber());
});
$('daily-campaign').addEventListener('click', () => {
  $('daily').close();
  start(unlocked);
});
function openJournal() {
  $('reward-message').textContent = '';
  showJournal();
  $('journal').showModal();
}
$('journal-open').addEventListener('click', openJournal);
$('home-rank').addEventListener('click', () => {
  $('home').close();
  openJournal();
});
$('journal-close').addEventListener('click', () => $('journal').close());

const guideSections = Object.entries(nutrition.groups).map(([id, group]) => {
  const section = document.createElement('section');
  section.className = 'guide-group';
  const title = document.createElement('h3');
  title.textContent = group.name;
  const explanation = document.createElement('p');
  explanation.textContent = group.benefit;
  const scale = document.createElement('p');
  scale.textContent = 'A ≥ ' + group.A + ' ' + group.unit +
    ' · B ' + group.B + ' to under ' + group.A + ' · C below ' + group.B;
  scale.className = 'guide-scale';
  section.append(title, explanation, scale);
  nutrition.fruits.forEach((item, index) => {
    if (item.group !== id) return;
    const row = document.createElement('div');
    row.className = 'guide-fruit';
    const tile = document.createElement('span');
    tile.className = 'guide-icon';
    tile.append(fruit(index));
    const name = document.createElement('b');
    name.textContent = item.name;
    const amount = document.createElement('span');
    amount.textContent = number(item.amount) + ' ' + group.unit;
    const badge = document.createElement('strong');
    badge.className = 'guide-badge';
    badge.textContent = item.grade;
    badge.setAttribute('aria-label', 'Grade ' + item.grade);
    const achievement = document.createElement('small');
    achievement.className = 'guide-achievement';
    achievement.dataset.fruit = index;
    const controls = document.createElement('button');
    controls.type = 'button';
    controls.className = 'guide-controls';
    controls.textContent = 'Talents';
    controls.setAttribute('aria-label', item.name + ' talents');
    controls.addEventListener('click', () => {
      $('talent-fruit').value = index;
      renderTalent();
      $('talent-fruit').focus();
    });
    amount.dataset.valleyMeasure = index;
    row.append(tile, name, amount, badge, achievement, controls);
    section.append(row);
  });
  return section;
});
$('fruit-guide-list').append(...guideSections);
function openGuide() {
  for (const badge of document.querySelectorAll('.guide-achievement')) {
    const index = Number(badge.dataset.fruit);
    const count = journal.fruitCleared[index];
    const claimed = journal.claimed.includes('fruit-' + index);
    badge.textContent = claimed ? 'Collector achievement claimed' :
      count >= FruitJournal.fruitTarget ? 'Collector reward ready in Journal' :
        'Collector achievement · ' + count + ' / ' + FruitJournal.fruitTarget;
  }
  renderTalent();
  window.valleyNutrition?.();
  $('guide').showModal();
}
$('guide-open').addEventListener('click', openGuide);
$('guide-close').addEventListener('click', () => $('guide').close());

const talentUnlocked = index => journal.fruitCleared[index] >= FruitJournal.fruitTarget;
const giantBalance = () => number(supplies.giants) + ' Giant Fruit ' + (supplies.giants === 1 ? 'charge' : 'charges');

$('talent-fruit').replaceChildren(...nutrition.fruits.map((item, index) => new Option(item.name, index)));
function renderTalent() {
  const index = Number($('talent-fruit').value);
  const { modes } = nutrition.talents[index];
  const unlocked = talentUnlocked(index);
  $('talent-mode').replaceChildren(...modes.map(({ name }, mode) => new Option(name, mode)));
  $('talent-mode').value = supplies.talents[index];
  $('talent-portrait').replaceChildren(fruit(index));
  $('medal-cabinet').replaceChildren(...nutrition.fruits.map((item, color) => {
    const node = document.createElement('button');
    const wins = [0, 1].filter(mode => journal.talentWins.includes(color * 2 + mode)).length;
    node.type = 'button';
    node.setAttribute('aria-pressed', String(color === index));
    node.setAttribute('aria-label', item.name + ', ' + wins + ' of 2 medals');
    node.append(fruit(color), document.createTextNode(wins + '/2'));
    node.addEventListener('click', () => {
      $('talent-fruit').value = color;
      renderTalent();
      $('talent-fruit').focus();
    });
    return node;
  }));
  $('talent-achievement').textContent = (unlocked ? 'Campaign talents unlocked' : 'Collector unlock ' +
    number(journal.fruitCleared[index]) + ' / ' + FruitJournal.fruitTarget) + ' · ' +
    modes.filter((_, mode) => journal.talentDrills.includes(index * 2 + mode)).length + ' / 2 drills completed';
  describeTalent();
}

const placementNames = { center: 'Near centre', edge: 'Near outer edge', goal: 'Near mission targets' };
function fillPlacements(select, index, mode) {
  const options = [new Option(placementNames.center, 'center')];
  if (FruitJournal.hasPlacement(journal, index, mode)) options.push(new Option(placementNames.edge, 'edge'));
  if (FruitJournal.hasGoalPlacement(journal, index)) options.push(new Option(placementNames.goal, 'goal'));
  select.replaceChildren(...options);
  const saved = supplies.placements[index][mode];
  select.value = options.some(option => option.value === saved) ? saved : 'center';
}

function describeTalent() {
  const index = Number($('talent-fruit').value);
  const mode = Number($('talent-mode').value);
  const talent = nutrition.talents[index].modes[mode];
  $('talent-name').textContent = talent.name;
  const [badge, target] = FruitJournal.fruitBadges[index];
  $('fruit-badge').textContent = journal.fruitBadges.includes(index) ? badge + ' badge earned' :
    badge + ' · Fire either talent in a campaign or market win. ' + target + ' to earn a Replant booster.';
  $('talent-help').textContent = talent.help + ' when swapped. Edges can shorten the attack.';
  const drill = FruitJournal.hasPlacement(journal, index, mode);
  const medal = journal.talentWins.includes(index * 2 + mode);
  $('talent-medal').textContent = (medal ? 'Campaign medal earned.' : 'Fire this talent and win a campaign or market level to earn its medal and a charge.') +
    (drill ? ' Edge planting unlocked.' : ' Complete this drill to unlock edge planting.') +
    (FruitJournal.hasGoalPlacement(journal, index) ? ' Goal planting unlocked.' : ' Complete both drills to unlock goal planting.');
  fillPlacements($('talent-placement'), index, mode);
  $('talent-drill-wrap').hidden = true;
  $('drill-fire').hidden = true;
}

$('talent-fruit').addEventListener('change', renderTalent);
$('drill-terrain').addEventListener('change', describeTalent);
$('talent-placement').addEventListener('change', () => {
  const index = Number($('talent-fruit').value);
  supplies.placements[index][Number($('talent-mode').value)] = $('talent-placement').value;
  persistSupplies();
});
$('drill-preview').checked = supplies.drillPreview;
$('drill-preview').addEventListener('change', () => {
  supplies.drillPreview = $('drill-preview').checked;
  persistSupplies();
  $('talent-drill-wrap').hidden = true;
  $('drill-fire').hidden = true;
});
$('talent-mode').addEventListener('change', () => {
  const index = Number($('talent-fruit').value);
  supplies.talents[index] = Number($('talent-mode').value);
  persistSupplies();
  describeTalent();
});

function drawTalentDrill(values, highlighted, choices = new Map()) {
  $('talent-drill').replaceChildren(...values.map((value, index) => {
    const option = choices.get(index);
    const cell = document.createElement(option ? 'button' : 'span');
    const color = engine.color(value);
    cell.className = 'cell drill-tile';
    cell.classList.toggle('giant', engine.power(value) >= engine.GIANT);
    cell.classList.toggle('drill-hit', highlighted.has(index));
    cell.append(fruit(color));
    if (option) {
      cell.type = 'button';
      cell.setAttribute('aria-label', 'Swap with ' + nutrition.fruits[color].name + ' at row ' +
        (Math.floor(index / engine.WIDTH) + 1) + ', column ' + (index % engine.WIDTH + 1));
      cell.addEventListener('click', option);
    }
    return cell;
  }));
}

$('talent-practice').addEventListener('click', () => {
  const color = Number($('talent-fruit').value);
  const mode = Number($('talent-mode').value);
  const demo = engine.createState(expedition.drillLevel(color, $('drill-terrain').value));
  if (!engine.seedGiant(demo, color, mode, $('talent-placement').value)) return;
  const seed = demo.board.findIndex(tile => engine.power(tile) === engine.TALENTS[mode]);
  const fire = $('drill-fire');
  fire.hidden = true;
  fire.onclick = null;
  const choices = new Map(engine.legalMoves(demo.board).filter(pair => pair.includes(seed)).map(pair => {
    const destination = pair.find(index => index !== seed);
    function activateDrill() {
      const before = demo.board.slice();
      [before[seed], before[destination]] = [before[destination], before[seed]];
      const { frames } = engine.play(demo, ...pair, true);
      const hits = new Set(frames[1].hits);
      const numberId = color * 2 + mode;
      if (!journal.talentDrills.includes(numberId)) {
        journal.talentDrills.push(numberId);
        persistSupplies();
      }
      renderTalent();
      $('talent-drill-wrap').hidden = false;
      drawTalentDrill(before, hits);
      $('talent-status').textContent = nutrition.talents[color].modes[mode].name + ' cleared ' +
        number(hits.size) + ' tiles on the first burst. Drill completed.';
      $('talent-practice').focus();
      OrchardAudio.play('power');
    }
    return [destination, () => {
      if (!supplies.drillPreview) return activateDrill();
      const preview = engine.talentPreview(demo.board, seed, destination);
      drawTalentDrill(demo.board, new Set(preview), choices);
      $('talent-status').textContent = 'Preview · ' + number(preview.length) + ' tiles targeted. Choose a different landing or fire.';
      fire.hidden = false;
      fire.onclick = activateDrill;
      fire.focus();
    }];
  }));
  $('talent-drill-wrap').hidden = false;
  drawTalentDrill(demo.board, new Set(), choices);
  $('drill-landings').replaceChildren(...[...choices.keys()].map(to => {
    const detail = document.createElement('li');
    const targets = engine.talentPreview(demo.board, seed, to);
    const terrain = targets.filter(cell => demo.crates.has(cell) || demo.frost.has(cell) || demo.nectar.has(cell)).length;
    detail.textContent = expedition.coordinate(to) + ' · ' + targets.length + ' tiles' + (terrain ? ' · ' + terrain + ' terrain' : '');
    return detail;
  }));
  $('talent-status').textContent = 'Choose a highlighted neighbour to ' + (supplies.drillPreview ? 'preview the attack.' : 'test the attack.');
  $('talent-drill').querySelector('button')?.focus();
});

function recordGold(label, change, details = null) {
  journal.goldLog.push({ label, change, balance: journal.coins, when: new Date().toISOString(), details });
  journal.goldLog = journal.goldLog.slice(-60);
  window.forgeReceipts?.();
}

function finish(won) {
  if (finished) return;
  finished = true;
  activeRun.endedAt ??= Date.now();
  const nextBoard = campaignRound() && level.number < engine.TOTAL;
  if (nextBoard) supplies.reached = Math.max(supplies.reached, level.number + 1);
  window.orchardClock?.stop();
  window.playDashboard?.end(won);
  $('hint').disabled = true;
  renderTools();
  OrchardAudio.play(won ? 'win' : 'miss');
  if (won) buzz([25, 45, 38], 'rewardPulse');
  const stars = FruitForecast.stars(state.moves);
  let dailyReward = false;
  let mysteryReward = false;
  let earned = [];
  const trial = level.field?.trial;
  const trialMet = trial && engine.trialValue(state, trial) >= trial.target;
  const mastery = level.field?.mastery;
  const masteryMet = mastery && engine.trialValue(state, mastery) >= mastery.target && !review.boosted;
  let trialReward = false;
  let masteryReward = false;
  let talentRewards = [];
  const expeditionNotes = [];
  const previousGold = journal.coins;
  const prizeBonus = FruitRewards.bank(journal,activeRun,won,state.moves);
  const payment=activeRun.full&&!practice&&!level.route&&weeklyWeek===null&&dailyDay===null&&!activeRun.coached?
    Grove25.award(supplies.grove,{id:level.number,won,stars,clean:!review.boosted&&!state.extended,assisted:!!activeRun.assist,juice:state.counts.reduce((a,b)=>a+b,0)>=30+level.number%5*5,left:state.moves}):null;
  if(payment){
    const bonus=Crown26.win(supplies.grove.crown,{won,id:level.number,first:!progress[level.number],unspent:state.moves,cascade:review.cascade,fusions:review.fusions});
    if(bonus){payment.gold+=bonus;payment.lines.push('Sunburst crown · +'+bonus+' gold');}
    supplies.harvest+=payment.harvest;supplies.giants+=payment.giants;
    if(payment.gold){journal.coins+=payment.gold;recordGold('Harvest bonuses',payment.gold);}
  }
  const goldKey = level.route ? level.route.kind + ':' + level.number : weeklyWeek !== null ? 'weekly:' + weeklyWeek :
    dailyDay !== null ? 'daily:' + dailyDay : 'campaign:' + level.number;
  const freshGold = won && !practice && !activeRun.duel && !journal.coinClaims.includes(goldKey);
  const moveGold = freshGold ? Math.min(9, state.moves) : 0;
  const treasure=freshGold?(level.route?.prize||0):0;
  if(treasure)expeditionNotes.push('Hidden treasure · +'+treasure+' gold');
  const gold = freshGold ? 10 + treasure + stars * 5 + moveGold : 0;
  window.harvest27?.settle(won,stars,gold+(payment?.gold||0));
  const firstWin = won && !practice && !level.route && weeklyWeek === null && dailyDay === null &&
    !progress[level.number] && activeRun.firstAttempt;
  if (firstWin && !journal.firstWins.includes(level.number)) journal.firstWins.push(level.number);
  if (won && !practice && activeRun.startedAt && weeklyWeek === null) {
    const mode = activeRun.clockMode ?? 'standard';
    const key = (level.route?.kind ?? 'campaign') + ':' + level.number + ':' + mode;
    const elapsed = Math.min(1800, Math.max(1, Math.ceil((activeRun.endedAt - activeRun.startedAt) / 1000)));
    supplies.timeRecords[key] = Math.min(supplies.timeRecords[key] ?? elapsed, elapsed);
  }
  if (gold) {
    journal.coins += gold;
    journal.coinClaims.push(goldKey);
    recordGold((level.route ? engine.routeModes[level.route.kind].title : 'Level') + ' ' + level.number, gold, { base: 10+treasure, stars, starGold: stars * 5, moveGold, balanceBefore: previousGold });
  }
  const records = supplies.expedition.best;
  const personal = weeklyWeek === null && dailyDay === null ? records[level.number] : null;
  if (weeklyWeek !== null && activeRun.duel) {
    const duel = supplies.expedition.duel;
    if (duel?.week === weeklyWeek) {
      const outcome = expedition.duelResult(duel.scores, duel.bestOf);
      const expected = duelTurn(duel.scores.length);
      if (!outcome.done && expected.player === activeRun.duel && expected.round === (activeRun.round ?? 1)) {
        duel.scores.push({ player: activeRun.duel, score: state.score, moves: state.moves, cascade: review.cascade, won });
        const result = expedition.duelResult(duel.scores, duel.bestOf);
        expeditionNotes.push('Round ' + activeRun.round + ' · Player ' + activeRun.duel + ' · ' + number(state.score) + ' points.');
        expeditionNotes.push('Series · Player 1 ' + result.wins[0] + '–' + result.wins[1] + ' Player 2.');
        if (result.done) expeditionNotes.push(result.wins[0] === result.wins[1] ? 'Series tied.' :
          'Player ' + (result.wins[0] > result.wins[1] ? '1' : '2') + ' wins the series.');
        else expeditionNotes.push('Next turn · Player ' + duelTurn(duel.scores.length).player + '.');
      }
    }
  } else if (level.route) {
    const key = level.route.kind + ':' + level.number;
    if(won && !practice && (engine.markets.includes(level.route.kind)||engine.festival.includes(level.route.kind)||engine.heights.includes(level.route.kind))){
      if (!supplies.expedition.routes.includes(key)) FruitJournal.recordFruit(journal,state.counts);
      expeditionNotes.push(...recordFruitBadges());
      talentRewards = FruitJournal.awardTalents(supplies, review.talents);
    }
    if (won && !practice && !supplies.expedition.routes.includes(key)) {
      supplies.expedition.routes.push(key);
      supplies.harvest++;
      expeditionNotes.push('Route cleared. One Harvest earned.');
    }
  } else if (won && weeklyWeek !== null) {
    expeditionNotes.push(storeWeeklyResult() ? 'Weekly result saved. Share it from the Expedition board.' : 'Your stronger weekly result is already saved.');
  } else if (won && dailyDay !== null) {
    expeditionNotes.push(...recordExpedition(false));
    dailyReward = FruitJournal.recordDaily(journal, dailyDay, state.score);
    if (dailyReward) supplies.water++;
    persistSupplies();
  } else if (won && !practice) {
    expeditionNotes.push(...recordExpedition(true));
    const newcomer = { score: state.score, moves: state.moves, cascade: review.cascade };
    if (!personal || compareRuns(newcomer, personal) > 0) records[level.number] = newcomer;
    expeditionNotes.push(...recordFruitBadges());
    if (!progress[level.number]) {
      FruitJournal.recordFruit(journal, state.counts);
      if (level.mystery) {
        supplies.harvest++;
        mysteryReward = true;
      }
    }
    journal.scores[level.number] = Math.max(journal.scores[level.number] || 0, state.score);
    progress[level.number] = Math.max(progress[level.number] || 0, stars);
    FruitJournal.recordPerformance(journal, level.number, stars, review);
    earned = FruitJournal.awardSkill(supplies, progress);
    if (trialMet) trialReward = FruitJournal.awardTrial(supplies, level.number);
    if (masteryMet) masteryReward = FruitJournal.awardMasteryTrial(supplies, level.number);
    talentRewards = FruitJournal.awardTalents(supplies, review.talents);
    if (talentRewards.length) {
      const key = level.orchard;
      const earnedHere = supplies.expedition.medalOrchards[key] ?? [];
      supplies.expedition.medalOrchards[key] = [...new Set([...earnedHere, ...talentRewards])];
    }
    persistSupplies();
  }
  unlocked = campaignPosition();
  persistSupplies();
  renderStats();
  renderEvents();
  $('result-rescue').hidden = won || !canExtend();
  $('result').dataset.victory=String(won);
  $('result-mark').textContent = won ? '' : '↻';
  if(won){
    const bestFruit=state.counts.map((count,id)=>({count,id})).filter(v=>v.count)
      .sort((a,b)=>b.count-a.count).slice(0,3);
    if(!bestFruit.length)bestFruit.push({id:engine.color(level.board.find(t=>t!==engine.VOID))});
    const mark=$('result-mark');
    mark.replaceChildren(...bestFruit.map(v=>fruit(v.id)));
    if(!motionOff()&&supplies.options.ceremony!=='instant'){
      mark.animate?.([{transform:'scale(.5) translateY(20px)'},{transform:'scale(1.1) translateY(-3px)',offset:.64},{transform:'none'}],{duration:480,easing:'ease-out'});
    }
  }
  const last = level.number === engine.TOTAL;
  $('result-title').textContent = won && weeklyWeek !== null ? 'Weekly board cleared!' : won ?
    (dailyDay !== null ? 'Daily puzzle cleared!' : last && campaignRound() && Object.keys(progress).length === engine.TOTAL ? 'Campaign complete!' : 'Level '+number(level.number)+' cleared!') : activeRun.expired ? 'Time is up' : 'Out of moves';
  const summary = number(state.score) + ' points' + (won ? ' · ' + '★'.repeat(stars) : '');
  $('result-detail').textContent = summary + (won && practice ? ' · Practice' : '') + (dailyReward ? ' · +3 moves earned' : '') + (mysteryReward ? ' · Harvest booster found' : '');
  const campaignWin = won && !practice && dailyDay === null && weeklyWeek === null && !level.route;
  $('review-comparison').hidden = !personal || weeklyWeek !== null;
  if (personal) $('review-comparison').textContent = 'Previous best · ' + number(personal.score) + ' points · ' +
    number(personal.moves) + ' moves left · ' + personal.cascade + '× cascade';
  $('review-expedition').hidden = expeditionNotes.length === 0;
  $('review-expedition').textContent = expeditionNotes.join(' ');
  $('review-replay').hidden = !activeRun?.actions.length || activeRun.actions.length > expedition.cap;
  $('review-awards').hidden = !campaignWin;
  $('review-trial').hidden = !trial || weeklyWeek !== null || Boolean(level.route);
  $('review-pins').hidden = !campaignWin || !supplies.expedition.pins.length;
  $('review-undo').hidden = !practice || !activeRun.actions.length;
  if (trial) {
    const fieldDetail = trialReward ? 'Giant Fruit charge earned' : won && trialMet
      ? (practice ? 'Completed in practice' : 'Reward already earned') : 'Complete the target and clear the level';
    const masteryDetail = masteryReward ? 'Replant booster earned' : review.boosted ? 'Requires a win without assists'
      : won && masteryMet ? (practice ? 'Completed in practice' : 'Reward already earned') : 'Complete the target and clear the level';
    $('review-trial').replaceChildren(...[[trial, 'Field', fieldDetail], [mastery, 'Mastery', masteryDetail]]
      .map(([task, title, detail]) => {
        const row = document.createElement('p');
        row.textContent = title + ' · ' + trialTitle(task) + ' · ' + number(engine.trialValue(state, task)) +
          ' / ' + number(task.target) + ' · ' + detail;
        return row;
      }));
  }
  if (campaignWin) {
    const { grade } = FruitJournal.skillTrack(journal, progress);
    $('review-grade').textContent = 'Grade ' + grade.label + ' · ' + grade.name + ' · ' + giantBalance();
    $('review-earned').replaceChildren(...earned.map(item => {
      const row = document.createElement('li');
      row.textContent = item.name + ' earned · ' + skillSummary(item);
      return row;
    }), ...talentRewards.map(id => {
      const row = document.createElement('li');
      row.textContent = nutrition.talents[Math.floor(id / 2)].modes[id % 2].name + ' campaign medal · 1 Giant Fruit charge';
      return row;
    }));
    $('review-earned').hidden = earned.length + talentRewards.length === 0;
  }
  const duel = supplies.expedition.duel;
  if (activeRun.duel && duel && !expedition.duelResult(duel.scores, duel.bestOf).done) {
    const next = duelTurn(duel.scores.length);
    $('result-play').textContent = 'Player ' + next.player + ' turn';
    resultAction = () => startWeekly(weeklyWeek, activeRun.division, next.player, next.round);
  } else if (level.route) {
    $('result-play').textContent = won ? 'Orchard routes' : 'Retry side mission';
    resultAction = won ? () => $('home-routes').click() : () => retryCurrent();
  } else if (weeklyWeek !== null) {
    $('result-play').textContent = 'Expedition board';
    resultAction = () => { openHome(); $('home-expedition').click(); };
  } else if (won && dailyDay !== null) {
    $('result-play').textContent = 'Back to campaign';
    resultAction = () => start(unlocked);
  } else if (won && !last) {
    $('result-play').textContent = 'Preview level '+number(level.number+1);
    resultAction = () => previewMission(level.number + 1, practice, null, true);
  } else {
    $('result-play').textContent = campaignRound() ? 'Retry level ' + number(level.number) : 'Play again';
    resultAction = () => previewMission(level.number, practice, dailyDay);
  }
  $('review-moves').textContent = number(review.moves);
  $('review-cascade').textContent = review.cascade ? review.cascade + '×' : '0';
  $('review-fusions').textContent = number(review.fusions);
  fillMissionGoals($('review-goals'), state.goals, state);
  $('step-review').disabled = false;
  const presentReview = () => {
  $('result-sparks').replaceChildren();
  window.prizeShow?.receipt(prizeBonus);
  $('result').showModal();
  $('result').scrollTop=0;
  $('review-gold').hidden = !won;
  lastJubilee = [won, gold, moveGold, stars, firstWin];
  window.jubileeReview?.(...lastJubilee);
  window.forgeReview?.(won);
  window.harvestReview?.(won);
  $('review-time').hidden = !activeRun.deadline;
  window.journeyReview?.(won);
  window.valleyReview?.(won);
  window.designsReview?.(won);
  window.gardenReview?.(won);
  window.lostReview?.(won, stars);
  window.marketReview?.(won);
  window.pearlReview?.(won,stars);
  window.studioReview?.(won,stars);
  window.summitReview?.(won,stars,campaignWin);
  window.groveReview?.(won,payment);window.sunReview?.(won,payment,stars);window.harvest27?.review(won);
  if(activeRun.deadline && typeof timeText==='function') {
    const elapsed=Math.max(0,Math.ceil((Math.min(activeRun.endedAt,activeRun.deadline)-activeRun.startedAt)/1000));
    $('review-time').textContent=(activeRun.expired?'Time up':'Level closed')+' · '+timeText(elapsed)+' played · '+timeText(Math.max(0,Math.ceil((activeRun.deadline-activeRun.endedAt)/1000)))+' left';
  }
  window.orchardLocalizeRound?.();
  if (won) {
    $('review-gold-value').textContent = number(journal.coins);
    const allGold=gold+(payment?.gold||0);
    $('review-gold-added').textContent = allGold ? '+' + number(allGold) + ' gold' : 'Gold balance';
    window.orchardCelebration?.(gold+(payment?.gold||0), previousGold);
  }
  window.orchardQuickNext?.(nextBoard);
  if (won && particlesOn() && supplies.options.ceremony === 'full' && supplies.options.winFx !== 'off') addSparks($('result-sparks'),
    supplies.options.winFx === 'soft' ? 10 : 32, '50%', '33%', null, 137);
  };
  // Score, stars, the saved wallet and the next unlock are final before playback.
  if (prizeBonus && campaignWin && window.prizeShow) {
    const run = activeRun;
    return window.prizeShow.finale(state).catch(error => console.warn('Bonus playback',error))
      .then(() => { if (run===activeRun && finished) presentReview(); });
  }
  presentReview();
}

function cellFrom(event) {
  const node = event.target.closest('.cell');
  return node && board.contains(node) ? Number(node.dataset.index) : null;
}

board.addEventListener('click', event => {
  const index = cellFrom(event);
  if (index === null || (event.detail > 0 && (suppressClick || (supplies.options.input === 'swipe' && !tool)))) return;
  focusCell(index);
  activate(index);
});

board.addEventListener('pointerdown', event => {
  const index = cellFrom(event);
  if (supplies.options.input === 'tap' || busy || finished || !event.isPrimary || event.button !== 0 || index === null) return;
  suppressClick = false;
  pointer = { index, x: event.clientX, y: event.clientY, id: event.pointerId };
  cells[index].setPointerCapture(event.pointerId);
});

board.addEventListener('pointerup', event => {
  if (!pointer || pointer.id !== event.pointerId) return;
  const { index, x, y } = pointer;
  pointer = null;
  const dx = event.clientX - x;
  const dy = event.clientY - y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 12) return;
  suppressClick = true;
  const end = index + (Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * engine.WIDTH);
  if (end >= 0 && end < engine.CELLS && engine.adjacent(index, end)) {
    focusCell(end);
    if (tool === 'harvest') activate(end);
    else void trySwap(index, end);
  }
});
board.addEventListener('pointercancel', () => { pointer = null; });

board.addEventListener('keydown', event => {
  const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -engine.WIDTH, ArrowDown: engine.WIDTH };
  const offset = offsets[event.key];
  const index = cellFrom(event);
  if (!offset || index === null) return;
  event.preventDefault();
  const next = index + offset;
  if (next < 0 || next >= engine.CELLS || !engine.adjacent(index, next)) return;
  let target = next;
  while (target >= 0 && target < engine.CELLS && cells[target].disabled) {
    const following = target + offset;
    if (!engine.adjacent(target, following)) return;
    target = following;
  }
  if (target >= 0 && target < engine.CELLS) focusCell(target);
});

$('hint').addEventListener('click', () => {
  if (finished || busy || !supplies.settings.hints) return;
  selected = -1;
  tool = '';
  renderTools();
  const hint = window.playDashboard?.hint() ?? engine.findHint(state);
  hinted = hint?.move ?? [];
  renderBoard();
  const goal = state.goals.find((_, index) => hint?.gain[index] > 0);
  setMessage(goal ? 'Hint advances ' + goalPresentation(goal).name + '.' :
    hinted.length ? 'Try this swap to open the board.' : 'No swap is available.');

});
function retryCurrent() {
  if (window.lostRetry?.() || window.gardenRetry?.()) return;
  if (level.route) start(level.number, practice, null, false, null, null, null, null, { variant: level.route.kind, modifier: activeRun.routeModifier, battle:activeRun.battle });
  else if (weeklyWeek !== null) startWeekly(weeklyWeek, activeRun.division, activeRun.duel, activeRun.round);
  else previewMission(level.number, practice, dailyDay);
}
$('retry').addEventListener('click', retryCurrent);
function undoPractice() {
  if (!practice || busy || !activeRun?.actions.length) return;
  const run = { ...activeRun, actions: activeRun.actions.slice(0, -1) };
  const previous = expedition.replay(run);
  if (!previous) return;
  $('result').close();
  start(run.id, true, run.day, false, null, null, null, previous, { run });
  setMessage('Practice move undone.');
}
for (const id of ['practice-undo', 'review-undo']) $(id).addEventListener('click', undoPractice);

function fillMissionGoals(container, goals, playedState = null) {
  container.replaceChildren(...goals.map(goal => {
    const row = document.createElement('div');
    const { name, icon } = goalPresentation(goal);
    const label = document.createElement('span');
    label.append(icon, name);
    const target = document.createElement('strong');
    const value = playedState ? engine.goalValue(playedState, goal) : null;
    target.textContent = value === null ? number(goal.amount) :
      (value >= goal.amount ? '✓ ' : '') + number(Math.min(value, goal.amount)) + ' / ' + number(goal.amount);
    row.append(label, target);
    return row;
  }));
}

const giantBenefits = { vitamin: 'Clear up to 3 columns', fiber: 'Clear up to a 5 × 5 area', water: 'Clear up to 3 rows' };

function updateGiantPreview(showStyles = true) {
  const value = $('brief-giant').value;
  const index = Number(value);
  const selectedFruit = value === '' ? null : nutrition.fruits[index];
  $('giant-preview').replaceChildren(...(selectedFruit ? [fruit(index)] : []));
  const unlocked = selectedFruit && talentUnlocked(index);
  const standard = selectedFruit?.grade === 'A';
  if (showStyles) {
    $('brief-style').replaceChildren(...(standard ? [new Option('Original Giant', '')] : []),
      ...(unlocked ? nutrition.talents[index].modes.map(({ name }, mode) => new Option(name, mode)) : []));
    if (unlocked) $('brief-style').value = supplies.talents[index];
  }
  $('brief-style-label').hidden = !unlocked;
  const style = $('brief-style').value;
  const placement = $('brief-placement');
  $('brief-placement-label').hidden = !unlocked || style === '';
  if (!$('brief-placement-label').hidden) fillPlacements(placement, index, Number(style));
  $('giant-help').textContent = selectedFruit
    ? (style === '' ? giantBenefits[selectedFruit.group] : nutrition.talents[index].modes[Number(style)].help) +
      ' when swapped. Uses 1 charge.'
    : 'Choose an available Giant Fruit or a talent unlocked in the Fruit Guide.';
  if (selectedFruit) $('brief-seed').checked = false;
}

function prepareGiant(mission, unavailable) {
  const choices = unavailable ? [] : engine.fruitChoices(mission.board)
    .filter(index => nutrition.fruits[index].grade === 'A' || talentUnlocked(index));
  $('giant-prep').hidden = !choices.length || supplies.giants === 0;
  $('giant-balance').textContent = supplies.giants + ' available'+(supplies.grove.stock?' · Golden Giant gives +1 move':'');
  $('brief-giant').replaceChildren(new Option('Play without a Giant', ''), ...choices.map(index =>
    new Option(nutrition.fruits[index].name + (talentUnlocked(index) ? ' · Talents unlocked' : ' · Original Giant'), index)));
  updateGiantPreview();
}

$('brief-giant').addEventListener('change', () => { updateGiantPreview(); updateLoadout(); });
$('brief-style').addEventListener('change', () => {
  if ($('brief-style').value !== '') {
    supplies.talents[Number($('brief-giant').value)] = Number($('brief-style').value);
    persistSupplies();
  }
  updateGiantPreview(false);
  updateLoadout();
});
$('brief-placement').addEventListener('change', () => {
  supplies.placements[Number($('brief-giant').value)][Number($('brief-style').value)] = $('brief-placement').value;
  persistSupplies();
  updateLoadout();
});
$('brief-seed').addEventListener('change', () => {
  if (!$('brief-seed').checked) return;
  $('brief-giant').value = '';
  updateGiantPreview();
  updateLoadout();
});

function trialTitle(trial) {
  if (trial.type === 'fruit') return 'Collect ' + number(trial.target) + ' ' + nutrition.fruits[trial.fruit].name + ' tiles';
  if (trial.type === 'moves') return 'Win with ' + number(trial.target) + ' moves remaining';
  return 'Score ' + number(trial.target) + ' points';
}

function renderLiveTrial() {
  const field = level?.field;
  const wrapper = $('live-trial');
  wrapper.hidden = !field || Boolean(level.route) || !supplies.settings.trials || weeklyWeek !== null;
  if (wrapper.hidden) return;
  const tracks = [['field', field.trial], ['mastery', field.mastery]];
  wrapper.replaceChildren(...tracks.filter(([kind]) => supplies.options.trialView === 'both' ||
    supplies.options.trialView === kind).map(([kind, task]) => {
    const row = document.createElement('div');
    row.className = 'trial-meter-row';
    const heading = document.createElement('span');
    heading.textContent = (kind === 'mastery' ? 'Mastery' : 'Field') + ' · ' + trialTitle(task);
    const status = document.createElement('strong');
    const value = engine.trialValue(state, task);
    status.textContent = kind === 'mastery' && review.boosted ? 'Assisted' : number(value) + ' / ' + number(task.target);
    const meter = document.createElement('progress');
    meter.max = task.target;
    meter.value = value;
    meter.setAttribute('aria-label', heading.textContent);
    row.append(heading, status, meter);
    return row;
  }));
}

function prepareField(mission, isPractice) {
  const field = mission.field;
  $('brief-trial').hidden = !field;
  if (!field) return;
  const terrain = [[mission.crates.length, 'crates'], [mission.frost.length, 'frost tiles'], [mission.nectar.length, 'Nectar tiles']]
    .filter(([count]) => count > 0).map(([count, label]) => number(count) + ' ' + label);
  $('brief-terrain').textContent = terrain.length ? terrain.join(' · ') : 'Open board';
  const reward = isPractice ? 'Practice' : journal.trials.includes(mission.number) ? 'Reward earned' : 'Earn 1 Giant Fruit charge';
  const masteryReward = isPractice ? 'Practice' : journal.masteryTrials.includes(mission.number) ? 'Reward earned' : 'Earn 1 Replant booster';
  $('brief-trial-task').textContent = 'Field · ' + trialTitle(field.trial) + ' · ' + reward;
  $('brief-mastery-task').textContent = 'Mastery · ' + trialTitle(field.mastery) + ' · Win without assists · ' + masteryReward;
  const choices = ['advantage', 'alternate'].map(key => {
    const { type, cell } = field[key];
    const description = type === 'moves' ? 'Start with 1 extra move' :
      'Start with a Crossbeam at row ' + (Math.floor(cell / engine.WIDTH) + 1) + ', column ' + (cell % engine.WIDTH + 1);
    return new Option(description, key);
  });
  $('brief-advantage').replaceChildren(new Option('No starting advantage', ''), ...choices);
}

function previewMission(id, isPractice = false, day = null, force = false) {
  if (!supplies.settings.briefings && !force) {
    start(id, isPractice, day);
    return;
  }
  let mission = day === null ? (isPractice?engine.generate(id):engine.campaign(id)) : engine.generateDaily(day);
  const assist=mission.full?Grove25.assist(supplies.grove,id):0;
  if(assist)mission={...mission,moves:mission.moves+assist};
  pendingMission = { id, isPractice, day, mission };
  $('brief-title').textContent = day !== null ? 'Daily Orchard' : 'Level ' + number(id);
  const mode = isPractice ? 'Practice' : day !== null ? 'Daily puzzle' : mission.mystery ? 'Mystery Grove' : 'Campaign';
  $('brief-info').textContent = mode + ' · ' + number(mission.moves) + ' moves';
  if(assist)$('brief-info').textContent+=' · includes '+assist+' assist moves';
  if(!isPractice&&day===null&&supplies.grove.crown.armed&&!supplies.grove.tour){
    const f=supplies.grove.crown.fruit;
    $('brief-info').textContent+=' · Legendary '+nutrition.fruits[f].name+' · both talents and +2 moves';
  }
  $('brief-time').textContent = isPractice || (day !== null && !supplies.settings.timed) ? 'Untimed' :
    (window.orchardClock?.allowance(mission, false) ?? 'Standard') +
    (day === null ? ' · First limit reached ends the level.' : ' per attempt');
  const prior = supplies.expedition.best[mission.number];
  $('brief-best-run').textContent = prior ? 'Your best · ' + number(prior.score) + ' points · ' + prior.moves +
    ' moves left · ' + prior.cascade + '× cascade' : '';
  fillMissionGoals($('brief-goals'), mission.goals);
  $('brief-seed').checked = false;
  prepareField(mission, isPractice);
  prepareGiant(mission, isPractice || day !== null);
  $('brief-booster').hidden = isPractice || day !== null || supplies.harvest < 1;
  $('brief-loadout').hidden = isPractice || day !== null;
  $('loadout-status').textContent = '';
  updateLoadout();
  suggestAdvantage(mission);
  $('briefing').showModal();
  $('briefing').scrollTop=0;
  window.refreshOrchardPin?.(mission.number, isPractice || day !== null);
  window.refreshExactPlanting?.();
  window.jubileeBrief?.(mission);
  if (supplies.options.language === 'lg') window.orchardPraise?.('Swap three matching fruits.');
  window.orchardLocalizeRound?.();
}

$('brief-close').addEventListener('click', () => $('briefing').close());
$('brief-play').addEventListener('click', () => {
  const { id, isPractice, day } = pendingMission;
  const seeded = !$('brief-booster').hidden && $('brief-seed').checked;
  const giant = $('giant-prep').hidden || $('brief-giant').value === '' ? null : {
    fruit: Number($('brief-giant').value), mode: $('brief-style').value === '' ? null : Number($('brief-style').value),
    placement: $('brief-placement-label').hidden ? 'center' : $('brief-placement').value,
    exact: $('brief-exact-label').hidden || $('brief-exact').value === '' ? null : Number($('brief-exact').value)
  };
  const advantage = $('brief-trial').hidden ? null : $('brief-advantage').value;
  $('briefing').close();
  start(id, isPractice, day, seeded, giant, advantage);
});

function clearedIn(orchard) {
  const first = (orchard - 1) * 100 + 1;
  let count = 0;
  for (let id = first; id < first + 100; id++) if (progress[id]) count++;
  return count;
}

const orchardSelect = $('orchard');
for (let i = 1; i <= 100; i++) orchardSelect.add(new Option(i, i));
const levelButtons = $('levels');
$('map-fruit').replaceChildren(...nutrition.fruits.map((item, index) => new Option(item.name, index)));
for (const id of ['map-filter', 'map-fruit']) $(id).addEventListener('change', () => showOrchard(orchardShown));
function showOrchard(id) {
  orchardShown = id;
  orchardSelect.value = id;
  $('prev-orchard').disabled = id === 1;
  $('next-orchard').disabled = id === 100;
  $('map-region').textContent = regions[Math.floor((id - 1) / 10)];
  $('map-status').textContent = 'Orchard ' + id + ' · ' + clearedIn(id) + ' of 100 cleared';
  const within = levelId => Math.ceil(levelId / 100) === id;
  const stars = Object.entries(progress).filter(([levelId]) => within(Number(levelId))).reduce((total, [, rating]) => total + rating, 0);
  $('orchard-completion').textContent = 'Completion · ' + stars + ' / 300 stars · ' +
    journal.trials.filter(within).length + ' Field · ' + journal.masteryTrials.filter(within).length + ' Mastery · ' +
    supplies.expedition.routes.filter(key => within(Number(key.split(':')[1]))).length + ' side missions · ' +
    (supplies.expedition.medalOrchards[id]?.length ?? 0) + ' fruit medals earned here.';
  const first = (id - 1) * 100 + 1;
  const filter = $('map-filter').value;
  $('map-fruit').hidden = filter !== 'fruit';
  let shown = 0;
  const grid = document.createDocumentFragment();
  let path;
  const nextMystery = Array.from({ length: 100 }, (_, index) => first + index)
    .find(id => engine.isMystery(id) && !progress[id]);
  $('map-mystery').textContent = nextMystery
    ? (nextMystery > unlocked ? 'Next hidden grove at Level ' : 'Mystery Grove ready at Level ') + number(nextMystery)
    : 'All Mystery Groves explored';
  for (let current = first; current < first + 100; current++) {
    const roster = engine.levelFruitTypes(current);
    const visible = filter === 'all' ||
      (filter === 'flagged' && window.harvestDifficulty?.has(current)) ||
      (filter === 'first' && current <= unlocked && !journal.firstWins.includes(current)) ||
      (filter === 'sprint' && current <= unlocked && !supplies.timeRecords['campaign:' + current + ':sprint']) ||
      (filter === 'field' && current <= unlocked && !journal.trials.includes(current)) ||
      (filter === 'mastery' && current <= unlocked && !journal.masteryTrials.includes(current)) ||
      (filter === 'fruit' && roster.includes(Number($('map-fruit').value))) ||
      (filter === 'medal' && current <= unlocked && roster.some(color =>
        talentUnlocked(color) && (!journal.talentWins.includes(color * 2) || !journal.talentWins.includes(color * 2 + 1))));
    if (!visible) continue;
    const offset = shown++;
    if (offset % 5 === 0) {
      path = document.createElement('div');
      path.className = 'trail-row' + (Math.floor(offset / 5) % 2 ? ' reverse' : '');
      grid.append(path);
    }
    const button = document.createElement('button');
    const hiddenGrove = engine.isMystery(current);
    button.textContent = hiddenGrove && !progress[current] ? '◆ ' + (current > unlocked ? '?' : current) : current;
    if (hiddenGrove) button.classList.add('mystery-node');
    button.disabled = current > unlocked;
    if (progress[current]) button.classList.add('cleared');
    const trialEarned = journal.trials.includes(current);
    const masteryEarned = journal.masteryTrials.includes(current);
    if (masteryEarned) button.classList.add('mastery-earned');
    if (journal.firstWins.includes(current)) button.classList.add('first-win');
    if (trialEarned) button.classList.add('trial-earned');
    if (current % 10 === 0) button.classList.add('milestone');
    if (current === level.number && !practice && dailyDay === null) button.setAttribute('aria-current', 'true');
    const label = progress[current] ? ', ' + progress[current] + ' stars' : current > unlocked ? ', locked' : '';
    button.setAttribute('aria-label', 'Level ' + number(current) + (journal.firstWins.includes(current) ? ', first-attempt medal' : '') + (hiddenGrove ? ', Mystery Grove' : '') + label + (trialEarned ? ', field trial earned' : '') + (masteryEarned ? ', mastery trial earned' : ''));
    button.addEventListener('click', () => {
      $('map').close();
      previewMission(current);
    });
    path.append(button);
  }
  levelButtons.replaceChildren(grid);
  $('map-filter-summary').textContent = filter === 'all' ? '' : number(shown) + ' matching levels in this orchard.';
  const focus = Math.max(first, Math.min(first + 99, unlocked));
  const row = levelButtons.children[Math.floor((focus - first) / 5)];
  levelButtons.scrollTop = filter === 'all' && row && id === Math.ceil(unlocked / 100)
    ? Math.max(0, row.offsetTop - 45) : 0;
}

function openMap() {
  $('map').showModal();
  showOrchard(level.orchard);
  $('practice-level').value = level.number;
}

$('map-open').addEventListener('click', openMap);
$('map-close').addEventListener('click', () => $('map').close());
$('prev-orchard').addEventListener('click', () => showOrchard(orchardShown - 1));
$('next-orchard').addEventListener('click', () => showOrchard(orchardShown + 1));
orchardSelect.addEventListener('change', () => showOrchard(Number(orchardSelect.value)));
$('practice-form').addEventListener('submit', event => {
  event.preventDefault();
  const id = $('practice-level').valueAsNumber;
  if (!Number.isInteger(id) || id < 1 || id > engine.TOTAL) return;
  $('map').close();
  previewMission(id, true);
});
$('result-map').addEventListener('click', () => {
  $('result').close();
  openMap();
});
$('result-play').addEventListener('click', () => {
  $('result').close();
  resultAction();
});

const journeyDialogs = { home: 'home', map: 'map', workshop: 'workshop', brief: 'briefing', review: 'result' };
const journeyObserver = new MutationObserver(() => {
  const step = Object.keys(journeyDialogs).find(id => $(journeyDialogs[id]).open) ?? 'play';
  for (const id of [...Object.keys(journeyDialogs), 'play']) {
    const button = $('step-' + id);
    if (id === step) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  }
});
for (const id of Object.values(journeyDialogs)) journeyObserver.observe($(id), { attributeFilter: ['open'] });

function refreshSettings() {
  for (const button of document.querySelectorAll('[data-setting]')) {
    const value = button.dataset.setting === 'sound' ? supplies.sound : supplies.settings[button.dataset.setting];
    button.setAttribute('aria-pressed', String(value));
    button.querySelector('b').textContent = value ? 'On' : 'Off';
  }
  document.body.classList.toggle('show-fruit-symbols', supplies.settings.symbols);
  document.body.dataset.pace = supplies.options.pace;
  document.body.dataset.readability = supplies.options.readability;
  const androidMode = supplies.options.gameMode === 'system' ? window.OrchardDevice?.gameMode?.() : 0;
  const graphics = window.designsEconomy?.() || (window.harvestThermal?.() ?? 0) >= 3 ? 'economy' : androidMode === 3 ? 'economy' : androidMode === 2 ? 'detail' : supplies.options.graphics;
  const actualGraphics = window.lostGraphics?.(graphics) ?? graphics;
  document.body.dataset.graphics = actualGraphics;
  document.body.dataset.cosmetic = supplies.cosmetic;
  document.body.dataset.scoreFx = supplies.options.scoreFx;
  document.body.dataset.ceremony = supplies.options.ceremony;
  window.forgeAudioMode?.();
  document.body.dataset.handedness = supplies.options.handedness;
  document.body.dataset.layout = supplies.options.layout;
  window.updateOrchardLanguage?.();
  FruitArt.install(actualGraphics);
  renderLiveTrial();
  document.body.classList.toggle('effects-off', !supplies.settings.effects);
  document.body.classList.toggle('particles-off', !supplies.settings.particles);
  if (!particlesOn()) document.querySelectorAll('.orchard-spark').forEach(piece => piece.remove());
  OrchardAudio.configure({
    effects: supplies.sound, music: supplies.settings.music,
    effectsVolume: supplies.options.effectsVolume / 100, musicVolume: supplies.options.musicVolume / 100,
    ambience: window.designsEconomy?.() ? 0 : window.valleyAudio?.() ?? 0, region: Math.floor((level.orchard - 1) / 10)
  });
  $('hint').disabled = busy || finished || !supplies.settings.hints;
}

function toggleSetting(key) {
  if (key === 'sound') supplies.sound = !supplies.sound;
  else supplies.settings[key] = !supplies.settings[key];
  if(!supplies.sound||!supplies.settings.praise)window.silence24?.();
  if (key === 'hints' && !supplies.settings.hints) {
    hinted = [];
    renderBoard();
  }
  refreshSettings();
  if (key === 'symbols' || key === 'aim') renderBoard();
  if (key === 'timed') window.orchardClock?.change();
  if (key === 'hints') window.playDashboard?.point();
  renderTools();
  persistSupplies();
  if (key === 'sound' || key === 'music') {
    OrchardAudio.unlock();
    if (key === 'sound') OrchardAudio.play('pick');
  }
  if (key === 'haptics') buzz(23);
}

for (const button of document.querySelectorAll('[data-setting]')) {
  button.addEventListener('click', () => toggleSetting(button.dataset.setting));
}
for (const field of document.querySelectorAll('[data-option]')) {
  field.value = supplies.options[field.dataset.option];
  field.addEventListener('input', () => {
    supplies.options[field.dataset.option] = field.type === 'range' ? field.valueAsNumber : field.value;
    if (field.dataset.option === 'input') suppressClick = false;
    refreshSettings();
    persistSupplies();
  });
}
document.addEventListener('pointerdown', OrchardAudio.unlock, { passive: true });
document.addEventListener('keydown', OrchardAudio.unlock);

function openHome() {
  $('home-next').textContent = 'Campaign resumes at Level ' + number(unlocked) + ' · ' + number(journal.trials.length) +
    ' field trials · ' + number(journal.masteryTrials.length) + ' mastery trials.';
  const { grade } = FruitJournal.skillTrack(journal, progress);
  $('home-rank').textContent = 'Grade ' + grade.label + ' · ' + grade.name + ' · ' + giantBalance();
  $('home').showModal();
  window.orchardLocalizeRound?.();
  window.valleyHome?.();
  window.lostHome?.();
  window.marketHome?.();
  window.pearlHome?.();
  window.groveHome?.();
}

$('step-home').addEventListener('click', openHome);
$('home-close').addEventListener('click', () => $('home').close());
$('home-play').addEventListener('click', () => {
  $('home').close();
  if (finished) $('result').showModal();
  else window.orchardClock?.sync(true);
});
$('step-map').addEventListener('click', openMap);
for (const [button, action] of [
  ['home-guide', openGuide], ['home-daily', showDaily], ['home-basket', () => { showBasket(); $('basket').showModal(); }],
  ['home-brief', () => level.route ? $('home-routes').click() : weeklyWeek === null ? previewMission(level.number, practice, dailyDay, true) : $('home-expedition').click()]
]) {
  $(button).addEventListener('click', () => { $('home').close(); action(); });
}
$('result-home').addEventListener('click', () => { $('result').close(); openHome(); });
$('home-map').addEventListener('click', () => {
  $('home').close();
  openMap();
});
$('step-brief').addEventListener('click', () => level.route ? $('home-routes').click() : weeklyWeek === null ? previewMission(level.number, practice, dailyDay, true) : $('home-expedition').click());
$('step-play').addEventListener('click', () => focusCell(Math.max(0, selected)));
$('step-review').addEventListener('click', () => { if (finished) $('result').showModal(); });

let activeLesson = engine.lessons[0];
let lessonRound;
let lessonPick = -1;
let lessonHits = [];

function renderWorkshop() {
  $('workshop-progress').textContent = supplies.lessons.length + ' / ' + engine.lessons.length + ' fusions practised';
  $('workshop-help').textContent = activeLesson.tip;
  $('workshop-lessons').replaceChildren(...engine.lessons.map(lesson => {
    const button = document.createElement('button');
    button.textContent = (supplies.lessons.includes(lesson.id) ? '✓ ' : '') + lesson.name;
    button.setAttribute('aria-pressed', String(lesson === activeLesson));
    button.addEventListener('click', () => startLesson(lesson));
    return button;
  }));
  const board = $('workshop-board');
  board.replaceChildren(...lessonRound.board.map((tile, index) => {
    const isPair = lessonRound.pair.includes(index);
    const cell = document.createElement(isPair ? 'button' : 'span');
    const power = engine.power(tile);
    cell.className = 'cell';
    cell.classList.toggle('selected', index === lessonPick);
    cell.classList.toggle('charged', power !== 0);
    cell.classList.toggle('burst', power === engine.BURST);
    cell.classList.toggle('prism', power === engine.PRISM);
    cell.classList.toggle('lesson-impact', lessonHits.includes(index));
    cell.append(fruit(engine.color(tile)));
    if (isPair) {
      cell.disabled = lessonHits.length > 0;
      cell.setAttribute('aria-pressed', String(index === lessonPick));
      cell.setAttribute('aria-label', (power === engine.PRISM ? 'Prism' : power === engine.BURST ? 'Sunburst' : 'Crossbeam') + ' at column ' + (index % engine.WIDTH + 1));
      cell.addEventListener('click', () => selectLessonFruit(index));
    }
    return cell;
  }));
}

function startLesson(lesson) {
  activeLesson = lesson;
  const { state, pair } = engine.createLesson(lesson.id);
  lessonRound = { state, pair, board: state.board.slice() };
  lessonHits = [];
  lessonPick = -1;
  $('workshop-result').textContent = 'Select the two powered fruits.';
  renderWorkshop();
}

function selectLessonFruit(index) {
  if (lessonPick < 0 || lessonPick === index) {
    lessonPick = lessonPick === index ? -1 : index;
    renderWorkshop();
    $('workshop-board').children[index].focus();
    return;
  }
  const result = engine.play(lessonRound.state, lessonPick, index, true);
  OrchardAudio.play('fusion');
  lessonHits = result.frames[1].hits;
  lessonPick = -1;
  if (!supplies.lessons.includes(activeLesson.id)) {
    supplies.lessons.push(activeLesson.id);
    persistSupplies();
  }
  renderWorkshop();
  $('workshop-result').textContent = result.fusion + ' · ' + number(lessonHits.length) + ' tiles struck on the first blast.';
  $('workshop-reset').focus();
}

function openWorkshop() {
  startLesson(activeLesson);
  $('workshop').showModal();
}
$('step-workshop').addEventListener('click', openWorkshop);
$('home-workshop').addEventListener('click', () => {
  $('home').close();
  openWorkshop();
});
for (const id of ['workshop-done', 'workshop-close']) $(id).addEventListener('click', () => $('workshop').close());
$('workshop-reset').addEventListener('click', () => startLesson(activeLesson));

function duelTurn(completed) {
  const round = Math.floor(completed / 2) + 1;
  const offset = (round - 1 + completed % 2) % 2;
  return { player: offset + 1, round };
}
function startWeekly(week, division = 'rookie', duel = null, round = 1) {
  start(expedition.weeklyLevel(week + (duel ? round - 1 : 0), division), false, null, false, null, null, week, null, { division, duel, round });
}
function compareRuns(a, b) {
  return a.score - b.score || a.moves - b.moves || (a.cascade ?? 0) - (b.cascade ?? 0);
}
function storeWeeklyResult() {
  const record = supplies.expedition;
  const card = expedition.scoreCard(activeRun, record.player, record.team, record.role);
  if (!card) return false;
  if (!record.weeklyWins.includes(weeklyWeek)) record.weeklyWins.push(weeklyWeek);
  const key = card.division === 'advanced' ? 'advanced' : 'latest';
  if (record[key]?.week === card.week && compareRuns(card, record[key]) <= 0) return false;
  record[key] = card;
  return true;
}
function recordExpedition(campaign) {
  const day = FruitJournal.dayNumber();
  const record = supplies.expedition;
  const notes = [];
  if (!record.stamps.includes(day)) {
    record.stamps.push(day);
    notes.push('Daily stamp earned.');
    if (record.stamps.length % 5 === 0) {
      supplies.replant++;
      supplies.water++;
      notes.push('Five stamps earned one Replant and one +3 moves.');
    }
  }
  if (campaign && !record.chainClaims.includes(day)) {
    if (record.chainDay !== day) {
      record.chainDay = day;
      record.chainStep = 0;
    }
    if (record.chainStep < 3 && expedition.chain(day, state, review, record.chainStep)) {
      record.chainStep++;
      notes.push('Orchard chain · ' + record.chainStep + ' / 3 completed.');
      if (record.chainStep === 3) {
        record.chainClaims.push(day);
        supplies.giants++;
        notes.push('One Giant Fruit charge earned.');
      }
    }
  }
  const kind = record.orderDay === day ? record.orderKind : 'fruit';
  if (campaign && !record.orders.includes(day) && expedition.orderMet(expedition.order(day, kind), state, review)) {
    record.orders.push(day);
    supplies.harvest++;
    notes.push('Orchard Order completed. One Harvest earned.');
  }
  return notes;
}
function recordFruitBadges() {
  const notes = [];
  for (const [index, count] of state.counts.entries()) {
    const id = index * 2 + (review.talents.has(index * 2) ? 0 : 1);
    if (!review.talents.has(id) || !FruitJournal.badgeMet(index, count, state, review) ||
      !FruitJournal.awardFruitBadge(supplies, index)) continue;
    notes.push(nutrition.fruits[index].name + ' specialist badge earned. One Replant added.');
  }
  return notes;
}

const restored = savedSlot?.run ? expedition.replay(savedSlot.run) : null;
if (restored) {
  const run = savedSlot.run;
  start(run.id, run.practice, run.day, run.seed, run.giant, run.advantage, run.week, restored);
} else start(unlocked);
if (FruitJournal.awardSkill(supplies, progress).length) persistSupplies();
refreshSettings();
document.addEventListener('DOMContentLoaded', () => {
  if (!$('result').open && !window.orchardRouteLaunched) openHome();
  else if (restored && finished && $('result').open && campaignRound() && level.number < engine.TOTAL)
    window.orchardQuickNext?.(true);
}, { once: true });
