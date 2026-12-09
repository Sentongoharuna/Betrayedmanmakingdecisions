'use strict';

const engine = FruitEngine;
const $ = id => document.getElementById(id);
const fruitNames = ['Berry', 'Mango', 'Guava', 'Plum', 'Blueberry', 'Peach'];
const regions = ['Sunrise Grove', 'Mango Hills', 'Rainwater Valley', 'Plum Ridge', 'Azure Terraces',
  'Peach Highlands', 'Firefly Fields', 'Moonlit Canopy', 'Amber Coast', 'Starlight Orchard'];
const saveKey = 'fruit-rush-campaign-v1';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const formatter = new Intl.NumberFormat('en');
const number = value => formatter.format(value);
const delay = time => new Promise(resolve => setTimeout(resolve, reducedMotion.matches ? 0 : time));

let progress = {};
try {
  const saved = JSON.parse(localStorage.getItem(saveKey));
  for (const [index, stars] of Object.entries(saved || {})) {
    const id = Number(index);
    if (Number.isInteger(id) && String(id) === index && id >= 1 && id <= engine.TOTAL &&
        Number.isInteger(stars) && stars >= 1 && stars <= 3) progress[id] = stars;
  }
} catch {
  // Storage may be unavailable in a restricted browser session.
}
let unlocked = firstUncleared();
let level;
let state;
let practice = false;
let selected = -1;
let hinted = [];
let busy = false;
let finished = false;
let pointer = null;
let suppressClick = false;
let orchardShown = 1;
let resultAction;

function firstUncleared() {
  let next = 1;
  while (progress[next] && next < engine.TOTAL) next++;
  return next;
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
  cell.append(fruit(0));
  cell.tabIndex = i === 0 ? 0 : -1;
  board.append(cell);
  return cell;
});

function renderBoard(values = state.board, crates = state.crates, hits = [], moved = []) {
  const boxed = new Set(crates);
  const popping = new Set(hits);
  const falling = new Set(moved);
  cells.forEach((cell, index) => {
    const c = engine.color(values[index]);
    const charged = (values[index] & engine.LINE) !== 0;
    const row = Math.floor(index / engine.WIDTH);
    const col = index % engine.WIDTH;
    cell.className = 'cell';
    cell.classList.toggle('alt', (row + col) % 2 === 1);
    cell.classList.toggle('crate', boxed.has(index));
    cell.classList.toggle('charged', charged);
    cell.classList.toggle('selected', selected === index);
    cell.classList.toggle('hinted', hinted.includes(index));
    cell.classList.toggle('hit', popping.has(index));
    cell.classList.toggle('fall', falling.has(index));
    cell.firstChild.dataset.color = c;
    cell.setAttribute('aria-pressed', String(selected === index));
    cell.setAttribute('aria-label',
      (charged ? 'Charged ' : '') + fruitNames[c] + (boxed.has(index) ? ' on crate' : '') +
      ', row ' + (row + 1) + ', column ' + (col + 1));
  });
}

function renderGoals(container) {
  container.replaceChildren(...state.goals.map(goal => {
    const row = document.createElement('div');
    row.className = 'goal';
    const label = document.createElement('span');
    label.className = 'goal-label';
    const icon = document.createElement('span');
    icon.className = 'mini';
    icon.setAttribute('aria-hidden', 'true');
    if (goal.type === 'fruit') icon.append(fruit(goal.color));
    else icon.textContent = goal.type === 'crate' ? '▧' : '✦';
    const name = goal.type === 'fruit' ? fruitNames[goal.color] : goal.type === 'crate' ? 'Crates' : 'Score';
    label.append(icon, name);
    const amount = document.createElement('b');
    const current = engine.goalValue(state, goal);
    amount.textContent = current >= goal.amount ? '✓ ' + number(goal.amount) : number(current) + ' / ' + number(goal.amount);
    row.append(label, amount);
    return row;
  }));
}

function renderStats() {
  $('world').textContent = 'Orchard ' + level.orchard;
  $('progress').textContent = number(Object.keys(progress).length);
  $('orchard-progress').value = clearedIn(level.orchard);
  $('region').textContent = regions[Math.floor((level.orchard - 1) / 10)].toUpperCase();
  $('level-title').textContent = 'Level ' + number(level.number);
  $('practice-badge').hidden = !practice;
  $('moves').textContent = state.moves;
  $('moves').parentElement.classList.toggle('low', state.moves <= 4);
  $('score').textContent = number(state.score);
  renderGoals($('goals'));
  renderGoals($('mobile-goals'));
}

function setMessage(message) {
  $('message').textContent = message;
}

function start(id, isPractice = false) {
  level = engine.generate(id);
  state = engine.createState(level);
  practice = isPractice;
  selected = -1;
  hinted = [];
  busy = false;
  finished = false;
  pointer = null;
  $('hint').disabled = false;
  $('retry').disabled = false;
  $('map-open').disabled = false;
  renderStats();
  renderBoard();
  setMessage(id === 1 ? 'Swap fruits to match three.' : 'Meet the goals before moves run out.');
}

function clearSelection() {
  selected = -1;
  hinted = [];
}

function focusCell(index) {
  for (const cell of cells) cell.tabIndex = -1;
  cells[index].tabIndex = 0;
  cells[index].focus({ preventScroll: true });
}

function activate(index) {
  if (busy || finished) return;
  if (selected !== -1 && engine.adjacent(selected, index)) {
    void trySwap(selected, index);
    return;
  }
  hinted = [];
  selected = selected === index ? -1 : index;
  renderBoard();
}

async function trySwap(a, b) {
  if (busy || finished) return;
  clearSelection();
  const result = engine.play(state, a, b, true);
  if (!result) {
    renderBoard();
    setMessage('That swap needs a match.');
    return;
  }
  busy = true;
  $('moves').textContent = state.moves;
  $('hint').disabled = true;
  $('retry').disabled = true;
  $('map-open').disabled = true;
  setMessage(result.shuffled ? 'Fresh board' : result.combo > 1 ? result.combo + '× cascade!' : 'Good match!');
  for (const [index, frame] of result.frames.entries()) {
    renderBoard(frame.board, frame.crates, frame.hits, frame.moved);
    await delay(index === 0 ? 75 : frame.hits.length ? 146 : 166);
  }
  renderBoard();
  renderStats();
  busy = false;
  $('hint').disabled = false;
  $('retry').disabled = false;
  $('map-open').disabled = false;
  if (engine.complete(state)) finish(true);
  else if (!state.moves) finish(false);
}

function finish(won) {
  finished = true;
  $('hint').disabled = true;
  const stars = state.moves >= 6 ? 3 : state.moves >= 3 ? 2 : 1;
  if (won && !practice) {
    progress[level.number] = Math.max(progress[level.number] || 0, stars);
    unlocked = firstUncleared();
    try {
      localStorage.setItem(saveKey, JSON.stringify(progress));
    } catch {
      setMessage('Progress is saved for this session.');
    }
    renderStats();
  }
  $('result-mark').textContent = won ? '✦' : '↻';
  const last = level.number === engine.TOTAL;
  $('result-title').textContent = won ? (last && !practice ? 'Campaign complete!' : 'Level cleared!') : 'Out of moves';
  const summary = number(state.score) + ' points' + (won ? ' · ' + '★'.repeat(stars) : '');
  $('result-detail').textContent = summary + (won && practice ? ' · Practice' : '');
  if (won && !last) {
    $('result-play').textContent = 'Next level';
    resultAction = () => start(level.number + 1, practice);
  } else {
    $('result-play').textContent = 'Play again';
    resultAction = () => start(level.number, practice);
  }
  $('result').showModal();
}

function cellFrom(event) {
  const node = event.target.closest('.cell');
  return node && board.contains(node) ? Number(node.dataset.index) : null;
}

board.addEventListener('click', event => {
  const index = cellFrom(event);
  if (index === null || (suppressClick && event.detail > 0)) return;
  focusCell(index);
  activate(index);
});

board.addEventListener('pointerdown', event => {
  const index = cellFrom(event);
  if (busy || finished || !event.isPrimary || event.button !== 0 || index === null) return;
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
    void trySwap(index, end);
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
  if (next >= 0 && next < engine.CELLS && engine.adjacent(index, next)) focusCell(next);
});

$('hint').addEventListener('click', () => {
  if (finished || busy) return;
  selected = -1;
  hinted = engine.legalMoves(state.board)[0] || [];
  renderBoard();
  setMessage(hinted.length ? 'Swap the highlighted fruits.' : 'No swap is available.');
});
$('retry').addEventListener('click', () => start(level.number, practice));

function clearedIn(orchard) {
  const first = (orchard - 1) * 100 + 1;
  let count = 0;
  for (let id = first; id < first + 100; id++) if (progress[id]) count++;
  return count;
}

const orchardSelect = $('orchard');
for (let i = 1; i <= 100; i++) orchardSelect.add(new Option(i, i));
const levelButtons = $('levels');
function showOrchard(id) {
  orchardShown = id;
  orchardSelect.value = id;
  $('prev-orchard').disabled = id === 1;
  $('next-orchard').disabled = id === 100;
  $('map-status').textContent = clearedIn(id) + ' of 100 cleared';
  const first = (id - 1) * 100 + 1;
  const grid = document.createDocumentFragment();
  for (let current = first; current < first + 100; current++) {
    const button = document.createElement('button');
    button.textContent = current;
    button.disabled = current > unlocked;
    if (progress[current]) button.className = 'cleared';
    if (current === level.number && !practice) button.setAttribute('aria-current', 'true');
    const label = progress[current] ? ', ' + progress[current] + ' stars' : current > unlocked ? ', locked' : '';
    button.setAttribute('aria-label', 'Level ' + number(current) + label);
    button.addEventListener('click', () => {
      $('map').close();
      start(current);
    });
    grid.append(button);
  }
  levelButtons.replaceChildren(grid);
  levelButtons.scrollTop = 0;
}

function openMap() {
  showOrchard(level.orchard);
  $('practice-level').value = level.number;
  $('map').showModal();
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
  start(id, true);
});
$('result-map').addEventListener('click', () => {
  $('result').close();
  openMap();
});
$('result-play').addEventListener('click', () => {
  $('result').close();
  resultAction();
});

start(unlocked);
