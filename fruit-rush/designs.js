'use strict';

(() => {
  const stem = 'fruit-rush-designs-v1';
  const slot = profileStorage(stem);
  const read = key => {
    try { return JSON.parse(localStorage.getItem(key)) ?? {}; } catch { return {}; }
  };
  const data = read(slot);
  data.records ??= {};
  data.medals ??= [];
  const settings = data.settings = {
    battery: false, fold: true, narration: false, scan: false, scene: 'morning',
    matchPulse: 100, powerPulse: 100, rewardPulse: 100, ...data.settings
  };
  let roundStart = 0;
  let goalValues = [];
  let lastBoard;
  let planPosition;
  let previewMoves = [];
  let fold = false;
  let book = false;
  const verticalHinge = matchMedia('(horizontal-viewport-segments: 2)');
  let systemEconomy = false;
  const lowRam = Boolean(window.OrchardDevice?.lowMemoryDevice?.());
  let recording = false;
  const sceneKeys = ['morning', 'golden', 'moon'];
  const mediaSegments = matchMedia('(vertical-viewport-segments: 2)');
  const sets = [
    ['Water Keeper', ['waterway', 'valves', 'pressure']],
    ['Orchard Maker', ['ripe', 'graft', 'compost']],
    ['Canopy Courier', ['lift', 'weighted', 'shelter']],
    ['Highlands Explorer', ['daily-trek', 'pollinate', 'lantern']]
  ];

  function save() {
    try { localStorage.setItem(slot, JSON.stringify(data)); } catch {}
  }

  function updatePreferences() {
    document.body.classList.toggle('design-auto-tabletop', settings.fold && (fold || mediaSegments.matches));
    document.body.classList.toggle('garden-auto-book', settings.fold && (book || verticalHinge.matches));
    $('designs-haptic-level').value = settings[$('designs-haptic-kind').value];
    const scene = sceneKeys.includes(settings.scene) ? settings.scene : 'morning';
    $('designs-scene').value = scene;
    $('valley-home').dataset.scene = scene;
    window.designsBoard?.();
  }

  window.designsEconomy = () => settings.battery || systemEconomy || lowRam;
  window.designsPulse = type => (settings[type] ?? 100) / 100;
  window.designsPosture = message => {
    fold = message === 'tabletop';
    book = message === 'book';
    updatePreferences();
  };
  const adjust = window.orchardPerformanceChanged;
  window.orchardPerformanceChanged = (...args) => {
    systemEconomy = Boolean(window.OrchardDevice?.isPowerSaving?.());
    adjust?.(...args);
    refreshSettings();
    updatePreferences();
  };
  verticalHinge.addEventListener('change', updatePreferences);
  mediaSegments.addEventListener('change', updatePreferences);
  for (const setting of ['battery', 'fold', 'narration', 'scan']) {
    const input = $('designs-' + setting);
    input.checked = settings[setting];
    input.addEventListener('change', () => {
      settings[setting] = input.checked;
      save();
      updatePreferences();
      refreshSettings();
    });
  }
  $('designs-haptic-kind').addEventListener('change', updatePreferences);
  $('designs-haptic-level').addEventListener('input', ({ target }) => {
    settings[$('designs-haptic-kind').value] = target.valueAsNumber;
    save();
  });
  $('designs-haptic-preview').addEventListener('click', () => {
    const kind = $('designs-haptic-kind').value;
    buzz({ matchPulse: [14], powerPulse: [24, 26, 34], rewardPulse: [24, 38, 45] }[kind], kind, true);
  });

  const from = $('designs-from');
  const to = $('designs-to');
  const swap = $('designs-swap');
  function tileName(index) {
    return expedition.coordinate(index) + ' · ' + (nutrition.fruits[engine.color(state.board[index])]?.name ?? 'Gap');
  }
  function updateDestination() {
    const selected = Number(from.value);
    const choices = cells.flatMap((cell, index) => !cell.disabled && engine.adjacent(selected, index) ? [index] : []);
    const old = to.value;
    to.replaceChildren(...choices.map(index => new Option(tileName(index), index)));
    if (choices.includes(Number(old))) to.value = old;
    to.disabled = busy || finished || !choices.length;
    swap.disabled = to.disabled;
  }
  window.designsBoard = () => {
    const panel = $('designs-switch');
    panel.hidden = !settings.scan;
    if (!settings.scan || !state) return;
    from.disabled = busy || finished;
    const key = state.board.join(',');
    if (key === lastBoard && !from.disabled) {
      to.disabled = swap.disabled = !to.options.length;
      return;
    }
    if (key !== lastBoard) {
      lastBoard = key;
      const old = from.value;
      from.replaceChildren(...cells.flatMap((cell, index) => cell.disabled ? [] : [new Option(tileName(index), index)]));
      if ([...from.options].some(option => option.value === old)) from.value = old;
      updateDestination();
    } else {
      to.disabled = swap.disabled = true;
    }
  };
  from.addEventListener('change', updateDestination);
  swap.addEventListener('click', () => {
    if (from.disabled || swap.disabled) return;
    const a = Number(from.value), b = Number(to.value);
    if (engine.adjacent(a, b)) void trySwap(a, b);
  });

  window.designsRound = () => {
    roundStart = activeRun.designsStart ??= Date.now();
    if (state.route?.kind === 'teamharvest' && !activeRun.designsPlayers) {
      activeRun.designsPlayers = [profileBook.active, window.journeyPartner?.() ?? ''];
    }
    goalValues = state.goals.map(goal => engine.goalValue(state, goal));
    $('designs-goal-live').textContent = '';
  };
  window.designsProgress = () => {
    const next = state.goals.map(goal => engine.goalValue(state, goal));
    const changes = []; 
    for (const [index, value] of next.entries()) {
      if (value === goalValues[index]) continue;
      const goal = state.goals[index];
      changes.push(goalPresentation(goal).name + ' ' + Math.min(value, goal.amount) + ' of ' + goal.amount);
    }
    goalValues = next;
    if (settings.narration && changes.length) $('designs-goal-live').textContent = changes.join('. ') + '. ' + state.moves + ' moves left.';
  };

  function recordKey(kind, id, modifier) {
    return kind + ':' + id + ':' + (modifier ?? 'standard');
  }
  function showRecord() {
    const modifier = $('designs-modifier').value;
    const key = recordKey($('route-kind').value, $('route-level').valueAsNumber, modifier);
    const best = data.records[key];
    $('designs-route-record').textContent = best ? engine.routeModifiers[modifier] + ' best · ' +
      (best.time / 1000).toFixed(1) + ' s · ' + number(best.score ?? 0) + ' points' :
      modifier === 'quick' ? 'Shorter move budget · separate record' :
        modifier === 'clean' ? 'Boosters disabled · separate record' : '';
  }
  for (const id of ['route-kind', 'route-level', 'designs-modifier']) $(id).addEventListener('input', showRecord);
  new MutationObserver(showRecord).observe($('routes'), { attributes: true, attributeFilter: ['open'] });

  window.designsReview = won => {
    if (!won || practice || !activeRun.variant) return;
    const key = recordKey(activeRun.variant, activeRun.id, activeRun.routeModifier);
    const time = Math.max(1, Date.now() - roundStart);
    const prior = data.records[key];
    if (!prior || time < prior.time) {
      delete data.records[key];
      data.records[key] = { time, score: state.score };
      const keys = Object.keys(data.records);
      if (keys.length > 100) delete data.records[keys[0]];
    }
    if (state.route?.kind === 'teamharvest') {
      for (const [i, profile] of (activeRun.designsPlayers ?? []).entries()) {
        if (!profile || !profileBook.slots.some(item => item.id === profile) ||
            state.route.partnerCounts[i] < state.route.targets[i]) continue;
        const medal = 'partner:' + level.number + ':' + (i + 1);
        if (profile === profileBook.active) {
          if (!data.medals.includes(medal)) data.medals.push(medal);
        } else {
          const key = profile === 'main' ? stem : stem + ':' + profile;
          const partner = read(key);
          partner.medals = [...new Set([...(partner.medals ?? []), medal])].slice(-150);
          try { localStorage.setItem(key, JSON.stringify(partner)); } catch {}
        }
      }
    }
    data.medals = data.medals.slice(-150);
    save();
  };
  window.designsTrail = (restored, stamps) => {
    $('designs-hillside').classList.toggle('restored', restored.includes('grove'));
    $('designs-riverside').classList.toggle('restored', restored.includes('marsh'));
    $('designs-hillside').querySelector('figcaption').textContent = 'Hillside grove · ' + (restored.includes('grove') ? 'restored' : 'needs restoration');
    $('designs-riverside').querySelector('figcaption').textContent = 'Riverside grove · ' + (restored.includes('marsh') ? 'restored' : 'needs restoration');
    const have = new Set(stamps);
    window.gardenTrail?.(restored, have, sets);
    $('designs-stamp-sets').replaceChildren(...sets.map(([name, requirements]) => {
      const element = document.createElement('p');
      const count = requirements.filter(id => have.has(id)).length;
      element.textContent = name + ' · ' + count + '/' + requirements.length +
        (count === requirements.length ? ' · set complete' : ' · ' + requirements.filter(id => !have.has(id)).map(id =>
          engine.routeModes[id]?.title ?? 'Daily Trek').join(', '));
      if (count === requirements.length) window.gardenPrize?.(element, sets.findIndex(set => set[0] === name));
      return element;
    }));
    $('designs-partner-medals').textContent = data.medals.length + ' earned for completing this profile’s co-op fruit quotas.';
  };
  $('designs-scene').addEventListener('change', ({ target }) => {
    settings.scene = target.value;
    save();
    updatePreferences();
  });

  function drawPlan(values) {
    $('designs-plan-board').replaceChildren(...values.map(tile => {
      const square = document.createElement('span');
      square.className = 'cell';
      const index = engine.color(tile);
      if (index >= 0) square.append(fruit(index));
      return square;
    }));
  }
  function secondSwap() {
    if (!planPosition) return;
    const move = previewMoves[Number($('designs-second').value)];
    const staged = engine.cloneState(planPosition);
    if (move) engine.play(staged, ...move);
    drawPlan(staged.board);
    const totals = staged.goals.map(goal => goalPresentation(goal).name + ' ' +
      Math.min(goal.amount, engine.goalValue(staged, goal)) + '/' + goal.amount);
    $('designs-plan-result').textContent = (move ? 'After two swaps' : 'After first swap') +
      ' · ' + number(staged.score - state.score) + ' added score · ' + totals.join(' · ');
  }
  function previewSequence() {
    const choice = Number($('forge-plan-a').value);
    const first = engine.legalMoves(state.board)[choice];
    planPosition = first ? engine.cloneState(state) : null;
    if (!planPosition || !engine.play(planPosition, ...first)) {
      $('designs-second').replaceChildren();
      $('designs-plan-result').textContent = 'Choose a legal first swap.';
      drawPlan([]);
      return;
    }
    previewMoves = engine.complete(planPosition) ? [] : engine.legalMoves(planPosition.board);
    $('designs-second').replaceChildren(new Option('Stop after first swap', '-1'), ...previewMoves.map((pair, i) =>
      new Option(pair.map(expedition.coordinate).join(' ↔ '), i)));
    secondSwap();
  }
  $('practice-plan').addEventListener('click', previewSequence);
  $('forge-plan-a').addEventListener('change', previewSequence);
  $('designs-second').addEventListener('change', secondSwap);

  const comparison = $('designs-nutrition');
  const a = $('designs-fruit-a'), b = $('designs-fruit-b');
  for (const menu of [a, b]) menu.replaceChildren(...nutrition.fruits.map((item, i) => new Option(item.name, i)));
  b.selectedIndex = 1;
  function compareFruit() {
    const custom = $('designs-grains').value === 'custom';
    $('garden-weight-wrap').hidden = !custom;
    const weight = custom ? $('garden-weight').valueAsNumber : Number($('designs-grains').value);
    if (!Number.isInteger(weight) || weight < 1 || weight > 5000) {
      $('designs-nutrition-result').textContent = 'Enter a whole weight from 1 to 5,000 g.';
      $('garden-ranked').replaceChildren();
      return;
    }
    window.gardenRank?.(weight);
    $('designs-nutrition-result').replaceChildren(...[Number(a.value), Number(b.value)].map(index => {
      const item = nutrition.fruits[index];
      const group = nutrition.groups[item.group];
      const card = document.createElement('section');
      const label = document.createElement('h3');
      label.textContent = item.name;
      const amount = document.createElement('p');
      amount.textContent = new Intl.NumberFormat('en', { maximumFractionDigits: 2 }).format(item.amount * weight / 100) +
        ' ' + group.unit + ' · ' + group.name + ' · ' + weight + ' g raw edible portion';
      card.append(fruit(index), label, amount, window.gardenSource(index));
      return card;
    }));
  }
  $('garden-weight').addEventListener('input', compareFruit);
  $('garden-sort').addEventListener('change', compareFruit);
  for (const control of [a, b, $('designs-grains')]) control.addEventListener('change', compareFruit);
  $('designs-compare-fruit').addEventListener('click', () => { compareFruit(); comparison.showModal(); });
  $('designs-nutrition-close').addEventListener('click', () => comparison.close());

  const oldReview = window.forgeReview;
  const video = $('designs-video');
  const videoType = window.MediaRecorder?.isTypeSupported?.('video/webm;codecs=vp8') ? 'video/webm;codecs=vp8' :
    window.MediaRecorder?.isTypeSupported?.('video/webm') ? 'video/webm' : '';
  window.forgeReview = won => {
    oldReview?.(won);
    video.hidden = $('review-highlight').hidden || !videoType || !HTMLCanvasElement.prototype.captureStream;
  };

  // Synthesise straight into the export track. No microphone or system capture.
  function soundtrack(audio, stream, edit) {
    const output=audio.createMediaStreamDestination();
    stream.addTrack(output.stream.getAudioTracks()[0]);
    const seconds=edit.frames.reduce((sum,step)=>sum+(step.hits.length ? .33 : .46)/edit.speed,0);
    const lake=edit.music==='lake';
    const notes=lake?[293.66,440,493.88,587.33,659.26,587.33,440,369.99]:
      [392,493.88,587.33,783.99,659.26,523.25,587.33,493.88];
    const spacing=lake ? .32 : .215;
    const origin=audio.currentTime+.025;
    function pluck(freq,at,duration,gain){
      const osc=audio.createOscillator(),env=audio.createGain();
      osc.type=lake?'sine':'triangle';
      osc.frequency.value=freq;
      env.gain.setValueAtTime(.001,at);
      env.gain.exponentialRampToValueAtTime(gain,at+.018);
      env.gain.exponentialRampToValueAtTime(.001,at+duration);
      osc.connect(env).connect(output);
      osc.start(at);osc.stop(at+duration+.01);
    }
    for(let i=0;i*spacing<seconds;i++){
      pluck(notes[i%8],origin+i*spacing,spacing*1.65,.16);
      if(!(i%4))pluck(notes[i%8]/2,origin+i*spacing,spacing*3,.09);
    }
  }
  video.addEventListener('click', async () => {
    if (recording || !videoType) return;
    const edit = clipData(activeRun);
    if (!edit) return;
    const canvas = document.createElement('canvas');
    canvas.width = edit.frame === 'landscape' ? 768 : 512;
    canvas.height = edit.frame === 'portrait' ? 768 : 512;
    const context = canvas.getContext('2d');
    recording = true;
    video.disabled = true;
    $('review-highlight-status').textContent = 'Preparing captioned replay…';
    let stream, audio;
    try {
      stream = canvas.captureStream(24);
      if(edit.music!=='off'){
        audio=new AudioContext();
        await audio.resume();
        soundtrack(audio,stream,edit);
      }
      const mimeType=audio?(MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')?'video/webm;codecs=vp8,opus':'video/webm'):videoType;
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 500000 });
      const chunks = [];
      const finished = new Promise((resolve, reject) => {
        recorder.addEventListener('dataavailable', event => { if (event.data.size) chunks.push(event.data); });
        recorder.addEventListener('stop', () => resolve(new Blob(chunks, { type: 'video/webm' })), { once: true });
        recorder.addEventListener('error', () => reject(Error('Could not record clip')), { once: true });
      });
      recorder.start();
      for (const step of edit.frames) {
        const duration=(step.hits.length ? 330 : 460) / edit.speed;
        const count=step.overlay==='off'?1:Math.max(2,Math.round(duration/45));
        for(let i=0;i<count;i++){
          paintReplay(context,step,true,i/count);
          await new Promise(resolve=>setTimeout(resolve,duration/count));
        }
      }
      recorder.stop();
      const clip = await finished;
      if (!clip.size || clip.size > 4500000) throw Error('Video too large');
      if (window.OrchardDevice?.saveReplayVideo) {
        const bytes = new Uint8Array(await clip.arrayBuffer());
        let encoded = '';
        for (let index = 0; index < bytes.length; index += 8192) encoded += String.fromCharCode(...bytes.subarray(index, index + 8192));
        window.OrchardDevice.saveReplayVideo(btoa(encoded));
      } else {
        const url = URL.createObjectURL(clip);
        const download = document.createElement('a');
        download.href = url;
        download.download = 'Fruit-Rush-Replay.webm';
        download.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        $('review-highlight-status').textContent = 'Captioned replay exported.';
      }
    } catch {
      $('review-highlight-status').textContent = 'Video export is unavailable on this device. The GIF option is available.';
    } finally {
      if(audio) void audio.close();
      for (const track of stream?.getTracks() ?? []) track.stop();
      recording = false;
      video.disabled = false;
    }
  });

  systemEconomy = Boolean(window.OrchardDevice?.isPowerSaving?.());
  updatePreferences();
  window.designsRound();
  refreshSettings();
})();
