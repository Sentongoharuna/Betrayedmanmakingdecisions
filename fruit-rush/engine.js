'use strict';

const FruitEngine = (() => {
  const WIDTH = 8;
  const CELLS = WIDTH * WIDTH;
  const TOTAL = 10000;
  const LINE = 8;
  const EMPTY = -1;
  const color = tile => tile & 7;

  function random(seed) {
    return limit => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return Math.floor(seed / 4294967296 * limit);
    };
  }

  function adjacent(a, b) {
    return Math.abs(a % WIDTH - b % WIDTH) +
      Math.abs(Math.floor(a / WIDTH) - Math.floor(b / WIDTH)) === 1;
  }

  function swap(board, a, b) {
    [board[a], board[b]] = [board[b], board[a]];
  }

  function runs(board) {
    const found = [];
    for (const horizontal of [true, false]) {
      for (let line = 0; line < WIDTH; line++) {
        const at = offset => horizontal ? line * WIDTH + offset : offset * WIDTH + line;
        let start = 0;
        while (start < WIDTH) {
          let end = start + 1;
          const tile = board[at(start)];
          while (end < WIDTH && color(board[at(end)]) === color(tile)) end++;
          if (tile !== EMPTY && end - start >= 3) {
            found.push(Array.from({ length: end - start }, (_, i) => at(start + i)));
          }
          start = end;
        }
      }
    }
    return found;
  }

  function makesRun(board, index) {
    for (const step of [1, WIDTH]) {
      let count = 1;
      for (const direction of [-1, 1]) {
        let previous = index;
        let next = index + direction * step;
        while (next >= 0 && next < CELLS && adjacent(previous, next) &&
               color(board[next]) === color(board[index])) {
          count++;
          previous = next;
          next += direction * step;
        }
      }
      if (count >= 3) return true;
    }
    return false;
  }

  function legalMoves(board) {
    const moves = [];
    for (let a = 0; a < CELLS; a++) {
      for (const b of [a + 1, a + WIDTH]) {
        if (b >= CELLS || !adjacent(a, b)) continue;
        if ((board[a] | board[b]) & LINE) {
          moves.push([a, b]);
        } else if (board[a] !== board[b]) {
          swap(board, a, b);
          if (makesRun(board, a) || makesRun(board, b)) moves.push([a, b]);
          swap(board, a, b);
        }
      }
    }
    return moves;
  }

  function freshBoard(pick, colors) {
    let board;
    do {
      board = [];
      for (let i = 0; i < CELLS; i++) {
        const available = Array.from({ length: colors }, (_, c) => c).filter(c =>
          !(i % WIDTH >= 2 && board[i - 1] === c && board[i - 2] === c) &&
          !(i >= WIDTH * 2 && board[i - WIDTH] === c && board[i - WIDTH * 2] === c));
        board.push(available[pick(available.length)]);
      }
    } while (legalMoves(board).length === 0);
    return board;
  }

  function createState(level) {
    return {
      board: level.board.slice(), crates: new Set(level.crates), colors: level.colors,
      moves: level.moves, score: 0, counts: Array(6).fill(0), broken: 0,
      pick: random(level.refill), goals: level.goals
    };
  }

  function goalValue(state, goal) {
    if (goal.type === 'score') return state.score;
    if (goal.type === 'crate') return state.broken;
    return state.counts[goal.color];
  }

  function complete(state) {
    return state.goals.length > 0 && state.goals.every(goal => goalValue(state, goal) >= goal.amount);
  }

  function play(state, a, b, animate = false) {
    if (state.moves < 1 || !Number.isInteger(a) || !Number.isInteger(b) ||
        a < 0 || b < 0 || a >= CELLS || b >= CELLS || !adjacent(a, b)) return null;
    const board = state.board;
    swap(board, a, b);
    const activated = [a, b].filter(index => board[index] & LINE);
    let matched = runs(board);
    if (!activated.length && !matched.length) {
      swap(board, a, b);
      return null;
    }

    const frames = [];
    state.moves--;
    if (animate) frames.push({ board: board.slice(), crates: [...state.crates], hits: [], moved: [] });
    let combo = 0;
    while (matched.length || (combo === 0 && activated.length)) {
      const hits = new Set(matched.flat());
      if (combo === 0) activated.forEach(index => hits.add(index));
      const blasts = [...hits].filter(index => board[index] & LINE);
      const fired = new Set();
      for (const index of blasts) {
        if (fired.has(index)) continue;
        fired.add(index);
        const row = Math.floor(index / WIDTH) * WIDTH;
        const column = index % WIDTH;
        for (let offset = 0; offset < WIDTH; offset++) {
          for (const cell of [row + offset, column + offset * WIDTH]) {
            if (!hits.has(cell) && (board[cell] & LINE)) blasts.push(cell);
            hits.add(cell);
          }
        }
      }

      const charged = new Set();
      for (const line of matched.filter(line => line.length >= 4)) {
        const candidates = combo === 0 ? [b, a, ...line] : line;
        const index = candidates.find(cell => line.includes(cell) && !fired.has(cell) && !charged.has(cell));
        if (index !== undefined) charged.add(index);
      }
      combo++;
      if (animate) frames.push({ board: board.slice(), crates: [...state.crates], hits: [...hits], moved: [] });
      for (const index of hits) {
        state.counts[color(board[index])]++;
        if (state.crates.delete(index)) state.broken++;
        board[index] = charged.has(index) ? color(board[index]) | LINE : EMPTY;
      }
      state.score += hits.size * 10 * combo;
      const moved = [];
      for (let column = 0; column < WIDTH; column++) {
        let dest = (WIDTH - 1) * WIDTH + column;
        for (let src = dest; src >= 0; src -= WIDTH) {
          if (board[src] === EMPTY) continue;
          board[dest] = board[src];
          if (src !== dest) moved.push(dest);
          dest -= WIDTH;
        }
        for (; dest >= 0; dest -= WIDTH) {
          board[dest] = state.pick(state.colors);
          moved.push(dest);
        }
      }
      if (animate) frames.push({ board: board.slice(), crates: [...state.crates], hits: [], moved });
      matched = runs(board);
    }
    const shuffled = legalMoves(board).length === 0 && state.moves > 0 && !complete(state);
    if (shuffled) {
      state.board = freshBoard(state.pick, state.colors);
      if (animate) frames.push({ board: state.board.slice(), crates: [...state.crates], hits: [], moved: [] });
    }
    return { frames, combo, shuffled };
  }

  function generate(levelNumber) {
    if (!Number.isInteger(levelNumber) || levelNumber < 1 || levelNumber > TOTAL) {
      throw new RangeError('Choose a level from 1 to 10,000.');
    }
    const orchard = Math.floor((levelNumber - 1) / 100) + 1;
    const rank = Math.min(4, Math.floor((orchard - 1) / 20));
    const colors = levelNumber <= 12 ? 5 : 6;
    const kind = levelNumber <= 3 ? levelNumber - 1 : (levelNumber - 1) % 4;
    const pick = random(Math.imul(levelNumber, 0x9e3779b1));
    const board = freshBoard(pick, colors);
    const crates = new Set();
    const crateLevel = levelNumber >= 3 && kind >= 2;
    if (crateLevel) {
      while (crates.size < 7 + rank * 2) crates.add(pick(CELLS));
    }

    const steps = 7 + rank + pick(3);
    const level = {
      number: levelNumber, orchard, board, crates: [...crates], colors, goals: [],
      moves: steps + (levelNumber <= 12 ? 10 : 8 - rank), refill: pick(4294967296)
    };
    // Derive objectives from one reproducible winning route through the actual engine.
    const trial = createState(level);
    const solution = [];
    for (let turn = 0; turn < steps; turn++) {
      const moves = legalMoves(trial.board);
      if (!moves.length) break;
      const move = moves[pick(moves.length)];
      play(trial, ...move);
      solution.push(move);
    }
    const ratio = levelNumber <= 12 ? 0.55 : 0.62 + rank * 0.065;
    const [first, second] = trial.counts.map((_, index) => index)
      .sort((a, b) => trial.counts[b] - trial.counts[a]);
    const fruitGoal = c => ({ type: 'fruit', color: c, amount: Math.max(1, Math.floor(trial.counts[c] * ratio)) });
    const scoreGoal = { type: 'score', amount: Math.max(30, Math.floor(trial.score * ratio / 10) * 10) };
    const crateGoal = trial.broken > 0
      ? { type: 'crate', amount: Math.max(1, Math.ceil(trial.broken * ratio)) }
      : scoreGoal;
    level.goals = [
      [scoreGoal], trial.counts[second] ? [fruitGoal(first), fruitGoal(second)] : [fruitGoal(first)],
      [crateGoal, fruitGoal(first)], [crateGoal, fruitGoal(second)].filter(goal => goal.type !== 'fruit' || trial.counts[second])
    ][kind];
    level.solution = solution;
    return level;
  }

  return { WIDTH, CELLS, TOTAL, LINE, color, adjacent, runs, legalMoves, createState, generate, play, complete, goalValue };
})();

if (typeof module !== 'undefined') module.exports = FruitEngine;
