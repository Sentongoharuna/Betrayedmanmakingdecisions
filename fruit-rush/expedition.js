'use strict';

const OrchardExpedition = (() => {
  const engine = typeof module === 'undefined' ? FruitEngine : require('./engine.js');
  const cap = 1000;
  const validInt = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
  const weekOf = day => Math.floor((day + 3) / 7);
  const weeklyLevel = week => 401 + ((week * 97) % 9600 + 9600) % 9600;
  const dayOptions = ['fruit', 'cascade', 'clean'];
  const teamName = value => String(value ?? '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 14);
  const playerName = value => String(value ?? '').trim().slice(0, 24) || 'Player';

  function stage(run) {
    if (!run || !validInt(run.id, 1, engine.TOTAL) || !Array.isArray(run.actions) || run.actions.length > cap) return null;
    if (run.day !== null && !validInt(run.day, 0, 1000000)) return null;
    if (run.week !== null && (!validInt(run.week, 0, 100000) || run.id !== weeklyLevel(run.week) ||
      run.day !== null || run.advantage || run.seed || run.giant || run.practice)) return null;
    const level = run.day === null ? engine.generate(run.id) : engine.generateDaily(run.day);
    const state = engine.createState(level);
    if (run.advantage) {
      if (!['advantage', 'alternate'].includes(run.advantage) || !level.field) return null;
      engine.applyAdvantage(state, level.field[run.advantage]);
    }
    if (run.giant) {
      const { fruit, mode, placement } = run.giant;
      if (!['center', 'edge', 'goal'].includes(placement) || !engine.seedGiant(state, fruit, mode, placement)) return null;
    } else if (run.seed && !engine.seedCrossbeam(state)) return null;
    return { state, level };
  }

  function replay(run, collect = false) {
    const round = stage(run);
    if (!round) return null;
    const { state } = round;
    const trail = [];
    const review = {
      moves: 0, cascade: 0, fusions: 0, boosted: Boolean(run.advantage || run.seed || run.giant),
      advantage: Boolean(run.advantage), talents: new Set(), impact: 0
    };
    if (collect) trail.push({ board: state.board.slice(), score: 0, moves: state.moves, label: 'Starting board', hits: [] });
    for (const action of run.actions) {
      if (!Array.isArray(action) || engine.complete(state)) return null;
      const [kind, a, b] = action;
      if (run.week !== null && kind !== 'swap') return null;
      const assisted = kind !== 'swap';
      const result = kind === 'swap' ? engine.play(state, a, b, true) :
        kind === 'harvest' ? engine.tap(state, a, true) :
        kind === 'water' ? engine.extend(state) : kind === 'replant' ? engine.replant(state) : null;
      if (!result) return null;
      if (assisted) review.boosted = true;
      else review.moves++;
      const openings = result.frames?.filter(frame => frame.hits.length) ?? [];
      review.cascade = Math.max(review.cascade, result.combo ?? 0);
      if (result.fusion) review.fusions++;
      for (const frame of openings) for (const cell of frame.blasts) {
        const tile = frame.board[cell];
        const talent = engine.TALENTS.indexOf(engine.power(tile));
        if (talent !== -1) review.talents.add(engine.color(tile) * 2 + talent);
      }
      const hits = openings[0]?.hits ?? [];
      review.impact = Math.max(review.impact, ...openings.map(frame => frame.hits.length));
      if (collect) {
        const label = kind === 'swap' ? 'Swap ' + coordinate(a) + ' ↔ ' + coordinate(b) :
          kind === 'harvest' ? 'Harvest ' + coordinate(a) : kind === 'water' ? 'Added 3 moves' : 'Replanted';
        trail.push({ board: state.board.slice(), before: openings[0]?.board, hits, score: state.score, moves: state.moves, label });
      }
    }
    return { ...round, review, trail, won: engine.complete(state) };
  }

  function coordinate(index) {
    return (Math.floor(index / engine.WIDTH) + 1) + ':' + (index % engine.WIDTH + 1);
  }

  function drillLevel(id, terrain) {
    const original = engine.generate([1, 1, 1, 1, 1, 13, 16, 18, 22][id]);
    if (terrain === 'orchard') return original;
    const pieces = [11, 18, 26, 27, 28, 35, 44];
    const crates = terrain === 'crate' ? pieces : [];
    const frost = terrain === 'frost' ? pieces.map((cell, index) => [cell, index % 2 + 1]) : [];
    const nectar = terrain === 'nectar' ? pieces : [];
    const terrainGoals = { crate: [{ type: 'crate', amount: 2 }], frost: [{ type: 'frost', amount: 2 }], nectar: [{ type: 'nectar', amount: 2 }] };
    return { ...original, crates, frost, nectar, goals: terrainGoals[terrain] ?? original.goals };
  }

  function order(day, kind) {
    if (!dayOptions.includes(kind)) return null;
    const fruit = day % 6;
    if (kind === 'fruit') return { kind, fruit, target: 4 + day % 4 };
    return { kind, target: kind === 'cascade' ? 2 + day % 2 : 1 };
  }

  function orderMet(order, state, review) {
    if (!order) return false;
    if (order.kind === 'fruit') return state.counts[order.fruit] >= order.target;
    if (order.kind === 'cascade') return review.cascade >= order.target;
    return !review.boosted;
  }

  function scoreCard(run, name, team) {
    if (!run || run.week === null) return null;
    const result = replay(run);
    if (!result?.won) return null;
    const stars = result.state.moves >= 6 ? 3 : result.state.moves >= 3 ? 2 : 1;
    return {
      version: 1, week: run.week, name: playerName(name), team: teamName(team),
      actions: run.actions.map(action => action.slice()), score: result.state.score, moves: result.state.moves, stars
    };
  }

  function verifyCard(raw, week) {
    if (!raw || raw.version !== 1 || raw.week !== week || !Array.isArray(raw.actions) || raw.actions.length > 64) return null;
    return scoreCard({ id: weeklyLevel(week), week, day: null, actions: raw.actions }, raw.name, raw.team);
  }

  function proof(card) {
    return JSON.stringify(card.actions);
  }

  function parseBackup(text) {
    if (typeof text !== 'string' || text.length > 4500000) return null;
    try {
      const data = JSON.parse(text);
      if (data?.format !== 'Fruit Rush' || data.version !== 1 || !data.progress || !data.supplies ||
        typeof data.progress !== 'object' || typeof data.supplies !== 'object' ||
        Array.isArray(data.progress) || Array.isArray(data.supplies)) return null;
      if (data.run && !replay(data.run)) return null;
      return data;
    } catch {
      return null;
    }
  }

  return { cap, weekOf, weeklyLevel, playerName, teamName, replay, coordinate, drillLevel, order, orderMet, scoreCard, verifyCard, proof, parseBackup };
})();

if (typeof module !== 'undefined') module.exports = OrchardExpedition;
