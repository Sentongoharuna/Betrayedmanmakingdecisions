'use strict';

const assert = require('node:assert/strict');
const engine = require('./engine.js');

const initialBoards = new Set();

for (let id = 1; id <= engine.TOTAL; id++) {
  const level = engine.generate(id);
  const state = engine.createState(level);
  const boardKey = state.board.join('');
  assert.equal(initialBoards.has(boardKey), false, 'Repeated board at level ' + id);
  initialBoards.add(boardKey);
  assert.equal(engine.runs(state.board).length, 0, 'Pre-matched board at level ' + id);
  assert.ok(engine.legalMoves(state.board).length, 'No starting move at level ' + id);

  for (const move of level.solution) {
    assert.ok(engine.play(state, ...move), 'Invalid move at level ' + id);
    assert.equal(engine.runs(state.board).length, 0, 'Unresolved cascade at level ' + id);
    assert.ok(state.board.every(tile => engine.color(tile) < state.colors), 'Bad tile at level ' + id);
    if (engine.complete(state)) break;
  }
  assert.ok(engine.complete(state), 'Unmet objectives at level ' + id);
  assert.ok(state.moves >= 0, 'Move limit exceeded at level ' + id);
}
assert.throws(() => engine.generate(0), RangeError);
assert.throws(() => engine.generate(10001), RangeError);
console.log('Verified 10,000 distinct starting boards and winning routes within the move limits.');
