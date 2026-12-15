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

function highlightData(run) {
  const replay = expedition.replay(run, true);
  if (!replay) return null;
  const offset = Number($('harvest-highlight-turn').value);
  const move = replay.trail[offset];
  const prior = replay.trail[offset - 1];
  if (!prior || !move) return null;
  const size = 144;
  const tileSize = size / 8;
  const frames = [];
  function make(board, hits, intensity) {
    const frame = new Uint8Array(size * size);
    const popping = new Set(hits);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const row = Math.floor(y / tileSize), col = Math.floor(x / tileSize);
      const cell = row * 8 + col, color = engine.color(board[cell]);
      const dx = x % tileSize - 8.5, dy = y % tileSize - 8.5;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const ring = popping.has(cell) && Math.abs(distance - intensity) < 1.3;
      const bright = dx < -1 && dy < -2 && distance < 5;
      frame[y * size + x] = color < 0 ? 15 : ring ? 2 : distance < 6.4 ? bright ? 12 : color === 9 ? 14 : color === 10 ? 13 : 3 + color : (row + col) % 2;
    }
    if ($('harvest-highlight-caption').checked) {
      const title = document.createElement('canvas');
      title.width = size;
      title.height = 14;
      const ctx = title.getContext('2d');
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FRUIT RUSH • LEVEL ' + run.id, size / 2, 10);
      const glyphs = ctx.getImageData(0, 0, size, 14).data;
      for (let i = 0; i < size * 14; i++) frame[i + (size - 14) * size] = glyphs[i * 4 + 3] >= 110 ? 12 : 15;
    }
    frames.push(frame);
  }
  make(prior.board, [], 0);
  const all = (move.cascades ?? []).slice(0, 5);
  const trim = $('harvest-highlight-trim').value;
  const clips = trim === 'first' ? all.slice(0, 1) : trim === 'last' ? all.slice(-1) : all;
  for (const cascade of clips) {
    for (const radius of [4, 8, 11]) make(cascade.board, cascade.hits, radius);
  }
  const end = trim === 'first' && all[1] ? all[1].board : move.board;
  make(end, [], 0);
  make(end, [], 0);
  return forge.gif(frames, size, size, framesPalette, 24);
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
