'use strict';

(() => {
  const slot = profileStorage('fruit-rush-garden-v1');
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(slot)) ?? {}; } catch {}
  const prefs = saved.settings = { stereo: 'soft', interval: '10', contrast: 'off', cue: false, ...saved.settings };
  const medals = saved.medals = Array.isArray(saved.medals) ? saved.medals : [];
  function save() {
    try { localStorage.setItem(slot, JSON.stringify(saved)); } catch { setMessage('Changes apply for this session.'); }
  }
  const node = (name, text) => Object.assign(document.createElement(name), { textContent: text });
  const menu = (label, choices, value, change) => {
    const holder = node('label', label + ' ');
    const select = document.createElement('select');
    select.replaceChildren(...choices.map(([id, name]) => new Option(name, id)));
    select.value = String(value);
    if (select.selectedIndex < 0) select.selectedIndex = 0;
    select.addEventListener('change', () => change(select.value));
    holder.append(select);
    return holder;
  };
  const coord = expedition.coordinate;
  const names = nutrition.fruits.map(item => item.name);
  const controls = $('garden-controls');
  let boardKey = '';
  let currentChoice;
  function setChoice(value) {
    currentChoice = value;
    engine.choose(state, value);
  }
  window.gardenChoice = () => {
    if (!engine.choose(state, currentChoice)) return null;
    return currentChoice;
  };
  const specialties = [-1, -1];
  window.gardenBoard = () => {
    const route = state.route;
    if (!route || !['scion', 'reservoir', 'teamharvest', 'mulch'].includes(route.kind)) {
      currentChoice = undefined;
      controls.hidden = true;
      boardKey = '';
      return;
    }
    controls.hidden = false;
    for (const input of controls.querySelectorAll('select')) input.disabled = busy || finished;
    if (busy || finished) return;
    const key = [route.kind, route.turns, state.board.join(','), ...route.blockers.keys()].join('|');
    if (key === boardKey) return;
    boardKey = key;
    controls.replaceChildren();
    setChoice(null);
    if (route.kind === 'reservoir') {
      const priority = activeRun.irrigate ?? -1;
      setChoice(priority < 0 ? null : priority);
      controls.append(menu('Send two drops', [[-1, 'Balance both beds'], [0, 'West first · Crossbeam'], [1, 'East first · Sunburst']], priority, value => {
        activeRun.irrigate = Number(value);
        setChoice(value === '-1' ? null : Number(value));
        persistSupplies();
      }));
    }
    if (route.kind === 'scion') {
      const choices = [];
      for (const [index, cell] of [...route.blockers.keys()].entries()) {
        const nearby = [cell - 8, cell + 8, cell - 1, cell + 1].filter(other =>
          other >= 0 && other < 64 && engine.adjacent(cell, other));
        const previous = activeRun.scions?.[cell];
        choices.push(nearby.includes(previous) ? previous : nearby[0]);
        const picture = fruit(engine.color(state.board[choices[index]]));
        const label = menu('✧ ' + coord(cell), nearby.map(other =>
          [other, names[engine.color(state.board[other])] + ' · ' + coord(other)]), choices[index], value => {
          choices[index] = Number(value);
          picture.dataset.color = engine.color(state.board[value]);
          activeRun.scions = Object.fromEntries([...route.blockers.keys()].map((id, i) => [id, choices[i]]));
          setChoice(choices.slice());
          persistSupplies();
        });
        label.prepend(picture);
        controls.append(label);
      }
      if (choices.length) setChoice(choices.slice());
      else controls.append('All sockets grafted · finish your score target.');
    }
    if (route.kind === 'mulch') {
      for (const cell of route.blockers.keys()) {
        const a = engine.color(state.board[cell]), b = engine.color(state.board[cell ^ 1]);
        const power = engine.compostPower(a, b);
        const label = node('span', ' ' + coord(cell) + ' + ' + coord(cell ^ 1) + ' → ' +
          (power === engine.PRISM ? 'Prism' : power === engine.BURST ? 'Sunburst' : 'Crossbeam'));
        label.prepend(fruit(a), fruit(b));
        controls.append(label);
      }
      if (!route.blockers.size) controls.append('Beds cleared · use your powers to score.');
      else controls.append(node('small', 'Recipes use the pair at the moment of clearing.'));
    }
    if (route.kind === 'teamharvest') {
      const turn = route.turns % 2;
      const apply = () => setChoice(specialties[turn] < 0 ? null : specialties[turn]);
      for (const [player, id] of route.players.entries()) {
        const talents = nutrition.talents[id].modes;
        const label = menu((player === turn ? '▶ ' : '') + window.journeyPlayer(player),
          [[-1, 'Classic'], ...talents.map((mode, i) => [i, mode.name])], specialties[player], value => {
            specialties[player] = Number(value);
            activeRun.specialties = specialties.slice();
            apply();
            persistSupplies();
          });
        label.prepend(fruit(id));
        label.title = talents.map(mode => mode.name + ' · ' + mode.help).join('\n');
        controls.append(label);
      }
      apply();
      controls.append(node('small', 'Match your target fruit on the opening hit to fire its chosen power.'));
    }
  };

  // Three separate timed levels retain their own rewards and checkpointed runs.
  const itinerary = ['pressure', 'shelter', 'compost'];
  const stories = [
    ['grove', 'scion', 'The lost nursery', 'A cutting survived the hillside storm. Choose which branch will carry the nursery’s first harvest.', 'The grafts took root. The nursery is alive again.'],
    ['marsh', 'monsoon', 'The ferry crossing', 'The river has swallowed the ferry path. Follow the wind and tide to guide the harvest across.', 'The ferry reaches the village with the harvest intact.']
  ];
  const prizes = [['none', 'Choose a decoration'], ['lantern', 'Golden lanterns'], ['flowers', 'Wildflowers'], ['kite', 'Orchard kite']];
  const decorations = { lantern: '🏮', flowers: '🌼', kite: '🪁' };
  let unlockedSets = [];
  function decorate() {
    document.querySelectorAll('.design-scenery').forEach((holder, side) => {
      holder.replaceChildren();
      for (const index of unlockedSets) {
        const prize = prefs['ornament' + index];
        if (!Object.hasOwn(decorations, prize)) continue;
        const item = node('span', decorations[prize]);
        item.style.left = (7 + index * 23) + '%';
        item.style.bottom = (prize === 'flowers' ? 2 : 36 + ((index + side) % 2) * 20) + '%';
        holder.append(item);
      }
    });
  }
  window.gardenPrize = (holder, index) => {
    const field = 'ornament' + index;
    holder.append(menu('Set prize', prizes, prefs[field] ?? 'none', value => {
      prefs[field] = value;
      save();
      decorate();
    }));
  };
  function trip() {
    const [id, step] = String(prefs.trip ?? '').split('-').map(Number);
    return id >= 1 && id <= unlocked && Number.isInteger(id) && [0,1,2].includes(step) ? [id, step] : [unlocked, 0];
  }
  function launch(id, variant, tags) {
    $('valley-home').close();
    $('result').close();
    start(id, false, null, false, null, null, null, null, { variant });
    Object.assign(activeRun, tags);
    persistSupplies();
  }
  function inTrip(id, step) {
    return !finished && !practice && activeRun.id === id && activeRun.gardenStep === step && activeRun.variant === itinerary[step];
  }
  function travel() {
    const [id, step] = trip();
    if (inTrip(id, step)) { $('valley-home').close(); return; }
    prefs.trip = id + '-' + step;
    save();
    launch(id, itinerary[step], { gardenStep: step });
  }
  $('garden-trip').onclick = travel;
  window.gardenTrail = (restored, have, sets) => {
    unlockedSets = sets.flatMap(([, needs], index) => needs.every(stamp => have.has(stamp)) ? [index] : []);
    decorate();
    const [id, step] = trip();
    $('garden-itinerary').textContent = 'Level ' + id + ' · ' + itinerary.map((kind, i) =>
      (i < step ? '✓ ' : i === step ? '▶ ' : '') + engine.routeModes[kind].title).join(' → ') +
      (medals.includes('trip') ? ' · Journey medal earned' : '');
    $('garden-trip').textContent = (inTrip(id, step) ? 'Resume' : 'Play') + ' stage ' + (step + 1) + ' of 3';
    $('garden-chapters').replaceChildren(...stories.map(([place, variant, name, intro, ending]) => {
      const box = document.createElement('section');
      const open = restored.includes(place);
      const cleared = medals.includes(place);
      box.append(node('h3', name), node('p', open ? cleared ? ending : intro :
        'Restore the ' + (place === 'grove' ? 'hillside' : 'riverside') + ' grove to open this path.'));
      if (open) {
        const button = node('button', (cleared ? 'Replay ' : 'Enter ') + engine.routeModes[variant].title);
        button.onclick = () => launch(unlocked, variant, { gardenStory: place });
        box.append(button);
      }
      return box;
    }));
  };
  window.gardenRound = () => {
    boardKey = '';
    for (const p of [0, 1]) specialties[p] = [0, 1].includes(activeRun.specialties?.[p]) ? activeRun.specialties[p] : -1;
    window.gardenBoard();
    stopScan();
  };
  function drill(run, index) {
    const next = { id: run.id, variant: run.variant, day: run.day, week: null, actions: [], practice: true, focusGoal: index };
    const round = expedition.replay(next);
    if (!round) return;
    $('result').close();
    start(next.id, true, next.day, false, null, null, null, round, { run: next });
    setMessage('Focus drill · ' + goalPresentation(state.goals[0]).name + ' · ' + state.moves + ' moves · no timer.');
  }
  window.gardenRetry = () => {
    const run = activeRun;
    if (run.focusGoal !== undefined) drill(run, run.focusGoal);
    else if (practice) return false;
    else if (run.gardenStep !== undefined && itinerary[run.gardenStep] === run.variant) launch(run.id, run.variant, { gardenStep: run.gardenStep });
    else if (run.gardenStory) launch(run.id, run.variant, { gardenStory: run.gardenStory });
    else return false;
    return true;
  };
  window.gardenCompare = (splits, previous) => {
    const summary = $('garden-splits');
    summary.hidden = true;
    if (!activeRun.variant || !Array.isArray(splits)) return;
    const rows = splits.flatMap((split, i) => {
      if (!Number.isFinite(split?.elapsed)) return [];
      const prior = previous?.[i]?.elapsed;
      const delta = split.elapsed - prior;
      const difference = Number.isFinite(prior) ? ' · ' + (delta === 0 ? 'tied' :
        (Math.abs(delta) / 1000).toFixed(2) + ' s ' + (delta < 0 ? 'ahead' : 'behind')) : ' · first timed split';
      return [node('li', 'Action ' + (i + 1) + ' · ' + (split.elapsed / 1000).toFixed(2) + ' s' + difference)];
    });
    summary.querySelector('ol').replaceChildren(...rows);
    summary.hidden = !rows.length;
  };
  window.gardenReview = won => {
    const panel = $('garden-review'), outcome = $('garden-outcome'), next = $('garden-next');
    outcome.textContent = '';
    next.hidden = true;
    next.onclick = null;
    const run = activeRun;
    if (!won) {
      const missed = state.goals.map((goal, index) => ({ goal, index, left: goal.amount - engine.goalValue(state, goal) }))
        .filter(item => item.left > 0).sort((a, b) => b.left / b.goal.amount - a.left / a.goal.amount)[0];
      if (missed) {
        const goalName = goalPresentation(missed.goal).name;
        outcome.textContent = goalName + ' · ' + number(missed.left) + ' short. Practise this target on its own.';
        next.hidden = false;
        next.textContent = 'Focus drill · ' + goalName;
        next.onclick = () => drill(run, run.focusGoal ?? missed.index);
      }
    } else if (!practice) {
      const chapter = stories.find(([place, kind]) => place === run.gardenStory && kind === run.variant);
      if (chapter) {
        if (!medals.includes(chapter[0])) medals.push(chapter[0]);
        outcome.textContent = chapter[4];
        save();
      }
      const step = run.gardenStep;
      if (Number.isInteger(step) && itinerary[step] === run.variant && prefs.trip === run.id + '-' + step) {
        if (step < 2) {
          prefs.trip = run.id + '-' + (step + 1);
          outcome.textContent = 'Expedition checkpoint ' + (step + 1) + ' saved.';
          next.hidden = false;
          next.textContent = 'Continue to ' + engine.routeModes[itinerary[step + 1]].title;
          next.onclick = travel;
        } else {
          delete prefs.trip;
          if (!medals.includes('trip')) medals.push('trip');
          outcome.textContent = 'All three stages cleared · Rain Gardens medal earned!';
        }
        save();
      }
    }
    panel.hidden = !outcome.textContent && $('garden-splits').hidden;
  };

  // Scanning cycles through rows, occupied cells in the chosen row, then neighbours.
  let scanLoop = 0, phase = 0, choices = [], cursor = -1;
  const scanButton = $('garden-scan'), pickButton = $('garden-select');
  function clearScan() {
    for (const cell of cells) cell.classList.remove('garden-focus');
  }
  function stopScan() {
    clearInterval(scanLoop);
    scanLoop = 0;
    clearScan();
    scanButton.textContent = 'Start scanning';
    pickButton.hidden = true;
  }
  window.gardenPan = hits => {
    if (!hits?.length || prefs.stereo === 'mono') return 0;
    const centre = hits.reduce((sum, id) => sum + id % 8, 0) / hits.length;
    return (centre / 3.5 - 1) * (prefs.stereo === 'wide' ? .93 : .47);
  };
  function tick() {
    clearScan();
    if (busy || finished || document.hidden || document.querySelector('dialog[open]') || !choices.length ||
        $('designs-switch').hidden) return stopScan();
    cursor = (cursor + 1) % choices.length;
    const group = choices[cursor];
    for (const id of group) cells[id].classList.add('garden-focus');
    pickButton.textContent = !phase ? 'Choose row ' + (Math.floor(group[0] / 8) + 1) :
      (phase === 1 ? 'Choose ' : 'Swap with ') + names[engine.color(state.board[group[0]])] + ' ' + coord(group[0]);
    if (prefs.cue) OrchardAudio.play('tick', { pan: window.gardenPan(group) });
  }
  function startScan(step, groups) {
    clearInterval(scanLoop);
    phase = step;
    choices = groups.filter(group => group.length);
    cursor = -1;
    pickButton.hidden = false;
    scanButton.textContent = 'Stop scanning';
    scanLoop = setInterval(tick, 100 * Number(prefs.interval));
    tick();
    if (scanLoop) pickButton.focus({ preventScroll: true });
  }
  scanButton.onclick = () => {
    if (scanLoop || busy || finished) return stopScan();
    startScan(0, Array.from({ length: 8 }, (_, row) => cells.flatMap((cell, i) =>
      Math.floor(i / 8) === row && !cell.disabled ? [i] : [])));
  };
  pickButton.onclick = () => {
    if (!scanLoop || busy || finished) return stopScan();
    const group = choices[cursor];
    if (phase === 0) return startScan(1, group.map(i => [i]));
    if (phase === 1) {
      $('designs-from').value = group[0];
      $('designs-from').dispatchEvent(new Event('change'));
      return startScan(2, [...$('designs-to').options].map(o => [Number(o.value)]));
    }
    $('designs-to').value = group[0];
    stopScan();
    $('designs-swap').click();
    scanButton.focus({ preventScroll: true });
  };
  document.addEventListener('visibilitychange', stopScan);
  document.addEventListener('keydown', event => {
    if (scanLoop && event.key === 'Escape') stopScan();
  });
  for (const field of ['interval', 'cue', 'contrast', 'stereo']) {
    const input = $('garden-' + field);
    if (field === 'cue') input.checked = prefs.cue === true;
    else {
      input.value = String(prefs[field]);
      if (input.selectedIndex < 0) input.selectedIndex = 0;
      prefs[field] = input.value;
    }
    input.addEventListener('change', () => {
      prefs[field] = field === 'cue' ? input.checked : input.value;
      document.body.dataset.gardenContrast = prefs.contrast;
      save();
    });
  }
  document.body.dataset.gardenContrast = prefs.contrast;

  // Source records follow FruitGuide order and the raw edible-portion basis.
  const records = [167762,169910,173044,169949,171711,169928,167765,174683,169124,169108,174687,173944,169926,171705,169097];
  window.gardenSource = index => {
    const link = node('a', 'USDA ' + records[index]);
    link.href = 'https://fdc.nal.usda.gov/food-details/' + records[index] + '/nutrients';
    link.rel = 'noopener noreferrer';
    return link;
  };
  window.gardenRank = grams => {
    const group = $('garden-sort').value;
    const mineral = nutrition.minerals[group];
    const measure = nutrition.groups[group] ?? { unit: 'mg' };
    const ranked = nutrition.fruits.map((item, i) => ({ ...item, i, amount: mineral?.[i] ?? item.amount })).filter(item => mineral || item.group === group)
      .sort((a, b) => b.amount - a.amount);
    $('garden-ranked').replaceChildren(...ranked.map(item => {
      const row = node('li', item.name + ' · ' + number(Math.round(item.amount * grams) / 100) + ' ' + measure.unit + ' · ');
      row.prepend(fruit(item.i));
      row.append(window.gardenSource(item.i));
      return row;
    }));
  };

  function features(snapshot) {
    const data = new Map();
    const supplies = snapshot.supplies;
    function fields(title, values) {
      for (const [name, value] of Object.entries(values ?? {})) {
        if (typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string')
          data.set(title + ' · ' + name, String(value).slice(0, 60));
      }
    }
    fields('Play', supplies.settings);
    fields('Controls', supplies.options);
    fields('Sound', { effects: supplies.sound });
    fields('Time', supplies.timeRecords);
    fields('Best score', supplies.journal?.scores);
    for (const name of ['stamps', 'routes']) {
      const items = supplies.expedition?.[name];
      if (Array.isArray(items)) for (const id of items) {
        if (typeof id === 'number' || typeof id === 'string') data.set('Expedition · ' + name + ' ' + id, 'earned');
      }
    }
    for (const [name, group] of Object.entries(snapshot.extras ?? {})) {
      fields(name, group.settings);
      fields(name, group.patterns);
      for (const k of ['stamps', 'medals', 'restored', 'treasures', 'weekly']) for (const item of group[k] ?? [])
        data.set(k + ' · ' + (engine.routeModes[item]?.title ?? item), 'earned');
      for (const [id, record] of Object.entries(group.records ?? {}))
        data.set(name + ' · ' + id, (record.time / 1000).toFixed(3) + ' s · ' + record.score);
    }
    return data;
  }
  window.gardenBackup = (current, incoming) => {
    window.lostRecover?.(current, incoming);
    const before = features(current);
    const host = $('garden-merge');
    host.replaceChildren();
    for (const merge of [true, false]) {
      const box = document.createElement('details');
      try {
        const after = features(merge ? expedition.mergeSave(current, incoming) : incoming);
        const changes = [];
        for (const field of new Set([...before.keys(), ...after.keys()])) {
          if (before.get(field) !== after.get(field)) changes.push(field + ' · ' + (before.get(field) ?? 'new') +
            ' → ' + (after.get(field) ?? (merge ? 'removed' : 'default')));
        }
        box.append(node('summary', (merge ? 'Merge' : 'Replace') + ' · ' + changes.length + ' changes'));
        box.append(node('p', merge ? 'Keeps current boosters, board and existing preferences.' :
          'Uses the selected progress, boosters and board. Existing add-ons absent from the file stay on this device.'));
        const list = document.createElement('ul');
        for (const change of changes) list.append(node('li', change));
        box.append(list);
      } catch { box.append(node('summary', 'Could not compare this backup')); }
      host.append(box);
    }
  };

  function deviceCheck() {
    const replay = expedition.replay(activeRun);
    const matches = replay && replay.state.board.join() === state.board.join() &&
      replay.state.score === state.score && replay.state.moves === state.moves;
    const rect = board.getBoundingClientRect();
    const book = document.body.dataset.journeyLayout === 'book' || document.body.classList.contains('garden-auto-book');
    const display = book && innerWidth >= 560 ? 'Book' : document.body.dataset.journeyLayout === 'tabletop' ||
      document.body.classList.contains('design-auto-tabletop') ? 'Tabletop' : 'Standard';
    const fits = rect.width > 0 && rect.left >= -1 && rect.right <= innerWidth + 1 &&
      (display !== 'Book' || rect.right <= innerWidth / 2 + 1);
    const device = window.OrchardDevice?.lowMemoryDevice ? window.OrchardDevice.lowMemoryDevice() ?
      'Android low RAM' : 'Android standard RAM' : 'Browser';
    $('garden-check-result').textContent = device + ' · ' + display + ' · ' + innerWidth + ' × ' + innerHeight +
      ' · board ' + (fits ? 'fits' : 'needs space') + ' · replay ' + (matches ? 'matches' : 'differs') +
      ' · ' + document.body.dataset.graphics + ' graphics';
  }
  $('garden-check').onclick = deviceCheck;
  window.addEventListener('resize', () => { if ($('garden-check-result').textContent) deviceCheck(); });
  window.gardenRound();
})();

window.gardenJuice = frame => {
  const layer = $('effects');
  if (!layer.animate || layer.querySelectorAll('.garden-droplet').length > 20) return;
  const box = layer.getBoundingClientRect();
  for (const id of frame.removed.filter(i => [6, 7, 8].includes(engine.color(frame.board[i]))).slice(0, 4)) {
    const kind = engine.color(frame.board[id]);
    const tile = cells[id].getBoundingClientRect();
    for (let j = -1; j <= 1; j++) {
      const particle = document.createElement('i');
      particle.className = 'garden-droplet ' + (kind === 6 ? 'rind' : kind === 8 ? 'leaf' : 'grape');
      particle.style.left = tile.left - box.left + tile.width * .4 + 'px';
      particle.style.top = tile.top - box.top + tile.height * .36 + 'px';
      particle.style.setProperty('--drop', '#a8da54');
      layer.append(particle);
      const x = tile.width * (j * .61 + .05);
      const y = tile.height * (kind === 8 ? 1.1 : kind === 7 ? .7 : .46) * (j ? 1 : 1.35);
      const path = [
        { transform: 'scale(.35)' },
        { transform: 'translate(' + x * .7 + 'px,' + -y + 'px) rotate(' + j * 38 + 'deg)', offset: .42 },
        { transform: 'translate(' + x * 1.6 + 'px,' + tile.height * .69 + 'px) scale(.55) rotate(' + j * 128 + 'deg)', opacity: 0 }
      ];
      particle.animate(path, { duration: 380 * pace(), easing: 'ease-out' }).finished.catch(() => {}).finally(() => particle.remove());
    }
  }
};
