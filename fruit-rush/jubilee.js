'use strict';

const skins = [
  { id: 'orchard', name: 'Orchard greens', price: 0 },
  { id: 'sunset', name: 'Mango sunset', price: 50 },
  { id: 'lagoon', name: 'Watermelon lagoon', price: 75 },
  { id: 'violet', name: 'Grape twilight', price: 100 }
];
let ghostTrail = null;
let mascotFrame = 0;
let bonusTimer = 0;
let shareReturn = null;

function shopRender() {
  $('jubilee-balance').textContent = '◉ ' + number(journal.coins) + ' gold';
  $('jubilee-items').replaceChildren(...skins.map(skin => {
    const row = document.createElement('div');
    row.className = 'cosmetic-row';
    row.dataset.skin = skin.id;
    const title = document.createElement('strong');
    title.textContent = skin.name;
    const control = document.createElement('button');
    const owned = supplies.cosmetics.includes(skin.id);
    control.disabled = supplies.cosmetic === skin.id || (!owned && journal.coins < skin.price);
    control.textContent = supplies.cosmetic === skin.id ? 'Equipped' : owned ? 'Equip' : number(skin.price) + ' gold';
    control.addEventListener('click', () => {
      if (!supplies.cosmetics.includes(skin.id)) {
        if (journal.coins < skin.price) return;
        journal.coins -= skin.price;
        recordGold(skin.name + ' cosmetic', -skin.price, { cosmetic: skin.name, balanceBefore: journal.coins + skin.price });
        supplies.cosmetics.push(skin.id);
      }
      supplies.cosmetic = skin.id;
      refreshSettings();
      persistSupplies();
      $('gold-total').textContent = number(journal.coins);
      $('jubilee-shop-status').textContent = skin.name + ' equipped.';
      shopRender();
    });
    const preview = document.createElement('button');
    preview.textContent = 'Preview ' + skin.name;
    preview.className = 'cosmetic-preview';
    preview.addEventListener('click', () => window.forgeSkin?.(skin));
    row.append(title, preview, control);
    return row;
  }));
}

function openShop() {
  window.forgeReceipts?.();
  if ($('home').open) $('home').close();
  $('jubilee-shop-status').textContent = '';
  shopRender();
  $('jubilee-shop').showModal();
}

$('home-jubilee').addEventListener('click', openShop);
$('coin-total').addEventListener('click', openShop);
$('jubilee-close').addEventListener('click', () => $('jubilee-shop').close());
$('jubilee-home').addEventListener('click', () => closeToHome('jubilee-shop'));

function bestText(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function firstAttempt() {
  if (practice || level.route || dailyDay !== null || weeklyWeek !== null || progress[level.number] ||
    activeRun.firstAttempt || journal.attempts.includes(level.number)) return;
  activeRun.firstAttempt = true;
  journal.attempts.push(level.number);
  persistSupplies();
}
window.jubileeAttempt = firstAttempt;

window.jubileeScore = score => {
  const target = level.goals.find(goal => goal.type === 'score')?.amount ?? (level.moves * 38);
  const meter = $('jubilee-score');
  meter.max = target;
  meter.value = Math.min(score, target);
  const stars = [0.33, 0.65, 1].filter(threshold => score / target >= threshold).length;
  $('jubilee-stars').textContent = '◆ '.repeat(stars) + '◇ '.repeat(3 - stars);
};

window.jubileeGhost = () => {
  $('ghost-live').hidden = !ghostTrail;
  if (!ghostTrail) return;
  const target = ghostTrail[Math.min(review.moves, ghostTrail.length - 1)].score;
  const delta = state.score - target;
  $('ghost-live').textContent = 'Replay race · move ' + review.moves + ' · ' + number(state.score) +
    ' vs ' + number(target) + ' · ' + (delta === 0 ? 'tied' : number(Math.abs(delta)) + (delta > 0 ? ' ahead' : ' behind'));
};

window.jubileeRound = () => {
  window.jubileeScore(state.score);
  ghostTrail = activeRun.ghost && supplies.race?.id === level.number ? expedition.replay(supplies.race, true)?.trail ?? null : null;
  window.jubileeGhost();
};

window.jubileeBrief = mission => {
  const records = ['standard', 'relaxed', 'sprint'].flatMap(mode => {
    const entry = supplies.timeRecords['campaign:' + mission.number + ':' + mode];
    return entry ? [mode.charAt(0).toUpperCase() + mode.slice(1) + ' ' + bestText(entry)] : [];
  });
  $('brief-records').textContent = records.length ? 'Fastest clears · ' + records.join(' · ') : '';
  $('brief-race').hidden = supplies.race?.id !== mission.number || supplies.race?.day !== null ||
    Boolean(supplies.race?.variant) || pendingMission.day !== null;
  $('brief-tutorial-caption').textContent = supplies.options.language === 'lg' ?
    'Wanyisa ebibala ebiriraanye. Gatta ebibala bisatu ebifaanagana.' : '';
};

$('brief-race').addEventListener('click', () => {
  if ($('brief-race').hidden) return;
  const { id } = pendingMission;
  $('briefing').close();
  start(id, false, null, false, null, null, null, null, { ghost: true });
});

$('review-save-race').addEventListener('click', () => {
  if ($('review-save-race').hidden) return;
  supplies.race = { ...activeRun, actions: activeRun.actions.map(move => move.slice()), deadline: undefined, ghost: false };
  persistSupplies();
  $('review-save-race').textContent = 'Replay race saved';
  $('review-save-race').disabled = true;
});

$('review-practice-timeout').addEventListener('click', () => {
  if (!activeRun.expired || !state.moves) return;
  const run = {
    ...activeRun, practice: true, week: null, expired: false, deadline: undefined, duel: null,
    startedAt: undefined, ghost: false
  };
  const replay = expedition.replay(run);
  if (!replay) return;
  $('result').close();
  start(run.id, true, run.day, false, null, null, null, replay, { run });
  setMessage('Practice from the timeout board. The clock is off.');
});

const shareVariant = $('shareboard-variant');
shareVariant.replaceChildren(new Option('Campaign', 'campaign'),
  ...Object.entries(engine.routeModes).map(([key, mode]) => new Option(mode.title, key)));
function openCodes(source) {
  shareReturn = source;
  if ($(source).open) $(source).close();
  $('shareboard-level').value = pendingMission?.id ?? level.number;
  $('shareboard-clock').value = supplies.options.clock;
  shareVariant.value = level.route?.kind ?? 'campaign';
  $('shareboard-code').value = '';
  $('shareboard-status').textContent = '';
  $('challenge-share').showModal();
}
$('home-shareboard').addEventListener('click', () => openCodes('home'));
$('brief-shareboard').addEventListener('click', () => openCodes('briefing'));
$('shareboard-close').addEventListener('click', () => {
  $('challenge-share').close();
  if (shareReturn === 'briefing') $('briefing').showModal();
  else openHome();
});
$('shareboard-generate').addEventListener('click', () => {
  const code = expedition.packChallenge($('shareboard-level').valueAsNumber, shareVariant.value, $('shareboard-clock').value);
  $('shareboard-code').value = code ?? '';
  $('shareboard-status').textContent = code ? 'Code ready to share · rules v1.' + code.slice(2, 4) + '.' : 'Choose a level from 1 to 10,000.';
});
$('shareboard-send').addEventListener('click', async () => {
  const field = $('shareboard-code');
  if (!expedition.openChallenge(field.value)) return;
  if (window.OrchardDevice) window.OrchardDevice.shareCard(field.value);
  else if (navigator.share) {
    try { await navigator.share({ title: 'Fruit Rush challenge', text: field.value }); } catch {}
  } else {
    field.focus();
    field.select();
    $('shareboard-status').textContent = 'Code selected. Copy it to share.';
  }
});
$('shareboard-open').addEventListener('click', () => {
  const challenge = expedition.openChallenge($('shareboard-code').value);
  if (!challenge) {
    $('shareboard-status').textContent = 'Enter a valid Fruit Rush challenge code.';
    return;
  }
  const variant = challenge.variant === 'campaign' ? undefined : challenge.variant;
  if (challenge.id > unlocked) {
    $('shareboard-status').textContent = 'Unlock this level in your campaign to play the timed challenge.';
    return;
  }
  $('challenge-share').close();
  start(challenge.id, false, null, false, null, null, null, null, { variant, clock: challenge.clock, rules: challenge.rules });
});

function mascotColor() {
  if (level.route?.kind === 'drops' || level.route?.kind === 'delivery') return ['#ec8569', '#ffd783'];
  if (level.route?.kind === 'waterway' || level.route?.kind === 'fork') return ['#54afa2', '#bcf4e6'];
  if (level.route?.kind === 'vines') return ['#86a955', '#d8ef9b'];
  return ['#6fbb65', '#dcf4a3'];
}

function drawMascot(time) {
  const canvas = $('review-mascot');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const hype = supplies.options.mascot === 'adaptive' && (lastJubilee?.[4] || lastJubilee?.[3] >= 3);
  const [body, chest] = mascotColor();
  const progress = Math.min(time / 1200, 1);
  const bounce = -Math.abs(Math.sin(progress * Math.PI * 2)) * (hype ? 28 : 15);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(106, 88 + bounce);
  const ellipse = (x, y, rx, ry, color, rotation = 0) => {
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
    ctx.fill();
  };
  const wing = Math.sin(progress * Math.PI * 5) * .45;
  ellipse(-37, -2, 25, 12, '#397749', -.28 + wing);
  ellipse(37, -2, 25, 12, '#397749', .28 - wing);
  ellipse(0, 16, 36, 42, body, -.1);
  ellipse(2, 27, 25, 27, chest, -.1);
  ellipse(3, -26, 33, 32, body, .16);
  ellipse(-2, -57, 9, 16, chest, -.44);
  ellipse(12, -60, 8, 13, body, .24);
  ellipse(-9, -31, 10, 13, '#ffffed');
  ellipse(18, -34, 10, 13, '#ffffed');
  ellipse(-7, -30, 4, 6, '#263945');
  ellipse(19, -33, 4, 6, '#263945');
  if (hype) {
    ellipse(-21, -18, 6, 3, '#f3aa7c');
    ellipse(25, -21, 6, 3, '#f3aa7c');
  }
  ctx.fillStyle = '#f5b748';
  ctx.beginPath();
  ctx.moveTo(2, -23); ctx.lineTo(28, -17); ctx.lineTo(7, -7); ctx.closePath(); ctx.fill();
  window.harvestOutfit?.(ctx, ellipse);
  ellipse(-9, 57, 12, 4, '#eaa447');
  ellipse(16, 57, 12, 4, '#eaa447');
  ctx.restore();
}

function stopFinale() {
  cancelAnimationFrame(mascotFrame);
  clearInterval(bonusTimer);
  $('result').querySelectorAll('.flying-gold,.sb-fx,.sb-skip,#result-sparks>*').forEach(coin => coin.remove());
  $('review-gold-value').textContent = number(journal.coins);
  $('review-skip-finale').hidden = true;
  $('jubilee-bonus').hidden = true;
  drawMascot(1200);
}
$('review-skip-finale').addEventListener('click', stopFinale);
$('result').addEventListener('close', stopFinale);

window.jubileeReview = (won, gold, moveGold, stars, firstWin) => {
  stopFinale();
  const presentation = supplies.options.ceremony;
  $('review-mascot').hidden = !won || ['coins', 'instant'].includes(presentation);
  const best = supplies.timeRecords[(level.route?.kind ?? 'campaign') + ':' + level.number + ':' + (activeRun.clockMode ?? 'standard')];
  $('review-best-time').hidden = !best || !activeRun.startedAt || weeklyWeek !== null;
  if (best) $('review-best-time').textContent = 'Fastest clear for this timer · ' + bestText(best);
  $('review-first').hidden = !firstWin;
  $('review-first').textContent = firstWin ? '✦ First-attempt medal earned' : '';
  $('review-gold-breakdown').hidden = !gold;
  $('review-gold-breakdown').textContent = gold ? 'Clear +10 · ' + stars + (stars === 1 ? ' star +' : ' stars +') + stars * 5 +
    ' · Spare moves +' + moveGold + ' · Base +' + gold : '';
  $('review-mascot-caption').textContent = won
    ? supplies.options.language === 'lg' ? 'Okoze bulungi!' : (firstWin ? 'First try! Splendid work.' :
      stars >= 3 ? 'Three stars. What a harvest!' : 'Harvest complete!')
    : '';
  $('review-practice-timeout').hidden = !activeRun.expired || !state.moves;
  $('review-save-race').hidden = !won || practice || activeRun.week !== null || activeRun.day !== null || Boolean(level.route) ||
    review.boosted || activeRun.actions.length > 64;
  $('review-save-race').disabled = false;
  $('review-save-race').textContent = 'Save replay race';
  const recap = $('timeout-recap');
  recap.hidden = !activeRun.expired;
  if (activeRun.expired) {
    const missing = state.goals.filter(goal => engine.goalValue(state, goal) < goal.amount);
    recap.replaceChildren(...missing.map(goal => {
      const row = document.createElement('p');
      const cells = [...new Set(engine.goalTargets(state, [goal]))];
      row.textContent = goalPresentation(goal).name + ' · ' + number(goal.amount - engine.goalValue(state, goal)) + ' remaining' +
        (cells.length ? ' · Target tiles ' + cells.slice(0, 6).map(expedition.coordinate).join(', ') + (cells.length > 6 ? '…' : '') : '');
      return row;
    }));
  }
  if (!won || motionOff() || presentation === 'instant') return;
  $('review-skip-finale').hidden = false;
  const start = performance.now();
  function frame(now) {
    drawMascot(now - start);
    if (now - start < 1200 && $('result').open) mascotFrame = requestAnimationFrame(frame);
  }
  if (!$('review-mascot').hidden && supplies.options.mascot !== 'quiet') mascotFrame = requestAnimationFrame(frame);
  else if (!$('review-mascot').hidden) drawMascot(1200);
  if (moveGold && presentation !== 'mascot') {
    $('jubilee-bonus').hidden = false;
    let remaining = moveGold;
    bonusTimer = setInterval(() => {
      $('jubilee-bonus').textContent = 'Harvest bonus · +' + (moveGold - remaining + 1);
      if (--remaining <= 0) clearInterval(bonusTimer);
    }, 95);
  }
};
window.orchardPerformanceChanged = () => refreshSettings();
window.jubileeRound();
if ($('result').open && lastJubilee) window.jubileeReview(...lastJubilee);
