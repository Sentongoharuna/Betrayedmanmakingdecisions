'use strict';

(() => {
  const key = profileStorage('fruit-rush-highlands-v1');
  let data = {};
  try { data = JSON.parse(localStorage.getItem(key)) ?? {}; } catch {}
  data.settings = { flash: false, magnifier: false, ambience: 0, serving: '100', ...data.settings };
  data.restored ??= [];
  data.records ??= {};
  data.stamps ??= [];
  const prefs = data.settings;
  const portions = [
    [152, '1 cup, halves'], [165, '1 cup, pieces'], [55, '1 fruit'], [66, '1 fruit'],
    [148, '1 cup'], [150, '1 medium fruit'], [152, '1 cup, diced'],
    [151, '1 cup'], [165, '1 cup, chunks'], [18, '1 fruit'], [165, '1 cup, sliced'],
    [118, '1 medium banana'], [145, '1 cup, pieces'], [50, '50 g slice'], [131, '1 medium orange']
  ];
  let selections = [];
  let lastMagnifier = '';
  const today = () => FruitJournal.dayNumber();
  const dailyLevel = () => (today() * 131 + 73) % engine.TOTAL + 1;
  const storyRoutes = { grove: 'ripe', marsh: 'lift' };
  const storyTitles = { grove: 'Hillside grove', marsh: 'Riverside grove' };

  function save() {
    try { localStorage.setItem(key, JSON.stringify(data)); } catch {}
  }

  function reportSettings() {
    document.body.classList.toggle('valley-lowflash', prefs.flash);
    $('valley-lowflash').checked = prefs.flash;
    $('valley-zoomboard').checked = prefs.magnifier;
    $('valley-ambience').value = prefs.ambience;
    window.valleyTools();
    refreshSettings();
  }

  window.valleyAudio = () => prefs.ambience / 100;
  for (const [id, name] of [['lowflash', 'flash'], ['zoomboard', 'magnifier'], ['ambience', 'ambience']]) {
    $('valley-' + id).addEventListener('input', event => {
      prefs[name] = event.target.type === 'range' ? event.target.valueAsNumber : event.target.checked;
      save();
      reportSettings();
    });
  }
  $('home-harvest').addEventListener('click', reportSettings);

  function renderDraft() {
    const packet = engine.seedPackets[$('valley-draft').value];
    const current = engine.generate(unlocked);
    $('valley-draft-note').textContent = 'Level ' + unlocked + ' · ' +
      packet.slice(0, current.colors).map(id => nutrition.fruits[id].name).join(', ');
  }

  function renderTrail() {
    window.designsTrail?.(data.restored, data.stamps);
    const completed = data.restored.map(id => storyTitles[id]).filter(Boolean);
    $('valley-story').textContent = completed.length ? 'Restored · ' + completed.join(' and ') :
      'Wind damaged both groves. Choose which one to restore first.';
    for (const branch of Object.keys(storyRoutes)) $('valley-' + branch).disabled = data.restored.includes(branch);
    const active = activeRun?.valleyTrek === today() && !finished;
    $('valley-trek').textContent = active ? 'Continue today’s trek' : 'Play today’s trek';
    $('valley-trek-status').textContent = data.lastTrek === today() ? 'Today’s trek cleared. You can play it again.' :
      'Three boards · a shared move budget · saved checkpoints after each swap.';
    renderDraft();
    const stamps = new Map(data.stamps.map(id => [id, id.startsWith('fruit:') ? nutrition.fruits[Number(id.split(':')[1])]?.name :
      id === 'daily-trek' ? 'Daily Trek' : engine.routeModes[id]?.title]));
    $('valley-album').replaceChildren(...[...stamps].filter(([, label]) => label).map(([id, label]) => {
      const badge = document.createElement('span');
      badge.className = 'valley-stamp';
      if (id.startsWith('fruit:')) badge.append(fruit(Number(id.split(':')[1])));
      badge.append(label);
      return badge;
    }));
    if (!stamps.size) $('valley-album').textContent = 'Clear routes and collect fruit badges to earn stamps.';
  }

  function returnFromTrail() { $('valley-home').close(); openHome(); }

  $('valley-open').addEventListener('click', () => {
    $('home').close();
    renderTrail();
    $('valley-home').showModal();
  });
  for (const id of ['close', 'return']) $('valley-home-' + id).addEventListener('click', returnFromTrail);
  $('valley-draft').addEventListener('change', renderDraft);
  $('valley-draft-play').addEventListener('click', () => {
    $('valley-home').close();
    start(unlocked, false, null, false, null, null, null, null, { variant: $('valley-draft').value });
  });
  for (const branch of Object.keys(storyRoutes)) {
    $('valley-' + branch).addEventListener('click', () => {
      $('valley-home').close();
      start(unlocked, false, null, false, null, null, null, null, { variant: storyRoutes[branch] });
      activeRun.valleyStory = branch;
      persistSupplies();
    });
  }
  $('valley-trek').addEventListener('click', () => {
    $('valley-home').close();
    if (activeRun?.valleyTrek === today() && !finished) return;
    start(dailyLevel(), false, null, false, null, null, null, null, { variant: 'trek' });
    activeRun.valleyTrek = today();
    persistSupplies();
  });

  const routeKey = (id, variant) => variant + ':' + id;
  const ghost = $('valley-ghost-live');
  function updateGhost(run, round) {
    const target = data.records[routeKey(run.id, run.variant)];
    if (!target || !run.valleyGhost) { ghost.hidden = true; return; }
    const stage = round.route?.stage ?? 0;
    const sample = target.splits[Math.min(run.actions.length - 1, target.splits.length - 1)];
    ghost.hidden = false;
    if (!sample) { ghost.textContent = 'Route ghost ready · best clear ' + (target.time / 1000).toFixed(1) + ' s'; return; }
    const delta = round.score - sample.score;
    ghost.textContent = 'Route ghost · ' + (delta >= 0 ? '+' : '−') + number(Math.abs(delta)) + ' points · stage ' +
      (stage + 1) + ' versus ' + (sample.stage + 1) + ' at action ' + run.actions.length;
  }

  window.valleyRound = () => {
    if (!activeRun) return;
    activeRun.valleyBorn ??= Date.now();
    activeRun.valleySplits ??= [];
    window.valleySplit(false);
  };
  window.valleySplit = (record = true) => {
    if (!activeRun?.variant) { ghost.hidden = true; return; }
    if (record && activeRun.actions.length) {
      activeRun.valleySplits ??= [];
      activeRun.valleySplits[activeRun.actions.length - 1] = { score: state.score, stage: state.route.stage,
        elapsed: Math.max(1, Date.now() - activeRun.valleyBorn) };
    }
    updateGhost(activeRun, state);
  };
  window.valleyReview = won => {
    window.gardenCompare?.(activeRun.valleySplits, data.records[routeKey(activeRun.id, activeRun.variant)]?.splits);
    if (!won || practice) return;
    const stamps = new Set(data.stamps);
    for (const id of journal.fruitBadges) stamps.add('fruit:' + id);
    if (activeRun.variant) {
      stamps.add(activeRun.variant);
      if (activeRun.valleyTrek === today()) { data.lastTrek = today(); stamps.add('daily-trek'); }
      if (Object.hasOwn(storyRoutes, activeRun.valleyStory) && !data.restored.includes(activeRun.valleyStory)) {
        data.restored.push(activeRun.valleyStory);
      }
      const key = routeKey(activeRun.id, activeRun.variant);
      const time = Date.now() - activeRun.valleyBorn;
      const previous = data.records[key];
      if (time > 0 && (!previous || time < previous.time) && activeRun.valleySplits?.some(Boolean)) {
        delete data.records[key];
        data.records[key] = { time, splits: activeRun.valleySplits.slice(0, 70) };
        const keys = Object.keys(data.records);
        if (keys.length > 80) delete data.records[keys[0]];
      }
    }
    data.stamps = [...stamps];
    save();
  };

  const routeKind = $('route-kind');
  const routeId = () => $('route-level').valueAsNumber;
  function routeEnabled() {
    return Object.hasOwn(engine.routeModes, routeKind.value) && Number.isInteger(routeId()) && routeId() >= 1 && routeId() <= engine.TOTAL;
  }
  function updateRouteTools() {
    $('valley-race').hidden = !routeEnabled() || !data.records[routeKey(routeId(), routeKind.value)];
    $('valley-pin').disabled = !routeEnabled() || !window.OrchardDevice?.pinRoute;
  }
  routeKind.addEventListener('change', updateRouteTools);
  $('route-level').addEventListener('input', updateRouteTools);
  new MutationObserver(updateRouteTools).observe($('routes'), { attributes: true, attributeFilter: ['open'] });
  $('valley-race').addEventListener('click', () => {
    const id = routeId();
    const kind = routeKind.value;
    if (!routeEnabled()) return;
    $('routes').close();
    start(id, true, null, false, null, null, null, null, { variant: kind });
    activeRun.valleyGhost = true;
    window.valleySplit(false);
    persistSupplies();
  });
  $('valley-pin').addEventListener('click', () => {
    if (!routeEnabled()) return;
    window.OrchardDevice?.pinRoute?.(profileBook.active, routeKind.value, routeId());
  });
  window.valleyPinStatus = message => { $('valley-pin-status').textContent = message; };

  const originalShortcut = window.orchardShortcut;
  function openShortcut(action) {
    const route = /^route:(main|p[0-9a-z-]{1,32}):([a-z]+):([1-9]\d{0,4})$/.exec(action);
    if (!route) { originalShortcut?.(action); return; }
    const [, profile, variant, id] = route;
    if (!Object.hasOwn(engine.routeModes, variant) || Number(id) > engine.TOTAL) return;
    if (profile !== profileBook.active) {
      if (!profileBook.slots.some(slot => slot.id === profile)) return;
      persistSupplies();
      sessionStorage.setItem('fruit-rush-route-shortcut', action);
      localStorage.setItem(profileKey, JSON.stringify({ ...profileBook, active: profile }));
      location.reload();
      return;
    }
    window.orchardRouteLaunched = true;
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    start(Number(id), true, null, false, null, null, null, null, { variant });
  }
  window.orchardShortcut = openShortcut;

  function smallBoard(container, values, hits = []) {
    const selected = new Set(hits);
    container.replaceChildren(...values.map((tile, index) => {
      const cell = document.createElement('span');
      cell.className = 'cell' + (selected.has(index) ? ' fusion-target' : '');
      if (engine.color(tile) >= 0) cell.append(fruit(engine.color(tile)));
      return cell;
    }));
  }

  function renderPower() {
    const pair = selections[Number($('valley-power-choice').value)];
    if (!pair) return;
    const copy = engine.cloneState(state);
    const report = engine.play(copy, ...pair, true);
    const hits = [...new Set(report.frames.flatMap(frame => frame.hits))];
    smallBoard($('valley-power-board'), state.board, hits);
    const terrain = [state.crates.size - copy.crates.size, state.frost.size - copy.frost.size, state.nectar.size - copy.nectar.size];
    const route = state.route;
    const change = route?.kind === 'tide' ? ((copy.route.wet !== route.wet) ? ' · tide changes' : ' · tide holds') :
      route?.kind === 'storm' ? ' · gust ' + (copy.route.direction < 0 ? 'left' : 'right') : '';
    $('valley-power-info').textContent = hits.length + ' tiles struck · ' + terrain[0] + ' crates · ' + terrain[1] +
      ' frost tiles · ' + terrain[2] + ' nectar collected' + change;
  }

  $('valley-power').addEventListener('click', () => {
    if (busy || finished) return;
    selections = engine.legalMoves(state.board).filter(pair => pair.some(cell => engine.power(state.board[cell])));
    if (!selections.length) { setMessage('No charged swap is available on this board.'); return; }
    $('valley-power-choice').replaceChildren(...selections.map((pair, i) => new Option(pair.map(expedition.coordinate).join(' ↔ '), i)));
    renderPower();
    $('valley-power-dialog').showModal();
  });
  $('valley-power-choice').addEventListener('change', renderPower);
  $('valley-power-close').addEventListener('click', () => $('valley-power-dialog').close());
  $('valley-branch').addEventListener('click', () => window.valleyReplayFork?.());

  window.valleyTools = () => {
    if (!state) return;
    const button = $('valley-power');
    button.hidden = !state.board.some(tile => engine.power(tile));
    button.disabled = finished || busy;
    const holder = $('valley-magnifier');
    holder.hidden = !prefs.magnifier;
    if (!prefs.magnifier) return;
    const index = selected >= 0 ? selected : Number(document.activeElement?.dataset.index ?? 0);
    const neighbours = [index - 1, index, index + 1].filter(cell =>
      cell >= 0 && cell < engine.CELLS && (cell === index || engine.adjacent(index, cell)));
    const picture = neighbours.map(cell => cell + ':' + state.board[cell]).join(',');
    if (picture === lastMagnifier) return;
    lastMagnifier = picture;
    holder.replaceChildren(...neighbours.map(cell => {
      const item = document.createElement('div');
      const label = document.createElement('span');
      const id = engine.color(state.board[cell]);
      if (id >= 0) item.append(fruit(id));
      label.textContent = (cell === index ? 'Focus · ' : '') + (nutrition.fruits[id]?.name ?? 'Gap') + ' ' + expedition.coordinate(cell);
      item.append(label);
      return item;
    }));
  };
  board.addEventListener('focusin', () => window.valleyTools());

  function inspect() {
    const id = Number($('valley-inspect-fruit').value);
    const whole = fruit(id);
    const image = document.createElement('img');
    image.alt = nutrition.fruits[id].name + ' cross-section illustration';
    const section = FruitArt.section(id);
    if (section) image.src = section;
    const label = text => Object.assign(document.createElement('figcaption'), { textContent: text });
    $('valley-whole').replaceChildren(whole, label('Whole fruit'));
    $('valley-section').replaceChildren(image, label('Cutaway'));
  }
  $('valley-inspect-fruit').replaceChildren(...nutrition.fruits.map((item, i) => new Option(item.name, i)));
  $('valley-inspect-fruit').addEventListener('change', inspect);
  $('valley-inspect-zoom').addEventListener('input', event => $('valley-fruit-images').style.setProperty('--detail-zoom', event.target.value));
  $('valley-inspect').addEventListener('click', () => { inspect(); $('valley-inspect-dialog').showModal(); });
  $('valley-inspect-close').addEventListener('click', () => $('valley-inspect-dialog').close());

  window.valleyNutrition = () => {
    $('valley-serving').value = prefs.serving;
    for (const item of document.querySelectorAll('[data-valley-measure]')) {
      const id = Number(item.dataset.valleyMeasure);
      const fruit = nutrition.fruits[id];
      const unit = nutrition.groups[fruit.group].unit;
      const [grams, description] = portions[id] ?? [100, '100 g sample'];
      item.textContent = prefs.serving === 'portion' ?
        new Intl.NumberFormat('en', { maximumFractionDigits: 2 }).format(fruit.amount * grams / 100) + ' ' + unit +
          ' · ' + description + ' (' + grams + ' g)' : number(fruit.amount) + ' ' + unit + ' per 100 g';
    }
  };
  $('valley-serving').addEventListener('change', event => { prefs.serving = event.target.value; save(); window.valleyNutrition(); });

  let lastCloudCheck = 0;
  window.valleyHome = () => {
    if (Date.now() - lastCloudCheck < 15000) return;
    lastCloudCheck = Date.now();
    window.OrchardDevice?.checkCloudSave?.(profileBook.active);
  };
  window.valleyCloudChanged = message => { $('valley-cloud-note').hidden = message !== 'changed'; };
  $('valley-cloud-compare').addEventListener('click', () => {
    $('home-backup').click();
    $('journey-cloud').open = true;
    $('journey-cloud-read').click();
    $('valley-cloud-note').hidden = true;
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && $('home').open) window.valleyHome();
  });
  const pending = sessionStorage.getItem('fruit-rush-route-shortcut');
  if (pending) {
    sessionStorage.removeItem('fruit-rush-route-shortcut');
    openShortcut(pending);
  }
  reportSettings();
  window.valleyRound();
  window.valleyHome();
  performance.mark('fruit-game-ready');
  window.OrchardDevice?.gameFullyDrawn?.();
})();
