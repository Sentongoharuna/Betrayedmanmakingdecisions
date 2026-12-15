'use strict';

(() => {
  const key = profileStorage('fruit-rush-harvest-v1');
  let extras = {};
  try { extras = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
  const preferences = Object.assign({ previews: true, timeline: true, thermal: true, achievements: false, beta: false }, extras.preferences);
  const seen = new Set(extras.seen ?? []);
  const recipes = extras.recipes ?? {};
  const comebacks = new Map(extras.comebacks ?? []);
  const beta = new Map(extras.beta ?? []);
  // Keep first-play teaching screens for every route introduced since Bridge.
  const routeList = Object.keys(engine.routeModes);
  const newerRoutes = new Set(routeList.slice(routeList.indexOf('bridge')));
  let lastFailure;
  let outfit = extras.outfit ?? 'classic';
  let heat = window.OrchardDevice?.thermalStatus?.() ?? 0;
  const difficulty = new Map(window.harvestDifficultyRows ?? []);
  window.harvestDifficulty = difficulty;

  function save() {
    localStorage.setItem(key, JSON.stringify({
      preferences, seen: [...seen], outfit, recipes, comebacks: [...comebacks].slice(-60), beta: [...beta].slice(-100)
    }));
  }

  const timeline = document.createElement('p');
  timeline.className = 'harvest-timeline';
  timeline.hidden = true;
  $('board').after(timeline);
  window.harvestTimeline = route => {
    timeline.hidden = !preferences.timeline || !route;
    if (timeline.hidden) return;
    const nextRelease = 2 - route.turns % 2;
    const goal = state?.goals.find(item => item.type === 'route');
    const descriptors = {
      bridge: route.opened ? 'Bridge reconnected' : 'Bridge closed · clear the anchor',
      sluice: 'Inlet → outlet · feeds after each move',
      switchlane: 'Lane travels ' + (route.direction < 0 ? 'left' : 'right') + ' · clear the switch to reverse it',
      nursery: route.delivered ? 'Pod collected · nursery closed' : route.produced ? 'Pod ripe · clear the marked bed' : 'First pod grows after 1 move',
      lock: route.opened ? 'Recipe lock open' : (route.recipe === engine.PRISM ? 'Create a Prism' : 'Create a Crossbeam'),
      dispenser: (nutrition.fruits[route.cargo]?.name ?? 'Fruit') + ' in ' + nextRelease + (nextRelease === 1 ? ' move' : ' moves') +
        ((route.produced + 1) % 3 === 0 ? ' · Crossbeam next' : ''),
      crossgate: 'Horizontal ' + (route.axes & 1 ? '✓' : '○') + ' · Vertical ' + (route.axes & 2 ? '✓' : '○'),
      weeds: 'Vines spread in ' + (route.growth - route.turns % route.growth) + ' moves',
      medley: route.finaleShown ? 'Final orchard · stage ' + Math.min(route.stage + 1, goal?.amount ?? 3) + ' · moving lane' : 'First orchard · clear the entry gate',
      pollinate: route.objective ? 'Blossom ' + (route.stage + 1) + ' · ' + nutrition.fruits[route.objective.fruit].name : 'Pollinators delivered',
      valves: route.objective ? 'Bed ' + (route.stage + 1) + ' · valve ' + (route.valve === route.objective.direction ? 'open to bed' : 'turn the handle') : 'All beds watered',
      packing: route.objective ? 'Pack ' + route.produced + '/' + route.objective.quantity + ' ' + nutrition.fruits[route.objective.fruit].name +
        (route.nextObjective ? ' · Next ' + nutrition.fruits[route.nextObjective.fruit].name : '') : 'All orders packed',
      tide: (route.wet ? 'High tide · pockets covered' : 'Low tide · pockets open') + ' · changes in ' + (2 - route.turns % 2),
      lantern: route.objective ? 'Lantern ' + (route.stage + 1) + ' of ' + route.total + ' · clue at ' + expedition.coordinate(route.objective.cell) : 'Hidden trail lit',
      storm: 'Next gust ' + ((Math.floor((route.turns + 1) / 2) % 2 ? -1 : 1) * (route.transport?.[0] % 16 ? -1 : 1) < 0 ? 'left' : 'right'),
      relay: window.journeyPlayer?.(route.turns % 2) + '’s turn · bonus for ' + nutrition.fruits[route.players?.[route.turns % 2]]?.name,
      flutter: route.track.length + ' butterflies left · ↑ one row per swap · ' + route.escaped + ' circled back',
      glow: route.opened + '/' + route.total + ' fireflies released · clear beside the lanterns',
      honey:route.blockers.length+' honey traps · clear beside each one',
      roots:route.track.length?'Next root at '+expedition.coordinate(route.track[0])+' · follow the line':'Roots clear · finish your score',
      cache:route.opened+'/'+route.total+' crates'+(route.output?' · '+route.output+' revealed':' · uncover powers'),
      crystal:route.opened+'/'+route.total+' crystals · use fruit powers',
      blanket:route.opened+'/'+route.total+' treasures · match beside the covers',
      baskets:'Fill each fruit basket shown in Goals',
      orchid:'Twin orchids · '+route.track.length/2+' pairs left',
      guardian:'Guardian · '+(route.output||'Break the shield every third turn'),
      press:route.stage+'/8 connected pipes · '+route.opened+' drops',
      prismfall:'Hit ↻ for three drops · colours change every turn',
      cavern:'Follow the glow · '+route.track.length+' gems left',
      crown:'Pearl Cup · '+route.opened+'/'+route.total+' tiles · fill the final basket',
      monkey:route.opened+'/'+route.total+' in basket · '+route.stolen+' stolen · '+(route.guard?'Shield '+route.guard:'Hit the monkey'),
      minerals: route.total + ' mg ' + route.mineral + ' · 10 g per fruit',
      goldgate: route.stage < 2 ? 'Key ' + (route.stage + 1) + ' of 2 · ' + (route.pending.length ? expedition.coordinate(route.pending[0]) : '') :
        route.stage === 2 ? 'Both keys found · clear the lock' : 'Pass unlocked',
      reservoir: 'West ' + route.west + '/' + route.targets?.[0] + ' · East ' + route.east + '/' + route.targets?.[1] +
        ' · ' + (route.total - route.west - route.east) + ' drops left',
      scion: route.opened + '/' + route.total + ' grafts · reach the score goal',
      mulch: route.opened + '/' + route.total + ' recipes' + (route.output ? ' · Last power ' + route.output : ''),
      monsoon: 'Gust ' + ((Math.floor((route.turns + 1) / 2) % 2 ? -1 : 1) * (route.transport?.[0] % 16 ? -1 : 1) < 0 ? '←' : '→') +
        ' · Row ' + (Math.floor((route.transport?.[0] ?? 0) / 8) + 1) + ' · ' + (route.wet ? 'Drain' : 'Flood') + ' in ' + nextRelease,
      pulley: route.pods.length + ' baskets left · clear ↓ to lift the matching ↑',
      pressure: 'Bank ' + Math.min(route.stage + 1, route.total) + '/' + route.total + ' · ' + route.pending.length + ' valves left',
      graft: route.opened + '/' + route.total + ' graft sockets used',
      weighted: route.pods.length + ' baskets left · match the marked weight to lift faster',
      shelter: (route.shelters?.length ?? 0) + ' active shelters · gust ' + (route.direction < 0 ? 'left' : 'right'),
      compost: route.opened + '/' + route.total + ' compost beds converted',
      ripe: route.turns < 2 ? 'Ripens after ' + (2 - route.turns) + ' moves' : 'Ripe beds · extra points for clearing marked tiles',
      lift: route.pods.length ? route.pods.length + ' baskets climbing to the marked exits' : 'Baskets delivered to the canopy',
      trek: 'Trek board ' + Math.min(3, route.stage + 1) + '/3 · one move budget',
      teamharvest: route.kind === 'teamharvest' ? (route.output ? route.output + ' · ' : '') + window.journeyPlayer?.(route.turns % 2) + '’s turn · ' + route.players.map((color, i) =>
        nutrition.fruits[color].name + ' ' + route.partnerCounts[i] + '/' + route.targets[i]).join(' · ') : '',
      carry: route.objective ? 'Board ' + (route.stage + 1) + '/' + route.total + ' · +1 move or Crossbeam' + (route.carry ? ' · Brought ' + route.carry : '') : 'All three boards cleared'
    };
    const detail = descriptors[route.kind] ?? (route.pending.length ? route.pending.length + ' gate markers left' :
      route.pods.length ? route.pods.length + ' pods left' : route.blockers.length ? route.blockers.length + ' obstacles left' : 'Route open');
    const text = 'Move ' + route.turns + ' · ' + detail;
    if (timeline.textContent !== text) timeline.textContent = text;
  };

  function preview(kind, id, enter, force = false) {
    if (!force && (!preferences.previews || seen.has(kind) || !newerRoutes.has(kind))) return false;
    const variant = engine.routeLevel(engine.generate(id), kind);
    const route = variant.route;
    $('harvest-preview-title').textContent = engine.routeModes[kind].title;
    $('harvest-preview-copy').textContent = engine.routeModes[kind].help;
    const target = route.trigger === undefined ? '' : ' · Marker ' + expedition.coordinate(route.trigger);
    const recipe = kind === 'lock' ? ' · ' + (route.recipe === engine.PRISM ? 'Prism' : 'Crossbeam') : '';
    $('harvest-preview-goal').textContent = 'Level ' + number(id) + ' · ' + number(variant.moves) + ' moves' + target + recipe;
    const previewTiles = [...new Set([...(route.trigger === undefined ? [] : [route.trigger]), ...(route.transport ?? []), ...variant.solution[0]])];
    $('harvest-preview-fruit').replaceChildren(...previewTiles.slice(0, 5).map(tile => {
      const icon = fruit(engine.color(variant.board[tile]));
      icon.title = expedition.coordinate(tile);
      return icon;
    }));
    $('harvest-preview').showModal();
    $('harvest-preview-play').onclick = () => enterPreview(kind, enter);
    $('harvest-preview-practice').onclick = () => enterPreview(kind, () => {
      $('routes').close();
      start(id, true, null, false, null, null, null, null, { variant: kind, modifier: $('designs-modifier').value });
    });
    return true;
  }
  function enterPreview(kind, enter) {
    seen.add(kind);
    save();
    $('harvest-preview').close();
    enter();
  }
  window.harvestPreview = preview;
  const previewButton = document.createElement('button');
  previewButton.textContent = 'Preview mechanic';
  previewButton.type = 'button';
  $('route-play').before(previewButton);
  previewButton.addEventListener('click', () => {
    const id = $('route-level').valueAsNumber;
    const kind = $('route-kind').value;
    if (!Number.isInteger(id) || id < 1 || id > engine.TOTAL) return;
    preview(kind, id, () => { $('route-play').click(); }, true);
    $('harvest-preview-play').disabled = $('route-play').disabled;
  });
  $('harvest-preview').addEventListener('close', () => { $('harvest-preview-play').disabled = false; });
  $('harvest-preview-close').addEventListener('click', () => $('harvest-preview').close());

  const forecast = document.createElement('p');
  $('brief-difficulty').before(forecast);
  new MutationObserver(() => {
    const id = pendingMission?.mission?.number;
    const entry = difficulty.get(id);
    forecast.hidden = !entry || !$('briefing').open;
    if (entry) {
      const wins = entry.outcomes.filter(value => value >= 0);
      const detail = !wins.length ? 'None of the three strategies cleared' :
        wins.length === 1 ? 'Only ' + ['first legal match', 'largest cascade', 'goal-first'][entry.outcomes.findIndex(value => value >= 0)] + ' cleared' :
        'Best scripted clear had ' + Math.max(...wins) + ' moves left';
      const openings = entry.openings === undefined ? '' : ' · ' + entry.openings + ' legal opening swaps';
      const gaps = entry.bottlenecks.length ? ' · Unfinished goals in probes ' + entry.bottlenecks.join(', ') : '';
      forecast.textContent = 'Difficulty flag · ' + detail + ' · ' + wins.length + '/3 strategies cleared' + openings + gaps + '.';
    }
  }).observe($('briefing'), { attributes: true, attributeFilter: ['open'] });

  const outfits = [
    ['classic', 'Classic', 0], ['scout', 'Scout scarf', 5], ['crown', 'Harvest crown', 20], ['starlight', 'Starlight cape', 50]
  ];
  window.harvestOutfit = (ctx, ellipse) => {
    if (outfit === 'scout' || outfit === 'starlight') {
      const cloth = outfit === 'scout' ? '#ef6948' : '#5140ac';
      ellipse(5, 4, 30, 7, cloth, -.1);
      ellipse(31, 16, 7, 16, cloth, -.42);
      ellipse(28, 5, 7, 6, '#ffe29c');
    }
    if (outfit === 'crown' || outfit === 'starlight') {
      ctx.fillStyle = outfit === 'crown' ? '#ffce5e' : '#b0e4f9';
      ctx.beginPath();
      ctx.moveTo(-26, -45); ctx.lineTo(-29, -59); ctx.lineTo(-18, -53);
      ctx.lineTo(-13, -68); ctx.lineTo(-4, -55); ctx.lineTo(8, -62);
      ctx.lineTo(6, -47); ctx.closePath(); ctx.fill();
      ellipse(-12, -53, 2.5, 3, '#e66c5e');
    }
  };

  const recipeKey = () => $('forge-recipe-kind').value + ':' + $('forge-recipe-fruit').value;
  window.harvestRecipeRecord = (time, attempts, assisted) => {
    const id = recipeKey();
    const old = recipes[id];
    if (!old || Number(assisted) < Number(old.assisted) ||
        (assisted === old.assisted && (attempts < old.attempts || (attempts === old.attempts && time < old.time)))) {
      recipes[id] = { time, attempts, assisted };
      save();
    }
    window.harvestRecipeLabel();
  };
  window.harvestRecipeLabel = () => {
    const best = recipes[recipeKey()];
    $('harvest-recipe-record').textContent = best ? 'Best · ' + best.attempts + (best.attempts === 1 ? ' attempt' : ' attempts') +
      ' · ' + (best.time / 1000).toFixed(1) + ' s · ' + (best.assisted ? 'guided' : 'unassisted') : 'No recipe record yet';
  };

  window.harvestReview = won => {
    const run = activeRun;
    const id = (run.variant ?? 'campaign') + ':' + run.id;
    $('harvest-comeback').hidden = won || run.week !== null || run.day !== null;
    lastFailure = $('harvest-comeback').hidden ? null : run;
    const previous = comebacks.get(id);
    const attempts = $('harvest-comeback-score');
    attempts.hidden = !previous || run.week !== null || run.day !== null;
    if (!attempts.hidden) {
      const change = state.score - previous.score;
      attempts.textContent = 'Previous miss · ' + number(previous.score) + ' points · ' + previous.remaining + ' unfinished goals' +
        ' · This run ' + (change >= 0 ? '+' : '−') + number(Math.abs(change)) + ' points';
    }
    if (run.week === null && run.day === null && !won) {
      comebacks.delete(id);
      comebacks.set(id, { score: state.score, remaining: state.goals.filter(goal => engine.goalValue(state, goal) < goal.amount).length });
      if (comebacks.size > 60) comebacks.delete(comebacks.keys().next().value);
    }
    if (preferences.beta && !practice) {
      const row = beta.get(id) ?? { attempts: 0, clears: 0, timeouts: 0, moves: 0 };
      row.attempts++;
      row.clears += Number(won);
      row.timeouts += Number(Boolean(run.expired));
      row.moves += Math.max(0, level.moves - state.moves);
      beta.delete(id);
      beta.set(id, row);
      if (beta.size > 100) beta.delete(beta.keys().next().value);
    }
    save();
  };
  $('harvest-comeback').addEventListener('click', () => {
    if (!lastFailure) return;
    const run = { ...lastFailure, actions: [], week: null, day: null, practice: true, expired: false,
      deadline: undefined, startedAt: undefined, ghost: false };
    const opening = expedition.replay(run);
    if (!opening) return;
    $('result').close();
    start(run.id, true, null, false, null, null, null, opening, { run });
    setMessage('Comeback practice · same starting board and loadout · no timer or booster cost.');
  });

  window.harvestThermal = () => preferences.thermal ? heat : 0;
  const refreshHeat = () => {
    const current = window.OrchardDevice?.thermalStatus?.() ?? 0;
    if (current !== heat) { heat = current; refreshSettings(); }
    $('harvest-thermal-status').textContent = heat >= 3 ? 'Android reports high heat' : window.OrchardDevice?.thermalStatus ? 'Thermal status normal' : 'Android thermal status unavailable';
  };
  setInterval(() => { if (!document.hidden) refreshHeat(); }, 12000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshHeat(); });

  function selectProfile(id) {
    if (!profileBook.slots.some(slot => slot.id === id) || id === profileBook.active) return;
    persistSupplies();
    localStorage.setItem(profileKey, JSON.stringify({ ...profileBook, active: id }));
    location.reload();
  }
  function showProfile() {
    $('harvest-profile').replaceChildren(...profileBook.slots.map(slot => new Option(slot.name, slot.id)));
    $('harvest-profile').value = profileBook.active;
    $('harvest-profile-name').value = profileBook.slots.find(slot => slot.id === profileBook.active).name;
    $('harvest-profile-new').disabled = profileBook.slots.length >= 8;
  }
  $('harvest-profile').addEventListener('change', event => selectProfile(event.target.value));
  $('harvest-profile-rename').addEventListener('click', () => {
    const name = $('harvest-profile-name').value.trim();
    if (!name) return;
    profileBook.slots.find(slot => slot.id === profileBook.active).name = name;
    localStorage.setItem(profileKey, JSON.stringify(profileBook));
    showProfile();
    $('harvest-profile-status').textContent = 'Profile renamed.';
  });
  $('harvest-profile-new').addEventListener('click', () => {
    if (profileBook.slots.length >= 8) return;
    const id = 'p' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    profileBook.slots.push({ id, name: 'Player ' + (profileBook.slots.length + 1) });
    selectProfile(id);
  });

  function showOptions() {
    for (const setting of Object.keys(preferences)) $('harvest-' + setting).checked = preferences[setting];
    const clears = Object.keys(progress).length;
    const select = $('harvest-outfit');
    select.replaceChildren(...outfits.map(([id, label, threshold]) => {
      const option = new Option(label + (clears < threshold ? ' · ' + threshold + ' clears' : ''), id);
      option.disabled = clears < threshold;
      return option;
    }));
    select.value = outfit;
    $('harvest-outfit-status').textContent = number(clears) + ' campaign boards cleared';
    const achievementCount = journal.fruitBadges.length + journal.trials.length + journal.masteryTrials.length;
    $('harvest-achievements-status').textContent = preferences.achievements ? number(achievementCount) +
      ' local achievements ready. A configured Play Games service is required to sync.' :
      'Achievements stay on this profile.';
    $('harvest-beta-status').textContent = beta.size ? number(beta.size) + ' boards in the local summary.' : 'No beta play data stored.';
    $('harvest-beta-export').disabled = !beta.size;
    $('harvest-beta-reset').disabled = !beta.size;
    refreshHeat();
  }
  for (const setting of Object.keys(preferences)) {
    $('harvest-' + setting).addEventListener('change', event => {
      preferences[setting] = event.target.checked;
      save();
      showOptions();
      refreshSettings();
      window.harvestTimeline(engine.routeView(state?.route));
    });
  }
  $('harvest-outfit').addEventListener('change', event => { outfit = event.target.value; save(); });
  $('harvest-beta-reset').addEventListener('click', () => { beta.clear(); save(); showOptions(); });
  $('harvest-beta-export').addEventListener('click', () => {
    const payload = JSON.stringify({ build: '1.21', boards: Object.fromEntries(beta) }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Fruit-Rush-Beta-Summary.json';
    if (window.OrchardDevice?.shareCard) window.OrchardDevice.shareCard(payload);
    else link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $('home-harvest').addEventListener('click', () => {
    $('home').close();
    showProfile();
    showOptions();
    $('harvest-home').showModal();
  });
  for (const id of ['harvest-close', 'harvest-back']) $(id).addEventListener('click', () => closeToHome('harvest-home'));
  window.harvestTimeline(engine.routeView(state?.route));
  if (heat >= 3) refreshSettings();
})();
