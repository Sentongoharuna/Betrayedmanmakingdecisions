'use strict';

const assert = require('node:assert/strict');
const engine = require('./engine.js');

// Independent level groups run concurrently. Node waits for every worker before exiting.
const {Worker}=require('node:worker_threads');
const stride=Math.max(1,Math.min(4,require('node:os').availableParallelism()-1));
let verified=0,finishedGroups=0;
for(let first=1;first<=stride;first++){
  const worker=new Worker(require.resolve('./verify-routes.cjs'),{workerData:{first,stride}});
  worker.once('message',count=>{verified+=count;});
  worker.once('exit',status=>{
    assert.equal(status,0);
    if(++finishedGroups===stride){
      assert.equal(verified,engine.TOTAL*Object.keys(engine.routeModes).length);
      console.log('Verified '+verified.toLocaleString('en-US')+' solvable side missions.');
    }
  });
}
const initialBoards = new Set();

for (let id = 1; id <= engine.TOTAL; id++) {
  const level = engine.generate(id);
  const state = engine.createState(level);
  if (level.mystery) assert.ok(level.goals.some(goal => goal.type === 'nectar'));
  if (id >= 24 && id % 6 === 0) assert.ok(level.goals.some(goal => goal.type === 'nutrition'));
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
  assert.ok(engine.trialValue(state, level.field.trial) >= level.field.trial.target, 'Field trial unreachable at level ' + id);
  assert.notEqual(level.field.trial.type, level.field.mastery.type);
  assert.ok(engine.trialValue(state, level.field.mastery) >= level.field.mastery.target, 'Mastery unreachable at level ' + id);
  assert.notEqual(level.field.advantage.type, level.field.alternate.type);
  for (const advantage of [level.field.advantage, level.field.alternate]) {
    const assisted = engine.createState(level);
    engine.applyAdvantage(assisted, advantage);
    assert.deepEqual(assisted.board.map(engine.color), level.board.map(engine.color));
    if (advantage.type === 'moves') assert.equal(assisted.moves, level.moves + 1);
    else assert.equal(engine.power(assisted.board[advantage.cell]), engine.LINE);
  }
  assert.ok(state.moves >= 0, 'Move limit exceeded at level ' + id);
}
assert.throws(() => engine.generate(0), RangeError);
assert.throws(() => engine.generate(10001), RangeError);
console.log('Verified 10,000 distinct starting boards with achievable field trials and valid optional advantages.');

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

const journalEngine = require('./journal.js');
const startDay = journalEngine.dayNumber(new Date(2026, 0, 1));
const dailyBoards = new Set();
for (let day = startDay; day < startDay + 366; day++) {
  const daily = engine.generateDaily(day);
  const key = daily.board.join('');
  assert.ok(!dailyBoards.has(key) && !initialBoards.has(key));
  dailyBoards.add(key);
  assert.deepEqual(engine.generateDaily(day), daily);
  assert.ok(daily.goals.some(goal => goal.type === 'nectar'));
  const dailyState = engine.createState(daily);
  for (const move of daily.solution) {
    assert.ok(engine.play(dailyState, ...move));
    if (engine.complete(dailyState)) break;
  }
  assert.ok(engine.complete(dailyState), 'Unsolved daily puzzle ' + day);
}

const nectarState = engine.createState({ ...powerLevel, nectar: [1, 8] });
engine.tap(nectarState, 0);
assert.equal(nectarState.collected, 2);
assert.equal(nectarState.nectar.size, 0);
nectarState.moves = 0;
assert.equal(engine.extend(nectarState), true);
assert.equal(nectarState.moves, 3);
assert.equal(engine.extend(nectarState), false);

const journal = journalEngine.read();
assert.equal(journalEngine.claim(journal, {}, 'first'), null);
assert.equal(journalEngine.claim(journal, { 1: 3 }, 'first'), 'water');
assert.equal(journalEngine.claim(journal, { 1: 3 }, 'first'), null);
assert.equal(journalEngine.recordDaily(journal, startDay, 100), true);
assert.equal(journalEngine.recordDaily(journal, startDay, 150), false);
assert.equal(journal.dailyScore, 150);
assert.equal(journal.dailyWins, 1);
assert.equal(journalEngine.recordDaily(journal, startDay + 1, 200), true);
assert.equal(journal.streak, 2);
assert.equal(journalEngine.recordDaily(journal, startDay + 3, 100), true);
assert.equal(journal.streak, 1);
assert.equal(journal.bestStreak, 2);
assert.deepEqual(journalEngine.read(JSON.parse(JSON.stringify(journal))), journal);
console.log('Verified a year of distinct daily puzzles, Nectar, extensions, streaks, and one-time rewards.');

const melonLevel = engine.generate(engine.MELON_LEVEL);
const melonGoal = melonLevel.goals.find(goal => goal.type === 'fruit' && goal.color === engine.MELON);
assert.ok(melonGoal && melonGoal.amount > 0);
assert.ok(melonLevel.board.some(tile => engine.color(tile) === engine.MELON));
assert.equal(engine.generate(engine.MELON_LEVEL - 1).colors, engine.MELON);
const melonState = engine.createState(melonLevel);
for (const move of melonLevel.solution) {
  assert.ok(engine.play(melonState, ...move));
  if (engine.complete(melonState)) break;
}
assert.ok(engine.goalValue(melonState, melonGoal) >= melonGoal.amount);
console.log('Verified the watermelon introduction and its collection goal.');

const grapeLevel = engine.generate(engine.GRAPE_LEVEL);
const grapeGoal = grapeLevel.goals.find(goal => goal.type === 'fruit' && goal.color === engine.GRAPE);
assert.ok(grapeGoal && grapeGoal.amount > 0);
assert.ok(grapeLevel.board.includes(engine.GRAPE));
assert.ok(grapeLevel.board.includes(engine.MELON));
assert.ok(!engine.generate(engine.GRAPE_LEVEL - 1).board.includes(engine.GRAPE));
assert.equal(engine.color(engine.GRAPE | engine.PRISM), engine.GRAPE);
assert.equal(engine.power(engine.GRAPE | engine.PRISM), engine.PRISM);
const grapeState = engine.createState(grapeLevel);
for (const move of grapeLevel.solution) {
  assert.ok(engine.play(grapeState, ...move));
  if (engine.complete(grapeState)) break;
}
assert.ok(engine.goalValue(grapeState, grapeGoal) >= grapeGoal.amount);
console.log('Verified powered grapes and the Level 18 collection goal.');

const guide = require('./fruit-guide.js');
assert.equal(guide.fruits.length, 15);
assert.deepEqual(guide.fruits.map(item => item.grade), ['A', 'A', 'A', 'B', 'B', 'C', 'A', 'C', 'A', 'A', 'B', 'B', 'A', 'A', 'A']);
assert.equal(guide.points([0, 0, 0, 1, 0, 0, 1, 1], 'water'), 6);
for (const [id, group] of [[24, 'vitamin'], [30, 'fiber'], [36, 'water']]) {
  const level = engine.generate(id);
  const trial = engine.createState(level);
  const goal = level.goals.find(item => item.type === 'nutrition');
  assert.equal(goal.group, group);
  assert.equal(engine.goalValue(trial, goal), 0);
  for (const move of level.solution) {
    assert.ok(engine.play(trial, ...move));
    if (engine.complete(trial)) break;
  }
  assert.ok(engine.goalValue(trial, goal) >= goal.amount);
}
console.log('Verified grades and all three nutrition objective types.');

const pineapple = engine.generate(engine.PINEAPPLE_LEVEL);
assert.ok(pineapple.board.includes(engine.PINEAPPLE));
assert.ok(pineapple.goals.some(goal => goal.type === 'fruit' && goal.color === engine.PINEAPPLE));
assert.equal(engine.generate(12).mystery, true);
assert.ok(engine.generate(12).goals.some(goal => goal.type === 'nectar'));
assert.equal(engine.generateDaily(20000).mystery, false);
const fruitRecord = journalEngine.read();
const pineappleClears = Array(9).fill(0);
pineappleClears[engine.PINEAPPLE] = 15;
journalEngine.recordFruit(fruitRecord, pineappleClears);
const restored = journalEngine.read(JSON.parse(JSON.stringify(fruitRecord)));
assert.equal(journalEngine.claim(restored, {}, 'fruit-' + engine.PINEAPPLE), 'harvest');
assert.equal(journalEngine.claim(restored, {}, 'fruit-' + engine.PINEAPPLE), null);
console.log('Verified pineapple objectives, mystery groves, and persistent fruit achievements.');

const hintLevel = engine.generate(18);
const hintState = engine.createState(hintLevel);
const hint = engine.findHint(hintState);
assert.ok(hint.gain[0] > 0);
assert.deepEqual(hintState.board, hintLevel.board);
assert.equal(hintState.moves, hintLevel.moves);
assert.equal(hintState.score, 0);
const control = engine.createState(hintLevel);
engine.play(hintState, ...hint.move);
engine.play(control, ...hint.move);
assert.deepEqual(hintState.board, control.board);
assert.deepEqual(hintState.counts, control.counts);
const seeded = engine.createState(hintLevel);
engine.seedCrossbeam(seeded);
assert.equal(seeded.board.filter(tile => engine.power(tile) === engine.LINE).length, 1);
assert.equal(seeded.moves, hintLevel.moves);
const aurora = engine.createState(hintLevel);
aurora.board[0] |= engine.PRISM;
aurora.board[1] |= engine.PRISM;
const fusion = engine.play(aurora, 0, 1, true);
assert.equal(fusion.fusion, 'Orchard Aurora');
assert.equal(fusion.frames[1].hits.length, engine.CELLS);
assert.equal(aurora.moves, hintLevel.moves - 1);
const mastery = journalEngine.read();
const cleared = { 12: 3, 24: 2, 36: 3 };
assert.equal(journalEngine.stats(mastery, cleared).groves, 3);
assert.equal(journalEngine.stats(mastery, cleared).nutrition, 2);
assert.equal(journalEngine.claim(mastery, cleared, 'grove-master'), 'replant');
assert.equal(journalEngine.claim(mastery, cleared, 'grove-master'), null);
console.log('Verified objective hints, seeded powers, fusion, and one-time mastery rewards.');

for (const lesson of engine.lessons) {
  for (const reverse of [false, true]) {
    const { state, pair } = engine.createLesson(lesson.id);
    const order = reverse ? pair.slice().reverse() : pair;
    assert.equal(engine.runs(state.board).length, 0);
    assert.equal(state.moves, 1);
    const result = engine.play(state, ...order, true);
    assert.equal(result.fusion, lesson.name);
    assert.equal(state.moves, 0);
    assert.ok(result.frames[1].hits.length > 8);
    if (lesson.id === 'aurora') assert.equal(result.frames[1].hits.length, engine.CELLS);
  }
}
assert.throws(() => engine.createLesson('unknown'), RangeError);
console.log('Verified all three workshop lessons in either selection order.');

const trackSave = { journal: journalEngine.read(), giants: 0, water: 0 };
const rankedClears = { 1: 3, 2: 2, 3: 1 };
const greatPlay = { cascade: 3, fusions: 1, boosted: false };
journalEngine.recordPerformance(trackSave.journal, 1, 3, greatPlay);
journalEngine.recordPerformance(trackSave.journal, 1, 3, greatPlay);
journalEngine.recordPerformance(trackSave.journal, 2, 3, { ...greatPlay, boosted: true });
assert.deepEqual(trackSave.journal.cleanLevels, [1]);
assert.equal(journalEngine.skillTrack(trackSave.journal, rankedClears).grade.label, 'C');
assert.equal(journalEngine.skillTrack(trackSave.journal, { 1: 1, 2: 1, 3: 1 }).grade.label, 'D');
assert.equal(journalEngine.awardSkill(trackSave, rankedClears).length, 4);
assert.equal(trackSave.giants, 4);
assert.equal(trackSave.water, 1);
trackSave.journal = journalEngine.read(JSON.parse(JSON.stringify(trackSave.journal)));
assert.deepEqual(journalEngine.awardSkill(trackSave, rankedClears), []);
const veteran = { journal: journalEngine.read(), giants: 0, water: 0 };
assert.equal(journalEngine.awardSkill(veteran, rankedClears).length, 1);
assert.equal(veteran.giants, 1);

const giantLevel = engine.generate(engine.PINEAPPLE_LEVEL);
for (const [color, expected] of [[engine.PINEAPPLE, 24], [engine.MELON, 24], [2, 25]]) {
  const state = engine.createState(giantLevel);
  assert.ok(engine.giantChoices(state.board).includes(color));
  assert.equal(engine.seedGiant(state, color), true);
  assert.equal(state.moves, giantLevel.moves);
  assert.deepEqual(state.board.map(engine.color), giantLevel.board.map(engine.color));
  const center = 3 * engine.WIDTH + 3;
  const seed = state.board.findIndex(tile => engine.power(tile) === engine.GIANT);
  const swapIn = center + 1;
  state.board[seed] = engine.color(state.board[seed]);
  state.board[swapIn] = color | engine.GIANT;
  const blast = engine.play(state, center, swapIn, true).frames[1];
  assert.ok(blast.blasts.includes(center));
  assert.ok(blast.hits.length >= expected);
}
assert.equal(engine.seedGiant(engine.createState(giantLevel), engine.GRAPE), false);
console.log('Verified rank thresholds, one-time rewards across reloads, and all three Giant Fruit blasts.');

const demoLevels = [1, 1, 1, 1, 1, 13, 16, 18, 22, 22, 22, 22, 22, 22, 22];
for (const [fruit, id] of demoLevels.entries()) {
  const level = fruit < 9 ? engine.generate(id) : require('./expedition.js').drillLevel(fruit, 'open');
  const patterns = [];
  for (const [mode, talent] of engine.TALENTS.entries()) {
    const state = engine.createState(level);
    assert.equal(engine.seedGiant(state, fruit, mode), true);
    const seed = state.board.findIndex(tile => engine.power(tile) === talent);
    assert.ok(seed >= 0);
    const match = engine.legalMoves(state.board).find(pair => pair.includes(seed));
    const destination = match.find(cell => cell !== seed);
    const aim = engine.talentPreview(state.board, seed, destination);
    const outcome = engine.play(state, ...match, true);
    assert.ok(aim.every(cell => outcome.frames[1].hits.includes(cell)));
    for (const placement of ['edge', 'goal']) {
      const staged = engine.createState(level);
      assert.equal(engine.seedGiant(staged, fruit, mode, placement), true);
      assert.deepEqual(staged.board.map(engine.color), level.board);
      assert.equal(staged.board.filter(tile => engine.power(tile) === talent).length, 1);
    }
    assert.ok(outcome.frames[1].blasts.includes(destination));
    assert.ok(outcome.frames[1].hits.length > 1);
    patterns.push(outcome.frames[1].hits.sort((a, b) => a - b));
  }
  assert.notDeepEqual(patterns[0], patterns[1], guide.fruits[fruit].name + ' needs distinct talents');
}
assert.equal(engine.generateDaily(20000).field, undefined);
const trialSave = { journal: journalEngine.read(), giants: 0 };
assert.equal(journalEngine.awardTrial(trialSave, 5000), true);
trialSave.journal = journalEngine.read(JSON.parse(JSON.stringify(trialSave.journal)));
assert.equal(journalEngine.awardTrial(trialSave, 5000), false);
assert.equal(trialSave.giants, 1);
console.log('Verified all 30 talent patterns, saved trial rewards, and unchanged Daily Orchard rules.');

const masterySave = { journal: journalEngine.read({ trials: [4], talentDrills: [0, 1, 2] }), giants: 0, replant: 0 };
assert.equal(journalEngine.hasGoalPlacement(masterySave.journal, 0), true);
assert.equal(journalEngine.hasGoalPlacement(masterySave.journal, 1), false);
assert.equal(journalEngine.hasPlacement(masterySave.journal, 1, 0), true);
assert.equal(journalEngine.awardMasteryTrial(masterySave, 4), true);
assert.deepEqual(journalEngine.awardTalents(masterySave, new Set([0, 4])), [0, 4]);
masterySave.journal = journalEngine.read(JSON.parse(JSON.stringify(masterySave.journal)));
assert.equal(journalEngine.awardMasteryTrial(masterySave, 4), false);
assert.deepEqual(journalEngine.awardTalents(masterySave, new Set([0, 4])), []);
assert.deepEqual(masterySave.journal.trials, [4]);
assert.deepEqual(masterySave.journal.masteryTrials, [4]);
assert.equal(masterySave.giants, 2);
assert.equal(masterySave.replant, 1);
console.log('Verified all campaign mastery targets, planting choices, precise previews and persistent one-time medals.');

const expedition = require('./expedition.js');
const checkpointLevel = engine.generate(4);
const checkpoint = { id: 4, day: null, week: null, advantage: 'advantage', seed: false, giant: null, practice: false, actions: [] };
const working = engine.createState(checkpointLevel);
engine.applyAdvantage(working, checkpointLevel.field.advantage);
const firstAction = engine.legalMoves(working.board)[0];
assert.ok(engine.play(working, ...firstAction));
checkpoint.actions.push(['swap', ...firstAction]);
const latest = expedition.replay(checkpoint, true);
assert.deepEqual(latest.state.board, working.board);
assert.equal(latest.state.moves, working.moves);
assert.equal(latest.state.score, working.score);
assert.equal(latest.review.boosted, true);
assert.equal(latest.trail.length, 2);
const snapshot = JSON.stringify({ format: 'Fruit Rush', version: 1, progress: { 1: 3 }, supplies: { giants: 1 }, run: checkpoint });
assert.deepEqual(expedition.parseBackup(snapshot).run, checkpoint);
assert.equal(expedition.parseBackup('{}'), null);
assert.equal(expedition.replay({ ...checkpoint, actions: [['swap', -5, 99]] }), null);

for (const index of demoLevels.keys()) {
  for (const terrain of ['open', 'crate', 'frost', 'nectar']) {
    const drill = engine.createState(expedition.drillLevel(index, terrain));
    assert.ok(engine.seedGiant(drill, index, 1, 'goal'));
    assert.equal(drill.crates.size > 0, terrain === 'crate');
    assert.equal(drill.frost.size > 0, terrain === 'frost');
    assert.equal(drill.nectar.size > 0, terrain === 'nectar');
  }
  const badgeSave = { journal: journalEngine.read(), replant: 0 };
  assert.equal(journalEngine.badgeMet(index, 12, { score: 900, broken: 4, collected: 4, thawed: 4, moves: 12 },
    { cascade: 5, fusions: 2, impact: 30 }), true);
  assert.equal(journalEngine.awardFruitBadge(badgeSave, index), true);
  badgeSave.journal = journalEngine.read(JSON.parse(JSON.stringify(badgeSave.journal)));
  assert.equal(journalEngine.awardFruitBadge(badgeSave, index), false);
  assert.equal(badgeSave.replant, 1);
}

const week = expedition.weekOf(20802);
const shared = engine.generate(expedition.weeklyLevel(week));
const commonBoard = engine.createState(shared);
const sharedRun = { id: shared.number, day: null, week, actions: [] };
for (const pair of shared.solution) {
  assert.ok(engine.play(commonBoard, ...pair));
  sharedRun.actions.push(['swap', ...pair]);
  if (engine.complete(commonBoard)) break;
}
const posted = expedition.scoreCard(sharedRun, 'Harvester', 'grove');
assert.equal(posted.team, 'GROVE');
assert.equal(posted.score, commonBoard.score);
assert.deepEqual(expedition.verifyCard({ ...posted, score: 999999 }, week), posted);
assert.equal(expedition.proof({ ...posted, name: 'Other' }), expedition.proof(posted));
assert.equal(expedition.verifyCard(posted, week + 1), null);
assert.equal(expedition.scoreCard({ ...sharedRun, actions: [['water'], ...sharedRun.actions] }, 'Harvester', 'grove'), null);
assert.equal(expedition.orderMet(expedition.order(20802, 'clean'), commonBoard, { boosted: true }), false);
console.log('Verified checkpoint replay, backup data, 60 terrain drills, fifteen fruit badges, and shared weekly score validation.');

const exact = engine.createState(engine.generate(8));
const exactCell = exact.board.lastIndexOf(0);
assert.ok(engine.seedGiant(exact, 0, 0, 'center', exactCell));
assert.equal(engine.power(exact.board[exactCell]), engine.TALENTS[0]);
const advancedLevel = engine.generate(expedition.weeklyLevel(week, 'advanced'));
const advancedState = engine.createState(advancedLevel);
const advancedRun = { id: advancedLevel.number, week, day: null, division: 'advanced', actions: [] };
for (const pair of advancedLevel.solution) {
  assert.ok(engine.play(advancedState, ...pair));
  advancedRun.actions.push(['swap', ...pair]);
  if (engine.complete(advancedState)) break;
}
const advancedCard = expedition.scoreCard(advancedRun, 'Player', 'GROVE', 'frost');
assert.equal(advancedCard.division, 'advanced');
assert.equal(expedition.verifyCard({ ...advancedCard, metrics: { frost: 500 } }, week).metrics.frost, advancedState.thawed);
assert.equal(expedition.scoreCard({ ...advancedRun, duel: 1 }, 'Player', 'GROVE'), null);
const mergeCurrent = { progress: { 1: 2 }, supplies: {
  giants: 1, journal: journalEngine.read({ talentWins: [0], coins: 25, coinClaims: ['campaign:1'] })
} };
const mergeIncoming = { progress: { 1: 3, 2: 2 }, supplies: {
  giants: 10, journal: journalEngine.read({ talentWins: [1], coins: 50, coinClaims: ['campaign:1', 'campaign:2'] })
} };
const merged = expedition.mergeSave(mergeCurrent, mergeIncoming);
assert.deepEqual(merged.progress, { 1: 3, 2: 2 });
assert.deepEqual(merged.supplies.journal.talentWins, [0, 1]);
assert.deepEqual(merged.supplies.journal.coinClaims, ['campaign:1', 'campaign:2']);
assert.equal(merged.supplies.giants, 1);
assert.equal(merged.supplies.journal.coins, 25);
console.log('Verified exact planting, division score cards, and reward-safe save comparison.');

const code = expedition.packChallenge(13, 'finale', 'sprint');
assert.deepEqual(expedition.openChallenge(code), { id: 13, variant: 'finale', clock: 'sprint', rules: 18 });
assert.equal(expedition.openChallenge('FR13.10001.finale.sprint'), null);
assert.deepEqual(expedition.openChallenge('FR13.13.finale.sprint'), { id: 13, variant: 'finale', clock: 'sprint', rules: 13 });
assert.equal(expedition.openChallenge('FR13.13.pressure.sprint'), null);
const adjusted = engine.routeBoard(engine.generate(27), 'pressure', 'quick');
const adjustedRun = { id: 27, day: null, week: null, variant: 'pressure', routeModifier: 'quick',
  boardProof: engine.boardFingerprint(adjusted), actions: [] };
assert.ok(expedition.replay(adjustedRun));
assert.equal(expedition.replay({ ...adjustedRun, boardProof: 'wrong-hash' }), null);
assert.equal(expedition.replay({ ...adjustedRun, routeModifier: 'clean', boardProof: null, actions: [['water']] }), null);
assert.deepEqual(expedition.extras({ highlands: { stamps: ['pressure'], settings: { fold: true, unknown: true } } }),
  { highlands: { settings: { fold: true }, stamps: ['pressure'] } });

const finale = engine.routeLevel(engine.generate(13), 'finale');
const gates = engine.createState(finale);
const beforeFinale = gates.board.slice();
engine.play(gates, ...finale.solution[0]);
assert.equal(gates.route.stage, 1);
assert.notDeepEqual(gates.board, beforeFinale);
assert.deepEqual(gates.board, finale.route.finale.board);
engine.play(gates, ...finale.solution[1]);
assert.ok(engine.complete(gates));
assert.deepEqual(expedition.duelResult([
  { player: 1, score: 20, moves: 6, cascade: 1, won: true },
  { player: 2, score: 10, moves: 6, cascade: 1, won: true },
  { player: 2, score: 10, moves: 6, cascade: 1, won: true },
  { player: 1, score: 30, moves: 6, cascade: 1, won: true }
], 3), { wins: [2, 0], done: true });
console.log('Verified challenge codes, independent finale refills, and an alternating best-of-three series.');

const forge = require('./forge-core');
for (let fruit = 0; fruit < 15; fruit++) {
  for (const [id, recipe] of Object.entries(forge.recipes)) {
    const trial = engine.createState(forge.recipeBoard(fruit, id));
    assert.ok(engine.play(trial, recipe.from, recipe.to));
    assert.ok(trial.board.some(tile => engine.power(tile) === recipe.power));
  }
}
const original = engine.createState(engine.generate(13));
const both = engine.legalMoves(original.board).slice(0, 2);
for (const pair of both) assert.ok(forge.outcome(original, ...pair));
assert.deepEqual(original.board, engine.generate(13).board);
assert.equal(forge.qr('FR13.123.shortcut.sprint').length, 25);
assert.equal(forge.qr('x'.repeat(33)), null);
const gif = forge.gif([new Uint8Array(16), new Uint8Array(16).fill(1)], 4, 4, [[0, 0, 0], [255, 0, 0]]);
assert.equal(Buffer.from(gif.subarray(0, 6)).toString(), 'GIF89a');
assert.equal(gif.at(-1), 0x3b);
console.log('Verified 45 recipes, non-mutating practice previews, QR layout and animated replay export.');

assert.equal(Object.keys(engine.routeModes).length, 64);
assert.equal(engine.compostPower(0, 0), engine.PRISM);
assert.equal(engine.compostPower(0, 1), engine.BURST);
assert.equal(engine.compostPower(0, 2), engine.LINE);
for (const variant of ['scion', 'reservoir', 'mulch', 'monsoon', 'pulley', 'teamharvest']) {
  const code = expedition.packChallenge(10000, variant, 'standard');
  assert.equal(expedition.openChallenge(code).variant, variant);
  assert.ok(forge.qr(code));
  if (variant !== 'teamharvest') assert.equal(expedition.openChallenge(code.replace('FR19.', 'FR18.')), null);
  for (const id of [1, 22, 93, 3144, 10000]) {
    const level = engine.routeLevel(engine.generate(id), variant);
    const play = engine.createState(level);
    const run = { id, variant, day: null, week: null, practice: true, actions: [] };
    for (let i = 0; i < 5 && !engine.complete(play); i++) {
      const pair = i ? engine.legalMoves(play.board)[0] : level.solution[0];
      const choice = variant === 'scion' ? [...play.route.blockers.keys()].map(cell => cell ^ 1) :
        ['teamharvest', 'reservoir'].includes(variant) ? i % 2 : null;
      assert.ok(engine.choose(play, choice));
      assert.ok(engine.play(play, ...pair));
      run.actions.push(['swap', ...pair, choice]);
      const replayed = expedition.replay(run);
      assert.deepEqual(replayed.state.board, play.board);
      assert.equal(replayed.state.score, play.score);
      if (variant === 'monsoon' && i === 1) assert.equal(play.board.filter(tile => tile === engine.VOID).length, 4);
      if (variant === 'teamharvest' && i === 0) assert.ok(play.route.output);
      if (variant === 'pulley') assert.ok(level.route.pods.every(pod => level.route.weights[pod % 8] % 8 !== pod % 8));
      if (variant === 'reservoir') assert.equal(play.route.east + play.route.west, Math.min(2 * (i + 1), play.route.total));
    }
  }
}
assert.equal(expedition.replay({ id: 1, day: null, week: null, focusGoal: 0, actions: [] }), null);
assert.ok(expedition.replay({ id: 23, day: null, week: null, practice: true, focusGoal: 0, actions: [] }));
console.log('Verified Rain Gardens choices, co-op talents, forecast, recipe powers, drill rules and replay parity.');

for (const kind of engine.lostKinds) {
  const code = expedition.packChallenge(10000, kind, 'standard');
  assert.equal(expedition.openChallenge(code).rules, 21);
  assert.equal(expedition.openChallenge(code.replace('FR21.', 'FR19.')), null);
  assert.equal(forge.qr(code).length, 25);
  for (const id of [1, 20, 300, 7321, 10000]) {
    const mission = engine.routeLevel(engine.generate(id), kind);
    const fingerprint = engine.boardFingerprint(mission);
    for (const animal of ['crane', 'gecko', 'bee']) for (const rank of [1,2,3]) {
      const fruit = engine.color(mission.board[0]);
      const helper = { animal, rank, style: rank % 2, fruit };
      const state = engine.createState(mission);
      const copy = engine.cloneState(state);
      assert.ok(engine.bringCompanion(state, helper));
      assert.deepEqual(copy.board, mission.board);
      assert.equal(state.moves, mission.moves + (rank === 3 ? 2 : 0));
      const pair = engine.legalMoves(state.board)[0];
      assert.ok(engine.play(state, ...pair));
      const run = { id, day: null, week: null, companion: helper, variant: kind, boardProof: fingerprint, actions: [['swap', ...pair]] };
      const replay = expedition.replay(run);
      assert.ok(replay.review.boosted);
      assert.deepEqual(replay.state.board, state.board);
      assert.equal(replay.state.score, state.score);
      assert.equal(replay.state.moves, state.moves);
      assert.equal(expedition.replay({ ...run, routeModifier: 'clean' }), null);
      assert.equal(expedition.replay({ ...run, companion: { ...helper, rank: 4 } }), null);
    }
  }
}
const mineralGuide = require('./fruit-guide');
assert.equal(mineralGuide.mineralTotal([10], 'potassium'),153);
assert.equal(mineralGuide.mineralTotal(Array(10).fill(0).concat(10),'magnesium'),29);
const stash = {lost:{treasures:[1,1,-1,10001,10000],weekly:['2931:flutter:2','2931:prize:1','no'], restored:['market']}};
const parsedStash = expedition.extras(stash);
assert.deepEqual(parsedStash.lost.treasures,[1,10000]);
assert.deepEqual(parsedStash.lost.weekly,['2931:flutter:2','2931:prize:1']);
assert.deepEqual(expedition.mergeSave({...mergeCurrent,extras:stash},{...mergeIncoming,extras:{lost:{treasures:[2,1]}}}).extras.lost.treasures,[1,10000,2]);
console.log('Verified Lost Orchard routes, 180 companion replays, two minerals, restored village data and unique treasures.');

for(const id of [1,2,18,199,2600,7250,10000]){
  for(const kind of engine.markets){
    const base=engine.generate(id);
    const l=engine.routeLevel(base,kind), s=engine.createState(l), actions=[];
    assert.ok(l.palette.includes(11)&&l.palette.includes(14));
    const code=expedition.packChallenge(id,kind,'standard');
    assert.equal(expedition.openChallenge(code).rules,22);
    if(kind==='honey'){
      const cell=l.route.blockers[0][0];
      assert.equal(engine.play(s,cell,cell%8===0?cell+1:cell-1),null);
      assert.ok(engine.findHint(s));
    }
    if(kind==='roots'){
      assert.ok(l.route.track.length>1);
      for(let n=1;n<l.route.track.length;n++){
        const x=l.route.track[n-1],y=l.route.track[n];
        assert.ok(Math.abs(x%8-y%8)<=1&&Math.abs((x>>3)-(y>>3))<=1);
      }
    }
    if(kind==='monkey'){
      const p=s.board.findIndex(t=>engine.color(t)===13&&engine.power(t));
      assert.ok(p>=0);
      const guard=engine.cloneState(s);
      engine.play(guard,...engine.legalMoves(s.board).find(m=>m.includes(p)));
      assert.ok(guard.route.guard&&guard.route.stolen===0);
    }
    for(const pair of l.solution){
      if(engine.complete(s))break;
      assert.ok(engine.play(s,...pair,true));actions.push(['swap',...pair]);
    }
    if(kind==='cache')assert.ok(s.route.output);
    const run={day:null,week:null,variant:kind,routeModifier:'clean',practice:true,id,actions};
    const replayed=expedition.replay(JSON.parse(JSON.stringify(run)));
    assert.ok(replayed.won);
    assert.deepEqual(replayed.state.board,s.board);
    assert.equal(replayed.state.score,s.score);
    assert.ok(!expedition.replay({...run,actions:[['water']]}));
  }
}
assert.deepEqual(expedition.mergeSave({progress:{},supplies:{},extras:{market:{stamps:['c1','r1']}}},{progress:{},supplies:{},extras:{market:{stamps:['r1','c12']}}}).extras.market.stamps,['c1','r1','c12']);
console.log('Verified Uganda market replays, connected roots, traps, powers, race rules and card recovery.');

require('./league-check.cjs');
require('./festival-check.cjs');
require('./cup-check.cjs');
