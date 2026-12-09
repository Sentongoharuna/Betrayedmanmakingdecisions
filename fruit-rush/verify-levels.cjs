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

const powerLevel = engine.generate(19);
const powerState = engine.createState(powerLevel);
const before = powerState.moves;
powerState.board[0] |= engine.LINE;
powerState.board[1] |= engine.BURST;
const chain = engine.play(powerState, 0, 1, true);
const firstBlast = chain.frames.find(frame => frame.blasts.length);
assert.deepEqual(new Set(firstBlast.blasts), new Set([0, 1]));
assert.ok(firstBlast.hits.includes(2 * engine.WIDTH + 1));
assert.equal(powerState.moves, before - 1);

const prismState = engine.createState(powerLevel);
const colorToClear = engine.color(prismState.board[1]);
const sameColor = prismState.board.flatMap((tile, i) => engine.color(tile) === colorToClear ? [i] : []);
const prismColor = engine.color(prismState.board[0]);
prismState.board[0] |= engine.PRISM;
prismState.board[1] = colorToClear;
const prism = engine.play(prismState, 0, 1, true);
const prismHits = prism.frames.find(frame => frame.blasts.length).hits;
assert.ok(sameColor.every(i => i === 0 && prismColor !== colorToClear || prismHits.includes(i)));

const frostState = engine.createState({ ...powerLevel, frost: [[0, 2]], crates: [] });
const availableMoves = frostState.moves;
engine.tap(frostState, 0);
assert.equal(frostState.thawed + Number(frostState.frost.has(0)), 1);
if (frostState.frost.has(0)) {
  assert.equal(frostState.frost.get(0), 1);
  engine.tap(frostState, 0);
}
assert.equal(frostState.thawed, 1);
assert.equal(frostState.moves, availableMoves);
const beforeReplant = frostState.board.slice();
assert.ok(engine.replant(frostState));
assert.notDeepEqual(frostState.board, beforeReplant);
assert.equal(frostState.moves, availableMoves);
assert.equal(frostState.thawed, 1);
console.log('Verified power chains, Prism targeting, layered frost, and move-free boosters.');
