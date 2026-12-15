'use strict';

const dayNumber = () => FruitJournal.dayNumber();
const currentWeek = () => expedition.weekOf(dayNumber());
const expeditionRecord = supplies.expedition;
let pendingBackup = null;
let replayFrames = [];
let replayIndex = 0;

function closeToHome(id) {
  $(id).close();
  openHome();
}

function orderTitle(task) {
  if (task.kind === 'fruit') return 'Collect ' + task.target + ' ' + nutrition.fruits[task.fruit].name + ' in a win';
  if (task.kind === 'cascade') return 'Land a ' + task.target + '× cascade in a win';
  return 'Win a level without assists';
}

function insertCard(card) {
  const index = expeditionRecord.cards.findIndex(item => item.week === card.week &&
    item.team === card.team && item.name.toLowerCase() === card.name.toLowerCase());
  const duplicate = [expeditionRecord.latest, ...expeditionRecord.cards].some(item => item && item.week === card.week &&
    item.team === card.team && item.name.toLowerCase() !== card.name.toLowerCase() &&
    expedition.proof(item) === expedition.proof(card));
  if (duplicate) return false;
  if (index < 0) {
    if (expeditionRecord.cards.length >= 100) return false;
    expeditionRecord.cards.push(card);
  } else {
    if (compareRuns(card, expeditionRecord.cards[index]) <= 0) return false;
    expeditionRecord.cards[index] = card;
  }
  return true;
}

function renderLeaderboard() {
  const week = currentWeek();
  const scoreRows = expeditionRecord.cards.filter(card => card.week === week);
  const best = expeditionRecord.latest;
  if (best?.week === week) {
    const existing = scoreRows.findIndex(card => card.name.toLowerCase() === best.name.toLowerCase() && card.team === best.team);
    if (existing < 0) scoreRows.push(best);
    else if (compareRuns(best, scoreRows[existing]) > 0) scoreRows[existing] = best;
  }
  scoreRows.sort((a, b) => compareRuns(b, a));
  $('weekly-rank').replaceChildren(...scoreRows.map(card => {
    const row = document.createElement('li');
    row.textContent = card.name + ' · ' + number(card.score) + ' points · ' + card.moves + ' moves left' +
      (card.team ? ' · Team ' + card.team : '');
    return row;
  }));
  const team = expeditionRecord.team;
  const seen = new Set();
  const entries = scoreRows.filter(card => {
    if (card.team !== team || seen.has(expedition.proof(card))) return false;
    seen.add(expedition.proof(card));
    return true;
  });
  const stars = entries.reduce((sum, card) => sum + card.stars, 0);
  const milestones = [6, 12, 24];
  const milestone = milestones.find(value => stars < value);
  const earned = milestones.findIndex((value, index) => stars >= value && !expeditionRecord.teamRewards.includes(week * 3 + index));
  $('team-claim').hidden = !team || best?.week !== week || best.team !== team || earned < 0;
  $('team-claim').dataset.reward = String(earned);
  $('team-progress').textContent = team ? 'Team ' + team + ' · ' + stars + ' stars from ' + entries.length +
    ' shared results · ' + (milestone ? 'Next milestone ' + milestone + ' stars' : 'All milestones reached') :
    'Enter the same team code as friends and exchange result cards to build a shared star total.';
}

function showExpedition() {
  const day = dayNumber();
  const week = currentWeek();
  const localChoice = expeditionRecord.orderDay === day ? expeditionRecord.orderKind : 'fruit';
  $('order-pick').replaceChildren(...['fruit', 'cascade', 'clean'].map(kind => new Option(orderTitle(expedition.order(day, kind)), kind)));
  $('order-pick').value = localChoice;
  const orderDone = expeditionRecord.orders.includes(day);
  $('order-pick').disabled = orderDone;
  $('order-status').textContent = orderDone ? 'Completed today.' : 'Reward · 1 Harvest booster';
  const stamps = expeditionRecord.stamps.length;
  const fill = stamps && stamps % 5 === 0 && !expeditionRecord.stamps.includes(day) ? 0 : stamps % 5 || (stamps ? 5 : 0);
  $('stamp-card').replaceChildren(...Array.from({ length: 5 }, (_, index) => {
    const stamp = document.createElement('span');
    stamp.className = index < fill ? 'stamped' : '';
    stamp.textContent = index < fill ? '★' : '☆';
    stamp.setAttribute('aria-label', index < fill ? 'Earned stamp' : 'Open slot');
    return stamp;
  }));
  $('stamp-status').textContent = number(stamps) + ' lifetime stamps · Five stamps earn one Replant and one +3 moves.';
  $('weekly-info').textContent = 'Board ' + number(expedition.weeklyLevel(week)) + ' · Same starting board and no boosters for every player.';
  $('weekly-name').value = expeditionRecord.player;
  $('weekly-team').value = expeditionRecord.team;
  $('weekly-export').disabled = expeditionRecord.latest?.week !== week;
  $('weekly-card').value = '';
  $('weekly-status').textContent = 'Imported scores are replayed against this week’s board.';
  renderLeaderboard();
  $('expedition').showModal();
}

$('home-expedition').addEventListener('click', () => {
  $('home').close();
  showExpedition();
});
$('expedition-close').addEventListener('click', () => $('expedition').close());
$('expedition-home').addEventListener('click', () => closeToHome('expedition'));
$('order-pick').addEventListener('change', () => {
  expeditionRecord.orderDay = dayNumber();
  expeditionRecord.orderKind = $('order-pick').value;
  persistSupplies();
});
$('team-claim').addEventListener('click', () => {
  renderLeaderboard();
  const button = $('team-claim');
  if (button.hidden) return;
  expeditionRecord.teamRewards.push(currentWeek() * 3 + Number(button.dataset.reward));
  supplies.harvest++;
  persistSupplies();
  renderLeaderboard();
  $('weekly-status').textContent = 'Team milestone earned. One Harvest added.';
});
$('weekly-play').addEventListener('click', () => {
  $('expedition').close();
  startWeekly(currentWeek());
});
for (const [field, property, format] of [['weekly-name', 'player', expedition.playerName], ['weekly-team', 'team', expedition.teamName]]) {
  $(field).addEventListener('change', () => {
    expeditionRecord[property] = format($(field).value);
    $(field).value = expeditionRecord[property];
    persistSupplies();
    renderLeaderboard();
  });
}
$('weekly-export').addEventListener('click', () => {
  const best = expeditionRecord.latest;
  if (best?.week !== currentWeek()) return;
  best.name = expedition.playerName($('weekly-name').value);
  best.team = expedition.teamName($('weekly-team').value);
  expeditionRecord.player = best.name;
  expeditionRecord.team = best.team;
  $('weekly-card').value = JSON.stringify(best);
  persistSupplies();
  renderLeaderboard();
  $('weekly-status').textContent = 'Result card ready to share.';
});
$('weekly-import').addEventListener('click', () => {
  const text = $('weekly-card').value;
  try {
    const card = text.length <= 20000 ? expedition.verifyCard(JSON.parse(text), currentWeek()) : null;
    if (!card) throw new Error('Invalid card');
    $('weekly-status').textContent = insertCard(card) ? 'Verified result imported.' : 'This run is already on the board, a stronger result is saved, or the board is full.';
    persistSupplies();
    renderLeaderboard();
  } catch {
    $('weekly-status').textContent = 'Choose a valid result card from this week’s challenge.';
  }
});
$('weekly-share').addEventListener('click', async () => {
  const text = $('weekly-card').value;
  if (!text) {
    $('weekly-status').textContent = 'Create a result card first.';
    return;
  }
  if (window.OrchardDevice) window.OrchardDevice.shareCard(text);
  else if (navigator.share) {
    try { await navigator.share({ title: 'Fruit Rush result', text }); } catch {}
  } else {
    $('weekly-card').focus();
    $('weekly-card').select();
    $('weekly-status').textContent = 'Card selected. Copy it to share.';
  }
});

function acceptBackup(text) {
  pendingBackup = expedition.parseBackup(text);
  $('backup-confirm').hidden = !pendingBackup;
  $('backup-status').textContent = pendingBackup ?
    number(Object.keys(pendingBackup.progress).length) + ' saved campaign levels. Restoring replaces the current save.' :
    'This file is not a valid Fruit Rush backup.';
}
window.fruitBackupReceived = acceptBackup;
window.fruitBackupStatus = message => { $('backup-status').textContent = message; };
$('home-backup').addEventListener('click', () => {
  pendingBackup = null;
  $('backup-confirm').hidden = true;
  $('backup-status').textContent = '';
  $('home').close();
  $('backup').showModal();
});
$('backup-close').addEventListener('click', () => $('backup').close());
$('backup-home').addEventListener('click', () => closeToHome('backup'));
$('backup-save').addEventListener('click', () => {
  const text = JSON.stringify(saveEnvelope());
  if (window.OrchardDevice) {
    window.OrchardDevice.saveBackup(text);
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Fruit-Rush-Save.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  $('backup-status').textContent = 'Backup prepared.';
});
$('backup-load').addEventListener('click', () => {
  if (window.OrchardDevice) window.OrchardDevice.openBackup();
  else $('backup-file').click();
});
$('backup-file').addEventListener('change', async () => {
  const input = $('backup-file');
  const file = input.files[0];
  if (file) {
    try { acceptBackup(file.size < 4500000 ? await file.text() : ''); }
    catch { $('backup-status').textContent = 'The file could not be read.'; }
  }
  input.value = '';
});
$('backup-confirm').addEventListener('click', () => {
  if (!pendingBackup) return;
  try {
    localStorage.setItem(slotKey, JSON.stringify(pendingBackup));
    location.reload();
  } catch {
    $('backup-status').textContent = 'The selected backup could not be saved on this device.';
  }
});

function renderReplay() {
  const frame = replayFrames[replayIndex];
  const before = $('replay-before').checked && frame.before;
  const cells = before || frame.board;
  $('replay-detail').textContent = frame.label + ' · Step ' + replayIndex + ' / ' + (replayFrames.length - 1) +
    ' · ' + number(frame.score) + ' points after the move · ' + frame.moves + ' moves left';
  $('replay-board').replaceChildren(...cells.map((tile, index) => {
    const cell = document.createElement('span');
    const targeted = Boolean(before && frame.hits.includes(index));
    cell.className = 'cell replay-tile' + (targeted ? ' drill-hit' : '');
    cell.append(fruit(engine.color(tile)));
    if (targeted) cell.setAttribute('aria-label', 'Hit ' + expedition.coordinate(index));
    return cell;
  }));
  $('replay-prev').disabled = replayIndex === 0;
  $('replay-next').disabled = replayIndex === replayFrames.length - 1;
}

$('review-replay').addEventListener('click', () => {
  const run = expedition.replay(activeRun, true);
  if (!run) return;
  replayFrames = run.trail;
  replayIndex = replayFrames.length - 1;
  renderReplay();
  $('move-replay').showModal();
});
$('replay-close').addEventListener('click', () => $('move-replay').close());
$('replay-before').addEventListener('change', renderReplay);
$('replay-prev').addEventListener('click', () => { replayIndex--; renderReplay(); });
$('replay-next').addEventListener('click', () => { replayIndex++; renderReplay(); });
$('replay-impact').addEventListener('click', () => {
  replayIndex = replayFrames.reduce((best, frame, index) =>
    frame.hits.length > replayFrames[best].hits.length ? index : best, 0);
  $('replay-before').checked = true;
  renderReplay();
});

function selectedLoadout() {
  if ($('giant-prep').hidden || $('brief-giant').value === '') return null;
  return {
    fruit: Number($('brief-giant').value),
    mode: $('brief-style').value === '' ? null : Number($('brief-style').value),
    placement: $('brief-placement-label').hidden ? 'center' : $('brief-placement').value
  };
}

function updateLoadout() {
  const slot = Number($('loadout-slot').value);
  const saved = supplies.loadouts[slot];
  $('loadout-save').disabled = !selectedLoadout();
  $('loadout-apply').disabled = !saved;
  $('loadout-status').textContent = saved ? 'Saved · ' + nutrition.fruits[saved.fruit].name + ' · ' +
    (saved.mode === null ? 'Original Giant' : nutrition.talents[saved.fruit].modes[saved.mode].name) : 'Slot is empty.';
}

$('loadout-slot').addEventListener('change', updateLoadout);
$('loadout-save').addEventListener('click', () => {
  const selection = selectedLoadout();
  if (!selection) return;
  supplies.loadouts[Number($('loadout-slot').value)] = selection;
  persistSupplies();
  updateLoadout();
});
$('loadout-apply').addEventListener('click', () => {
  const saved = supplies.loadouts[Number($('loadout-slot').value)];
  if (!saved) return;
  if ($('giant-prep').hidden || ![...$('brief-giant').options].some(option => option.value === String(saved.fruit))) {
    $('loadout-status').textContent = 'This fruit or a Giant Fruit charge is unavailable on this board.';
    return;
  }
  $('brief-giant').value = saved.fruit;
  updateGiantPreview();
  const mode = saved.mode === null ? '' : String(saved.mode);
  if (![...$('brief-style').options].some(option => option.value === mode)) {
    $('brief-giant').value = '';
    updateGiantPreview();
    $('loadout-status').textContent = 'This attack style is still locked.';
    return;
  }
  $('brief-style').value = mode;
  updateGiantPreview(false);
  if ([...$('brief-placement').options].some(option => option.value === saved.placement)) $('brief-placement').value = saved.placement;
  updateLoadout();
  $('loadout-status').textContent = 'Loadout equipped for this level. A charge is used when the level starts.';
});

function suggestAdvantage(mission) {
  if (!mission.field) {
    $('brief-advice').textContent = '';
    return;
  }
  const { advantage, alternate } = mission.field;
  const cross = advantage.type === 'crossbeam' ? advantage : alternate;
  const row = Math.floor(cross.cell / engine.WIDTH);
  const matches = [...new Set([...mission.crates, ...mission.frost.map(([cell]) => cell), ...mission.nectar])]
    .filter(cell => cell % engine.WIDTH === cross.cell % engine.WIDTH || Math.floor(cell / engine.WIDTH) === row).length;
  $('brief-advice').textContent = matches ? 'The Crossbeam starts in line with ' + matches +
    ' terrain tiles. Swap it towards the blockers you need.' : 'An extra move gives you time to build a larger match.';
}
