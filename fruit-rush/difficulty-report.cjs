'use strict';

const fs = require('node:fs');
const engine = require('./engine.js');
const { reviewStrategies } = require('./forge-core.js');

const output = process.argv[2];
const summary = { levels: engine.TOTAL, clearCounts: { first: 0, wide: 0, goal: 0 }, narrow: [] };
for (let id = 1; id <= engine.TOTAL; id++) {
  const strategies = reviewStrategies(engine.campaign(id));
  for (const item of strategies) if (item.won) summary.clearCounts[item.bias]++;
  const clears = strategies.filter(item => item.won);
  if (clears.length <= 1 || clears.every(item => item.remaining <= 2)) {
    summary.narrow.push({ id, openings: engine.legalMoves(engine.campaign(id).board).length, strategies });
  }
}
const header = 'Difficulty probe: ' + summary.levels + ' campaign boards, three fixed strategies, ' +
  summary.narrow.length + ' flagged for review. A flag indicates limited success under these probes.';
fs.writeFileSync(output, JSON.stringify(summary, null, 2));
console.log(header);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '\n' + header + '\n');
