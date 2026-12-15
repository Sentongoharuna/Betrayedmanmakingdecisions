'use strict';

const forge = OrchardForge;
let recipe;
let recipeStage = -1;
let planMoves = [];
let pendingRollback = null;
let weeklyProof = null;
let visualBurst = 0;
const restoreKey = profileStorage('fruit-rush-restore-points-v1');
const framesPalette = [
  [20, 47, 42], [49, 81, 69], [255, 230, 139], [210, 57, 58], [249, 171, 63], [154, 185, 79],
  [152, 86, 187], [89, 151, 222], [248, 153, 112], [235, 85, 112], [125, 178, 84], [244, 205, 101],
  [231, 243, 205], [201, 195, 74], [141, 70, 192], [9, 24, 22]
];

function patchForecast(text) {
  $('brief-difficulty-status').textContent = text;
}
$('brief-difficulty').addEventListener('click', () => {
  const mission = pendingMission?.mission;
  if (!mission) return;
  patchForecast('Comparing three replay strategies…');
  setTimeout(() => {
    if (pendingMission?.mission !== mission) return;
    const verdict = forge.reviewStrategies(mission);
    const wins = verdict.filter(item => item.won).length;
    patchForecast(wins + ' / 3 strategies cleared this board · ' + verdict.map(({ bias, won, remaining }) =>
      bias + ' ' + (won ? 'won with ' + remaining + ' left' : 'did not clear')).join(' · '));
  }, 15);
});
$('briefing').addEventListener('close', () => patchForecast(''));

$('forge-recipe-fruit').replaceChildren(...nutrition.fruits.map((item, i) => new Option(item.name, i)));
$('forge-recipe-kind').replaceChildren(...Object.entries(forge.recipes).map(([id, item]) => new Option(item.title, id)));

function renderRecipe(level, marked = []) {
  $('forge-recipe-grid').replaceChildren(...level.board.map((tile, index) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.disabled = Boolean(recipe.done);
    cell.setAttribute('aria-label', nutrition.fruits[engine.color(tile)].name + ' · ' + expedition.coordinate(index));
    cell.setAttribute('aria-pressed', String(recipe.selected === index));
    cell.addEventListener('click', () => {
      if (recipe.selected !== undefined && engine.adjacent(recipe.selected, index)) {
        tryRecipe(recipe.selected, index, recipeStage >= 0 ? recipeStage === 0 : !$('harvest-recipe-blind').checked);
        return;
      }
      recipe.selected = recipe.selected === index ? undefined : index;
      renderRecipe(level, marked);
      $('forge-recipe-grid').children[index].focus();
    });
    cell.className = 'cell' + (marked.includes(index) ? ' fusion-target' : '');
    cell.classList.toggle('charged', engine.power(tile) > 0);
    cell.append(fruit(engine.color(tile)));
    return cell;
  }));
}

function resetRecipe() {
  const color = Number($('forge-recipe-fruit').value);
  const kind = $('forge-recipe-kind').value;
  recipe = { template: forge.recipeBoard(color, kind, recipeStage === 2 ? 53 : 0), guide: forge.recipes[kind], attempts: 0, started: performance.now() };
  if (!recipe.template) return;
  const { guide } = recipe;
  const blind = recipeStage >= 0 ? recipeStage > 0 : $('harvest-recipe-blind').checked;
  $('journey-ladder').textContent = recipeStage < 0 ? 'Start mastery ladder' : 'Leave mastery ladder';
  if (recipeStage >= 0) $('journey-ladder-progress').textContent = 'Step ' + (recipeStage + 1) + ' of 3 · ' +
    ['Guided', 'Find the swap', 'New board'][recipeStage];
  renderRecipe(recipe.template, blind ? [] : [guide.from, guide.to, ...guide.marks]);
  $('forge-recipe-test').disabled = blind;
  window.harvestRecipeLabel?.();
  $('forge-recipe-status').textContent = blind ? 'Find a swap that creates ' + guide.title + '.' : nutrition.fruits[color].name + ' · Swap ' + expedition.coordinate(guide.from) +
    ' with ' + expedition.coordinate(guide.to) + ' to make a ' + guide.title.split(' · ')[0] + '.';
}

$('forge-recipe-fruit').addEventListener('change', resetRecipe);
$('forge-recipe-kind').addEventListener('change', resetRecipe);
$('forge-recipe-reset').addEventListener('click', resetRecipe);
$('harvest-recipe-blind').addEventListener('change', resetRecipe);
$('forge-recipe-test').addEventListener('click', () => {
  if (recipe?.template) tryRecipe(recipe.guide.from, recipe.guide.to, true);
});
function tryRecipe(from, to, assisted) {
  if (!recipe?.template || recipe.done) return;
  const sample = engine.createState(recipe.template);
  const { guide } = recipe;
  recipe.attempts++;
  const result = engine.play(sample, from, to, true);
  const powered = sample.board.flatMap((tile, index) => engine.power(tile) === guide.power ? [index] : []);
  recipe.selected = undefined;
  if (!result || !powered.length) {
    renderRecipe(recipe.template, assisted ? [guide.from, guide.to, ...guide.marks] : []);
    $('forge-recipe-status').textContent = 'That swap did not make the recipe. Try two adjacent tiles again.';
    return;
  }
  recipe.done = true;
  renderRecipe(sample, powered);
  $('forge-recipe-test').disabled = true;
  $('forge-recipe-status').textContent = 'Created ' + guide.title.split(' · ')[0] + ' · ' + number(sample.score) + ' points.';
  window.harvestRecipeRecord?.(Math.round(performance.now() - recipe.started), recipe.attempts, assisted);
  OrchardAudio.play('power');
  if (recipeStage >= 0) {
    $('journey-ladder-progress').textContent = recipeStage === 2 ? 'Mastery ladder complete' : 'Step ' + (recipeStage + 1) + ' cleared';
    $('journey-ladder').textContent = recipeStage === 2 ? 'Finish ladder' : 'Next ladder board';
  }
}
$('journey-ladder').addEventListener('click', () => {
  if (recipeStage < 0) recipeStage = 0;
  else if (recipe.done && recipeStage < 2) recipeStage++;
  else {
    if (recipe.done && recipeStage === 2) window.journeyMastery?.($('forge-recipe-kind').value, $('forge-recipe-fruit').value);
    recipeStage = -1;
    $('journey-ladder-progress').textContent = '';
  }
  resetRecipe();
});
$('home-recipes').addEventListener('click', () => {
  $('home').close();
  resetRecipe();
  $('forge-recipes').showModal();
});
$('forge-recipes-close').addEventListener('click', () => $('forge-recipes').close());
$('forge-recipes-home').addEventListener('click', () => closeToHome('forge-recipes'));

function comparePlan() {
  for (const suffix of ['a', 'b']) {
    const choice = planMoves[Number($('forge-plan-' + suffix).value)];
    const result = choice ? forge.outcome(state, ...choice) : null;
    $('forge-plan-' + suffix + '-result').textContent = result ? 'Move ' + suffix.toUpperCase() + ' · +' +
      number(result.score) + ' points · ' + result.cascade + ' cascade waves · ' +
      (result.won ? 'Clears the level' : 'Goals remaining ' + result.goals.join(' / ')) : 'No legal swap.';
  }
}
window.forgePlanner = () => {
  const button = $('practice-plan');
  button.hidden = !practice;
  button.disabled = busy || finished;
};
$('practice-plan').addEventListener('click', () => {
  if (!practice || busy || finished) return;
  planMoves = engine.legalMoves(state.board);
  for (const suffix of ['a', 'b']) {
    $('forge-plan-' + suffix).replaceChildren(...planMoves.map(([a, b], i) =>
      new Option(expedition.coordinate(a) + ' ↔ ' + expedition.coordinate(b), i)));
  }
  if (planMoves.length > 1) $('forge-plan-b').value = '1';
  comparePlan();
  $('forge-plan').showModal();
});
$('forge-plan-close').addEventListener('click', () => $('forge-plan').close());
$('forge-plan-compare').addEventListener('click', comparePlan);
window.forgePlanner();

function receipts() {
  const entries = [...journal.goldLog].reverse();
  $('forge-receipts').replaceChildren(...(entries.length ? entries : [{ label: 'No transactions yet' }]).map(entry => {
    const row = document.createElement('li');
    if (entry.change === undefined) { row.textContent = entry.label; return row; }
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = entry.label + ' · ' + (entry.change > 0 ? '+' : '−') + number(Math.abs(entry.change)) +
      ' · Balance ' + number(entry.balance);
    const breakdown = document.createElement('p');
    const time = new Date(entry.when);
    const lines = entry.details?.base ? 'Base ' + entry.details.base + ' · Stars ' + entry.details.starGold +
      ' · Moves bonus ' + entry.details.moveGold + ' · ' : '';
    breakdown.textContent = (Number.isFinite(time.valueOf()) ? time.toLocaleString() + ' · ' : '') + lines +
      'Previous balance ' + number(entry.balance - entry.change) + ' · New balance ' + number(entry.balance);
    details.append(summary, breakdown);
    row.append(details);
    return row;
  }));
}
window.forgeSkin = skin => {
  const panel = $('forge-skin-preview');
  panel.hidden = false;
  panel.dataset.skin = skin.id;
  $('forge-preview-name').textContent = 'Preview · ' + skin.name;
  const swatch = $('forge-swatch');
  swatch.className = 'forge-swatch board';
  swatch.replaceChildren(...[1, 6, 3, 8, 0, 4, 7, 5].map(color => {
    const tile = document.createElement('span');
    tile.className = 'cell';
    tile.append(fruit(color));
    return tile;
  }));
};
$('jubilee-shop').addEventListener('close', () => { $('forge-skin-preview').hidden = true; });
window.forgeReceipts = receipts;
receipts();

function drawQr() {
  const canvas = $('shareboard-qr');
  const code = $('shareboard-code').value;
  const matrix = expedition.openChallenge(code) && forge.qr(code.trim());
  canvas.hidden = !matrix;
  if (!matrix) return;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 198, 198);
  ctx.fillStyle = '#122721';
  matrix.forEach((row, y) => row.forEach((bit, x) => {
    if (bit) ctx.fillRect((x + 4) * 6, (y + 4) * 6, 6, 6);
  }));
  canvas.setAttribute('aria-label', 'Challenge QR code for ' + code.trim());
}
for (const id of ['shareboard-generate', 'home-shareboard', 'brief-shareboard']) $(id).addEventListener('click', drawQr);
$('shareboard-code').addEventListener('input', drawQr);

function restorePoints() {
  try {
    const records = JSON.parse(localStorage.getItem(restoreKey) ?? '[]');
    return Array.isArray(records) ? records.slice(0, 3).filter(entry => typeof entry?.snapshot === 'string') : [];
  } catch { return []; }
}
window.forgeCheckpoint = label => {
  const snapshot = JSON.stringify(saveEnvelope(true));
  const record = { label, when: new Date().toISOString(), snapshot };
  const records = [record, ...restorePoints()].slice(0, 3);
  for (let size = records.length; size > 0; size--) {
    try {
      localStorage.setItem(restoreKey, JSON.stringify(records.slice(0, size)));
      return true;
    } catch {}
  }
  return false;
};
function renderRestorePoints() {
  pendingRollback = null;
  $('forge-backups').replaceChildren(...restorePoints().map((entry, index) => {
    const row = document.createElement('li');
    const control = document.createElement('button');
    control.textContent = 'Review restore point · ' + (entry.label || 'Saved game') + ' · ' +
      new Date(entry.when).toLocaleString();
    control.addEventListener('click', () => {
      pendingRollback = index;
      acceptBackup(entry.snapshot);
    });
    row.append(control);
    return row;
  }));
}
$('home-backup').addEventListener('click', renderRestorePoints);
$('backup-save').addEventListener('click', () => {
  window.forgeCheckpoint('Manual export');
  renderRestorePoints();
});
window.forgeAfterRestore = () => pendingRollback === null ? 'Before imported save' : 'Before rollback';

window.forgeWeeklyStart = () => {
  const previous = activeRun.division === 'advanced' ? supplies.expedition.advanced : supplies.expedition.latest;
  weeklyProof = previous?.week === weeklyWeek && !activeRun.duel ? expedition.replay({
    id: expedition.weeklyLevel(weeklyWeek, activeRun.division), week: weeklyWeek, day: null,
    division: activeRun.division, actions: previous.actions
  }, true)?.trail ?? null : null;
  window.forgeWeeklySplit();
};
window.forgeWeeklySplit = () => {
  $('weekly-split').hidden = !weeklyProof;
  if (!weeklyProof) return;
  const peer = weeklyProof[Math.min(review.moves, weeklyProof.length - 1)];
  const difference = state.score - peer.score;
  $('weekly-split').textContent = 'Weekly split · move ' + review.moves + ' · ' +
    (difference === 0 ? 'tied with your best' : number(Math.abs(difference)) + (difference > 0 ? ' ahead of' : ' behind') + ' your best');
};
window.forgeWeeklyStart();

const clipFrom = $('harvest-highlight-turn');
const clipEnd = $('garden-end');
function updateClipRange() {
  const start = Number(clipFrom.value);
  clipEnd.replaceChildren(...[...clipFrom.options].filter(option => Number(option.value) >= start)
    .map(option => new Option('Move ' + option.value, option.value)));
}
clipFrom.addEventListener('change', updateClipRange);

function clipData(run) {
  const replay = expedition.replay(run, true);
  const first = Number(clipFrom.value), last = Number(clipEnd.value);
  if (!replay?.trail[first - 1] || !replay.trail[last] || last < first) return null;
  const speed = Number($('garden-speed').value);
  const frame = $('garden-frame').value;
  const trim = $('harvest-highlight-trim').value;
  const frames = [{ board: replay.trail[first - 1].board, hits: [], title: 'Level ' + run.id + ' · Move ' + first }];
  for (let turn = first; turn <= last; turn++) {
    const entry = replay.trail[turn];
    const title = 'Level ' + run.id + ' · Move ' + turn;
    const waves = entry.cascades ?? [];
    for (const [i, wave] of waves.entries()) {
      if ((trim === 'first' && i) || (trim === 'last' && i !== waves.length - 1)) continue;
      frames.push({ ...wave, title: title + ' · Cascade ' + (i + 1) });
    }
    const end = trim === 'first' && waves.length > 1 ? waves[1].board : entry.board;
    frames.push({ board: end, hits: [], title: title + (end === entry.board ? ' · ' + number(entry.score) : '') });
  }
  const custom=$('lost-title-text').value.trim();
  const overlay=$('lost-overlay').value;
  frames.forEach((item, i) => {
    if(custom) item.title=custom+' · '+item.title;
    item.overlay=overlay;
    item.phase=i;
  });
  return { frames, speed, frame, custom, music:$('lost-track').value };
}

const clipSprites = new Map();
function paintReplay(context, step, caption, fraction=0) {
  const { width, height } = context.canvas;
  const size = Math.floor(Math.min(width, height - (caption ? height * .09 : 0)) / 8);
  const boardWidth = size * 8;
  const left = Math.round((width - boardWidth) / 2), top = Math.round((height - boardWidth - (caption ? height * .09 : 0)) / 2);
  const bright = new Set(step.hits);
  context.fillStyle = '#142f2a';
  context.fillRect(0, 0, width, height);
  for (const [index, tile] of step.board.entries()) {
    const col = index % 8, row = Math.floor(index / 8);
    const x = left + col * size, y = top + row * size;
    context.fillStyle = bright.has(index) ? '#ffe68b' : (col + row) % 2 ? '#315145' : '#0e2520';
    context.fillRect(x, y, size, size);
    const id = engine.color(tile);
    if (id < 0) continue;
    const res=size>96?224:96,key=id+':'+res;
    if (!clipSprites.has(key)) clipSprites.set(key, FruitArt.sprite(id,res));
    const squeeze=step.movie && bright.has(index) ? .19*Math.sin(fraction*Math.PI) : 0;
    context.drawImage(clipSprites.get(key),x+size*squeeze/2,y+size*squeeze/2,size*(1-squeeze),size*(1-squeeze));
    if (engine.power(tile)) {
      context.strokeStyle = '#ffe68b';
      context.lineWidth = Math.max(1, size / 18);
      context.strokeRect(x + 1, y + 1, size - 2, size - 2);
    }
  }
  if (step.overlay && step.overlay !== 'off') {
    const t = step.phase + fraction;
    const star = step.overlay==='stars';
    context.save();
    context.fillStyle=star?'#ffda63':'#a3eb75';
    context.textAlign='center';
    context.font='bold '+Math.round(size*.48)+'px sans-serif';
    for(let i=0;i<8;i++) {
      const x=width*(i%2 ? .955 : .045)+Math.sin(t+i)*size*.22;
      const y=((i*1.51+t*.56)%4)*height/4;
      if(star)context.fillText('★',x,y);
      else{context.beginPath();context.ellipse(x,y,size*.09,size*.22,Math.sin(i+t),0,Math.PI*2);context.fill();}
    }
    context.restore();
  }
  if (caption) {
    context.fillStyle = '#e7f3cd';
    context.font = 'bold ' + Math.max(8, Math.round(Math.min(width, height) * .053)) + 'px sans-serif';
    context.textAlign = 'center';
    context.fillText(step.title, width / 2, top + boardWidth + Math.round(height * .065), width - 6);
  }
}

function highlightData(run) {
  const clip = clipData(run);
  if (!clip) return null;
  const ratio = clip.frame === 'square' ? 1 : 1.5;
  const maxFrames = clip.frames.length * 2;
  // Stay within the Android document bridge's existing file-size limit.
  const size = Math.min(176, Math.floor(Math.sqrt(4800000 / (ratio * maxFrames)) / 8) * 8);
  if (size < 64) {
    $('review-highlight-status').textContent = 'Select a shorter range for this GIF.';
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = clip.frame === 'landscape' ? size * ratio : size;
  canvas.height = clip.frame === 'portrait' ? size * ratio : size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const colors = new Map();
  const frames = [];
  for (const step of clip.frames) {
    paintReplay(context, step, clip.custom || $('harvest-highlight-caption').checked);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const frame = new Uint8Array(canvas.width * canvas.height);
    for (let i = 0; i < frame.length; i++) {
      const r = pixels[i * 4], g = pixels[i * 4 + 1], b = pixels[i * 4 + 2];
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      if (!colors.has(key)) {
        let best = Infinity;
        framesPalette.forEach(([red, green, blue], index) => {
          const delta = (red - r) ** 2 + (green - g) ** 2 + (blue - b) ** 2;
          if (delta < best) { colors.set(key, index); best = delta; }
        });
      }
      frame[i] = colors.get(key);
    }
    frames.push(frame);
    if (!step.hits.length) frames.push(frame);
  }
  return forge.gif(frames, canvas.width, canvas.height, framesPalette, Math.round(28 / clip.speed));
}
$('review-highlight').addEventListener('click', () => {
  const bytes = highlightData(activeRun);
  if (!bytes) return;
  const name = 'Fruit-Rush-Highlight.gif';
  if (window.OrchardDevice?.saveHighlight) {
    let body = '';
    for (let i = 0; i < bytes.length; i += 8192) body += String.fromCharCode(...bytes.subarray(i, i + 8192));
    window.OrchardDevice.saveHighlight(btoa(body));
  } else {
    const href = URL.createObjectURL(new Blob([bytes], { type: 'image/gif' }));
    const link = document.createElement('a');
    link.href = href;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 3000);
    $('review-highlight-status').textContent = 'Replay GIF exported.';
  }
});
window.fruitHighlightStatus = message => { $('review-highlight-status').textContent = message; };
window.forgeReview = won => {
  $('review-highlight').hidden = !won || !activeRun?.actions.length || activeRun.actions.length > 64;
  $('review-highlight-status').textContent = '';
  const replay = $('review-highlight').hidden ? null : expedition.replay(activeRun, true);
  const options = replay?.trail.flatMap((entry, index) => index > 0 && entry.cascades?.length
    ? [new Option('Move ' + index + ' · ' + entry.cascades.length + ' cascades', index)] : []) ?? [];
  $('harvest-highlight-turn').replaceChildren(...options);
  if (options.length) $('harvest-highlight-turn').value = options.at(-1).value;
  updateClipRange();
  $('harvest-highlight-tools').hidden = !options.length;
  $('review-highlight').hidden = !options.length;
};

window.forgeBurst = (frame, beat) => {
  if (motionOff() || !supplies.settings.particles || document.body.dataset.graphics === 'economy') return;
  const time = performance.now();
  if (time - visualBurst < 75) return;
  visualBurst = time;
  const layer = $('effects');
  const rect = board.getBoundingClientRect();
  if (!rect.width) return;
  const [center] = frame.hits;
  const flare = document.createElement('span');
  flare.className = 'forge-flare' + (frame.blasts.length ? ' power' : '');
  flare.style.setProperty('--flare-x', (center % 8 + .5) * 12.5 + '%');
  flare.style.setProperty('--flare-y', (Math.floor(center / 8) + .5) * 12.5 + '%');
  flare.style.setProperty('--flare-scale', Math.min(2.3, 1 + beat * .13));
  layer.append(flare);
  flare.addEventListener('animationend', () => flare.remove(), { once: true });
};

window.forgeAudioMode = () => window.OrchardDevice?.audioFocus?.(
  supplies.sound || supplies.settings.music || (window.valleyAudio?.() ?? 0) > 0, supplies.options.audioFocus === 'pause'
);
window.forgeAudioMode();
