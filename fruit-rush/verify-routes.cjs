'use strict';
const assert=require('node:assert/strict');
const engine=require('./engine');
const {workerData,parentPort}=require('node:worker_threads');
let count=0;
for (let id = workerData.first; id <= engine.TOTAL; id+=workerData.stride) {
  const base = engine.generate(id);
  for (const mode of Object.keys(engine.routeModes)) {
    const level = engine.routeLevel(base, mode);
    const state = engine.createState(level);
    assert.ok(level.goals[0].amount > 0, id + ' ' + mode + ' has a target');
    for (const move of level.solution) {
      assert.ok(engine.play(state, ...move), id + ' ' + mode + ' route move');
      if (engine.complete(state)) break;
    }
    assert.ok(engine.complete(state), id + ' ' + mode + ' route goal');
    count++;
  }
}
parentPort.postMessage(count);
