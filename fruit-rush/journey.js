'use strict';

(() => {
  const key = profileStorage('fruit-rush-crosswinds-v1');
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(key)) ?? {}; } catch {}
  const settings = { layout: 'standard', captions: false, adaptive: true, partner: '', ...stored.settings };
  const patterns = { gate: 'stripe', vine: 'dot', frost: 'grid', lock: 'stripe', ...stored.patterns };
  const misses = new Map(stored.misses ?? []);
  const mastery = new Set(stored.mastery ?? []);
  let activeComparison;
  let stepMode = false;
  let releaseStep;
  let playThrough = false;
  let average = 16;
  let warmFrames = 0;
  let slow = false;
  let lastFrame;
  let clockCaption;
  let cloudReady = false;

  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({ settings, patterns, misses: [...misses].slice(-28), mastery: [...mastery] }));
    } catch {}
  }

  window.journeyPartner = () => settings.partner;
  window.journeyPlayer = index => {
    const profileId = index ? settings.partner : profileBook.active;
    return profileBook.slots.find(slot => slot.id === profileId)?.name ?? 'Player 2';
  };

  function display() {
    document.body.dataset.journeyLayout = settings.layout;
    for (const [obstacle, pattern] of Object.entries(patterns)) {
      document.body.dataset['pattern' + obstacle[0].toUpperCase() + obstacle.slice(1)] = pattern;
    }
    if (!settings.captions) $('journey-cue').hidden = true;
  }

  window.journeyCue = message => {
    const cue = $('journey-cue');
    if (!settings.captions) return;
    if (message.includes('seconds remaining') || message === 'Countdown ended') clockCaption = message;
    cue.hidden = false;
    const text = clockCaption && clockCaption !== message ? message + ' · ' + clockCaption : message;
    if (cue.textContent !== text) cue.textContent = text;
  };
  window.journeyBoardCue = () => {
    const kind = state.route?.kind;
    const hasPower = state.board.some(tile => engine.power(tile));
    if (kind === 'dispenser' && state.route.turns % 2 === 1) window.journeyCue('Fruit dispenser fires on the next move');
    else if (hasPower) window.journeyCue('Charged fruit ready');
  };

  window.journeyPractice = () => {
    const control = $('journey-step-mode');
    control.hidden = !practice;
    control.disabled = busy || finished;
    control.setAttribute('aria-pressed', String(stepMode));
    if (!busy) {
      playThrough = false;
      clockCaption = undefined;
      $('journey-cue').hidden = true;
      if (!finished) window.journeyBoardCue();
    }
  };
  $('journey-step-mode').addEventListener('click', () => { stepMode = !stepMode; window.journeyPractice(); });
  window.journeyStep = (_, beat) => {
    if (!practice || !stepMode || playThrough) return;
    const next = $('journey-step-next');
    const rest = $('journey-step-rest');
    next.hidden = rest.hidden = false;
    next.textContent = 'Resolve cascade ' + beat;
    return new Promise(resolve => {
      releaseStep = () => {
        next.hidden = rest.hidden = true;
        releaseStep = undefined;
        resolve();
      };
      next.focus();
    });
  };
  $('journey-step-next').addEventListener('click', () => releaseStep?.());
  $('journey-step-rest').addEventListener('click', () => { playThrough = true; releaseStep?.(); });

  window.journeyParticles = () => !settings.adaptive || !slow;
  function trackFrame(now) {
    if (lastFrame && now - lastFrame < 150 && busy) {
      average = average * .88 + Math.min(80, now - lastFrame) * .12;
      warmFrames++;
      if (warmFrames > 8 && average > 24) slow = true;
      if (average < 20) slow = false;
    } else if (!busy) {
      average = 16;
      warmFrames = 0;
      slow = false;
    }
    document.body.classList.toggle('journey-effects-lite', settings.adaptive && slow);
    lastFrame = now;
    requestAnimationFrame(trackFrame);
  }
  requestAnimationFrame(trackFrame);

  const partner = $('journey-partner');
  $('home-harvest').addEventListener('click', () => {
    const slots = profileBook.slots.filter(slot => slot.id !== profileBook.active);
    partner.replaceChildren(new Option('Guest Player 2', ''), ...slots.map(slot => new Option(slot.name, slot.id)));
    partner.value = slots.some(slot => slot.id === settings.partner) ? settings.partner : '';
    $('journey-layout').value = settings.layout;
    $('journey-captions').checked = settings.captions;
    $('journey-adaptive').checked = settings.adaptive;
    $('journey-pattern').value = patterns[$('journey-obstacle').value];
  });
  for (const name of ['layout', 'captions', 'adaptive', 'partner']) {
    $('journey-' + name).addEventListener('change', ({ target }) => {
      settings[name] = target.type === 'checkbox' ? target.checked : target.value;
      display();
      save();
    });
  }
  $('journey-obstacle').addEventListener('change', ({ target }) => { $('journey-pattern').value = patterns[target.value]; });
  $('journey-pattern').addEventListener('change', ({ target }) => {
    patterns[$('journey-obstacle').value] = target.value;
    display();
    save();
  });

  function showMastery() {
    if (mastery.has($('forge-recipe-kind').value + ':' + $('forge-recipe-fruit').value)) {
      $('journey-ladder-progress').textContent = 'Mastery completed for this recipe';
    } else {
      $('journey-ladder-progress').textContent = '';
    }
  }
  window.journeyMastery = (kind, fruitId) => { mastery.add(kind + ':' + fruitId); save(); showMastery(); };
  $('home-recipes').addEventListener('click', showMastery);

  function stageFrame(node, frame) {
    node.replaceChildren();
    if (!frame) return;
    const tiles = document.createDocumentFragment();
    const hits = new Set(frame.hits ?? []);
    for (const [index, tile] of frame.board.entries()) {
      const cell = document.createElement('span');
      const color = engine.color(tile);
      cell.className = 'cell' + (hits.has(index) ? ' fusion-target' : '');
      if (color >= 0) cell.append(fruit(color));
      tiles.append(cell);
    }
    node.append(tiles);
  }

  function labelMove(frame, requested, last) {
    return frame ? frame.label + ' · ' + number(frame.score) + ' points · ' + frame.moves + ' moves left' +
      (requested > last ? ' · attempt ended' : '') : 'No earlier failed attempt saved.';
  }

  function renderCompare() {
    const requested = Number($('journey-compare-turn').value);
    const { current, previous } = activeComparison;
    for (const [name, replay] of [['current', current], ['previous', previous]]) {
      const last = (replay?.trail.length ?? 0) - 1;
      const frame = replay?.trail[Math.min(last, requested)];
      stageFrame($('journey-' + name + '-board'), frame);
      $('journey-' + name + '-score').textContent = labelMove(frame, requested, last);
    }
    $('journey-compare-index').textContent = requested ? 'Action ' + requested : 'Starting board';
  }

  function coachText(round, run) {
    const unmet = round.state.goals.map((goal, index) => ({ goal, index, gap: goal.amount - engine.goalValue(round.state, goal) }))
      .filter(item => item.gap > 0);
    if (!unmet.length) return 'All objectives cleared. Scrub the replay to see where the two attempts diverged.';
    const lastSwap = run.actions.findLastIndex(action => action[0] === 'swap');
    const prior = lastSwap < 0 ? expedition.replay({ ...run, actions: [] }) :
      expedition.replay({ ...run, actions: run.actions.slice(0, lastSwap) });
    const hint = prior && engine.findHint(prior.state);
    const gaps = unmet.map(({ goal, gap }) => number(gap) + ' ' + goalPresentation(goal).name).join(' · ');
    if (!hint) return 'Still needed · ' + gaps + '.';
    const advances = hint.gain.flatMap((value, index) => value ? [number(value) + ' ' + goalPresentation(prior.state.goals[index]).name] : []);
    return 'Still needed · ' + gaps + '. ' + (lastSwap < 0 ? 'At the start' : 'Before your last swap') +
      ', try ' + hint.move.map(expedition.coordinate).join(' ↔ ') +
      (advances.length ? ' for ' + advances.join(' and ') : ' to open a new board position') + '.';
  }

  window.journeyReview = won => {
    const { id, day, week, variant } = activeRun;
    const key = [id, day, week, variant].join(':');
    const compact = activeRun.actions.length <= 100;
    const current = compact ? expedition.replay(activeRun, true) : null;
    const previous = misses.has(key) ? expedition.replay(misses.get(key), true) : null;
    activeComparison = current ? { current, previous, advice: coachText(current, activeRun) } : null;
    $('journey-review').hidden = !activeComparison || (won && !previous);
    if (!won && current) {
      misses.delete(key);
      misses.set(key, { ...activeRun });
      if (misses.size > 28) misses.delete(misses.keys().next().value);
      save();
    }
  };
  $('journey-review').addEventListener('click', () => {
    if (!activeComparison) return;
    const slider = $('journey-compare-turn');
    slider.max = Math.max(activeComparison.current.trail.length, activeComparison.previous?.trail.length ?? 0) - 1;
    slider.value = Math.max(0, Number(slider.max) - 1);
    $('journey-coach').textContent = activeComparison.advice;
    renderCompare();
    $('journey-compare').showModal();
  });
  window.valleyReplayFork = () => {
    const replay = activeComparison?.current;
    if (!replay) return;
    let action = Math.min(Number($('journey-compare-turn').value), activeRun.actions.length);
    if (action === activeRun.actions.length && (replay.won || !replay.state.moves)) action = Math.max(0, action - 1);
    const run = { ...activeRun, actions: activeRun.actions.slice(0, action), practice: true,
      week: null, duel: null, deadline: null, expired: false };
    const resumed = expedition.replay(run);
    if (!resumed) return;
    $('journey-compare').close();
    $('result').close();
    start(run.id, true, run.day, false, null, null, null, resumed, { run });
    setMessage('Practice fork · action ' + (action + 1) + ' is yours to change.');
  };
  $('journey-compare-turn').addEventListener('input', renderCompare);
  $('journey-compare-close').addEventListener('click', () => $('journey-compare').close());

  const cloud = window.OrchardDevice;
  const cloudProfile = profileBook.active;
  function cloudStatus(message, compared = false) {
    cloudReady = compared;
    $('journey-cloud-status').textContent = message;
    $('journey-cloud-write').hidden = !compared;
    $('journey-cloud-read').disabled = !cloud?.hasCloudSave?.(cloudProfile);
  }
  $('home-backup').addEventListener('click', () => {
    for (const id of ['create', 'link']) $('journey-cloud-' + id).disabled = !cloud?.linkCloudSave;
    cloudStatus(cloud?.linkCloudSave ? (cloud.hasCloudSave(cloudProfile) ? 'Linked file available for this profile.' : 'Choose a file for this profile.') : 'Linking files is available in the Android app.');
  });
  window.journeyCloudStatus = message => cloudStatus(message);
  window.journeyCloudCompared = text => {
    if (text === '') {
      cloudStatus('The linked file is empty. You can publish this profile’s current save.', true);
      return;
    }
    const incoming = expedition.parseBackup(text);
    if (!incoming) { cloudStatus('The linked file is not a Fruit Rush save.'); return; }
    window.fruitBackupReceived(text);
    cloudStatus('Compare the selected file with this device below. Keep, replace or merge before publishing further changes.', true);
  };
  $('journey-cloud-create').addEventListener('click', () => cloud?.linkCloudSave?.(cloudProfile, false));
  $('journey-cloud-link').addEventListener('click', () => cloud?.linkCloudSave?.(cloudProfile, true));
  $('journey-cloud-read').addEventListener('click', () => cloud?.readCloudSave?.(cloudProfile));
  $('journey-cloud-write').addEventListener('click', () => {
    if (!cloudReady) return;
    cloudStatus('Updating the linked file…');
    cloud?.writeCloudSave?.(cloudProfile, JSON.stringify(saveEnvelope(true)));
  });

  display();
  window.journeyPractice();
  window.harvestTimeline?.(engine.routeView(state?.route));
})();
