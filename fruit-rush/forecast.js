'use strict';

// Trial games run locally with forked refill streams. They never use a player's
// boosters or the pre-generated solution, and never consume a real random draw.
const FruitForecast = (() => {
  const game = typeof module === 'undefined' ? FruitEngine : require('./engine');
  const trials = 24;
  const stars = remaining => remaining >= 6 ? 3 : remaining >= 3 ? 2 : 1;
  function progress(s, values = s.goals.map(g => game.goalValue(s, g))) {
    const left = s.goals.map((g, i) => Math.max(0, g.amount - values[i]));
    const done = left.filter(n => !n).length;
    const fraction = left.reduce((sum, n, i) => sum + 1 - n / Math.max(1, s.goals[i].amount), 0) / Math.max(1, left.length);
    const swaps = left[s.goals.findIndex(g => g.type === 'turns')] || 0;
    const minimum = Math.max(swaps, done === left.length ? 0 : 1);
    return { done, left, percent: done === left.length ? 100 : Math.min(99, Math.round(fraction * 100)), minimum };
  }
  function budget(moves, seconds, pace) {
    if (seconds <= 0 || !moves) return 0;
    return Math.min(moves, Math.max(1, Math.floor(seconds / pace)));
  }
  function summarise(model, moves, seconds, pace) {
    const available = budget(moves, seconds, pace);
    // At the one-swap boundary the engine can check every legal pair exactly.
    const exact = available === 1 || Boolean(model.immediate);
    const wins = !available ? 0 : exact ? model.immediate : model.lengths.filter(n => n && n <= Math.max(1, Math.floor(seconds / pace))).length;
    const total = exact ? model.choices : model.lengths.length;
    return {available, exact, wins, total, percent: total ? Math.round(100 * wins / total) : 0};
  }
  function weight(s, next) {
    return s.goals.reduce((sum,g) => {
      const before = game.goalValue(s, g);
      return sum + Math.max(0, Math.min(g.amount, game.goalValue(next, g)) - before) / Math.max(1, g.amount - before);
    }, 0) + (game.complete(next) ? 100 : 0);
  }
  function* analyse(source) {
    const s = game.cloneState(source);
    // Route choices can carry extra collections outside the normal board state.
    if (s.route && typeof structuredClone === 'function') s.route = structuredClone(s.route);
    const model = {choices:0, immediate:0, hint:null, lengths:[]};
    if (!s.moves || game.complete(s)) return model;
    const openings = [];
    for (const pair of game.legalMoves(s.board)) {
      const next = game.cloneState(s);
      if (!game.play(next, ...pair)) continue;
      const gain = s.goals.map(g => Math.max(0, Math.min(g.amount, game.goalValue(next,g)) - game.goalValue(s,g)));
      const option = {move:pair, rank:weight(s,next), score:next.score-s.score, gain};
      if (!model.hint || option.rank > model.hint.rank ||
          (option.rank === model.hint.rank && option.score > model.hint.score)) model.hint=option;
      if (game.complete(next)) model.immediate++;
      openings.push({option,next});
      model.choices++;
      yield;
    }
    if (!openings.length || model.immediate || s.moves === 1) return model;
    openings.sort((a,b) => b.option.rank-a.option.rank || b.option.score-a.option.score);
    // Fixed sampling order keeps an unchanged board stable across views.
    let seed = s.board.reduce((h,v) => Math.imul(h^v,16777619),2166136261) >>> 0;
    function pick(n) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return Math.floor(n * seed / 4294967296);
    }
    const offset = pick(openings.length);
    for (let i = 0; i < trials; i++) {
      const targeted = i % 2 === 0;
      const opening = targeted ? pick(Math.min(3,openings.length)) : (offset + (i>>1)) % openings.length;
      let node = game.cloneState(openings[opening].next);
      let turns = 1;
      while (node.moves && !game.complete(node)) {
        const pairs = game.legalMoves(node.board);
        let best = null, rank = -Infinity, seen = 0;
        while (pairs.length && seen < (targeted ? 3 : 1)) {
          const pair = pairs.splice(pick(pairs.length),1)[0];
          const test = game.cloneState(node);
          if (!game.play(test, ...pair)) continue;
          const score = targeted ? weight(node,test) + (test.score-node.score)*.00001 : 0;
          if (score > rank) {best=test;rank=score;}
          seen++;
          yield;
        }
        if (!best) break;
        node = best;
        turns++;
      }
      model.lengths.push(game.complete(node) ? turns : 0);
    }
    return model;
  }
  return {trials, stars, progress, budget, summarise, analyse};
})();
if (typeof module !== 'undefined') module.exports=FruitForecast;
