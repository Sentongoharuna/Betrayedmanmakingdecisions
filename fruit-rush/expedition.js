'use strict';

const OrchardExpedition = (() => {
  const engine = typeof module === 'undefined' ? FruitEngine : require('./engine.js');
  const journalApi = typeof module === 'undefined' ? FruitJournal : require('./journal.js');
  const cap = 1000;
  const validInt = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
  const weekOf = day => Math.floor((day + 3) / 7);
  const weeklyLevel = (week, division = 'rookie') => 401 + ((week * 97 + (division === 'advanced' ? 5113 : 0)) % 9600 + 9600) % 9600;
  const roles = { frost: 'Frost Keeper', fruit: 'Fruit Gatherer', cascade: 'Cascade Scout' };
  const roleOf = value => Object.hasOwn(roles, value) ? value : 'fruit';
  const divisionOf = value => value === 'advanced' ? 'advanced' : 'rookie';
  const dayOptions = ['fruit', 'cascade', 'clean'];
  const teamName = value => String(value ?? '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 14);
  const playerName = value => String(value ?? '').trim().slice(0, 24) || 'Player';

  function focusedLevel(level, index) {
    // Use the first checkpoint that makes measurable progress on this specific goal.
    const probe = engine.createState(level);
    const goal = level.goals[index];
    let turns = 0;
    for (const move of level.solution) {
      engine.play(probe, ...move);
      turns++;
      if (engine.goalValue(probe, goal) > 0) break;
    }
    const amount = Math.min(goal.amount, Math.max(1, engine.goalValue(probe, goal)));
    return { ...level, goals: [{ ...goal, amount }], moves: Math.max(3, turns + 1) };
  }

  function stage(run) {
    if (!run || !validInt(run.id, 1, engine.TOTAL) || !Array.isArray(run.actions) || run.actions.length > cap) return null;
    if (run.day !== null && !validInt(run.day, 0, 1000000)) return null;
    if (run.week !== null && (!validInt(run.week, 0, 100000) || run.id !== weeklyLevel(run.week + (run.duel && validInt(run.round, 1, 3) ? run.round - 1 : 0), divisionOf(run.division)) ||
      run.day !== null || run.advantage || run.seed || run.giant || run.practice || run.variant)) return null;
    if (run.variant && !Object.hasOwn(engine.routeModes, run.variant)) return null;
    if (run.routeModifier && (!run.variant || !Object.hasOwn(engine.routeModifiers, run.routeModifier))) return null;
    if (run.routeModifier === 'clean' && (run.seed || run.giant || run.actions.some(action => action?.[0] !== 'swap'))) return null;
    if(run.full && (run.week!==null||run.day!==null||run.variant))return null;
    const base = run.full ? engine.campaign(run.id) : run.day === null ? engine.generate(run.id) : engine.generateDaily(run.day);
    let level = run.variant ? engine.routeBoard(base, run.variant, run.routeModifier) : base;
    if(run.battle){
      if(run.variant!=='guardian')return null;
      level=engine.guardianBattle(level);
    }
    if(run.assist){
      if(!run.full||![2,4].includes(run.assist))return null;
      level={...level,moves:level.moves+run.assist};
    }
    if (run.focusGoal !== undefined) {
      if (!run.practice || run.week !== null || !validInt(run.focusGoal, 0, level.goals.length - 1)) return null;
      level = focusedLevel(level, run.focusGoal);
    }
    if (run.boardProof && engine.boardFingerprint(level) !== run.boardProof) return null;
    const state = engine.createState(level);
    if (run.companion && (run.week !== null || run.routeModifier === 'clean' || run.seed || run.giant ||
        !engine.bringCompanion(state, run.companion))) return null;
    if (run.advantage) {
      if (!['advantage', 'alternate'].includes(run.advantage) || !level.field) return null;
      engine.applyAdvantage(state, level.field[run.advantage]);
    }
    if(run.gilded){if(!run.giant||!run.full)return null;state.moves++;}
    if (run.giant) {
      const { fruit, mode, placement } = run.giant;
      if (!['center', 'edge', 'goal'].includes(placement) || !engine.seedGiant(state, fruit, mode, placement, run.giant.exact ?? null)) return null;
    } else if (run.seed && !engine.seedCrossbeam(state)) return null;
    if(run.legend!==undefined){
      const legend=typeof module==='undefined'?Crown26:require('./crown-core');
      if(!run.full||run.week!==null||run.day!==null||run.variant||!legend.activate(state,run.legend))return null;
    }
    return { state, level };
  }

  function replay(run, collect = false) {
    const round = stage(run);
    if (!round) return null;
    const { state } = round;
    const trail = [];
    const review = {
      moves: 0, cascade: 0, fusions: 0, boosted: Boolean(run.legend!==undefined || run.advantage || run.seed || run.giant || run.companion),
      advantage: Boolean(run.advantage), talents: new Set(), impact: 0
    };
    if (collect) trail.push({ board: state.board.slice(), score: 0, moves: state.moves, label: 'Starting board', hits: [] });
    for (const action of run.actions) {
      if (!Array.isArray(action) || engine.complete(state)) return null;
      const [kind, a, b] = action;
      if (run.week !== null && kind !== 'swap') return null;
      if (!engine.choose(state, action[3])) return null;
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
        const cascades = (result.frames ?? []).flatMap((frame, index, frames) => {
          if (!frame.hits.length) return [];
          const after = frames[index + 1] ?? frame;
          return [{
            board: frame.board, hits: frame.hits,
            crates: frame.crates.length - after.crates.length,
            frost: frame.frost.length - after.frost.length,
            nectar: frame.nectar.length - after.nectar.length,
            points: after.score - frame.score
          }];
        });
        trail.push({ board: state.board.slice(), before: openings[0]?.board, hits, cascades,
          score: state.score, moves: state.moves, label });
      }
    }
    return { ...round, review, trail, won: engine.complete(state) };
  }

  function coordinate(index) {
    return (Math.floor(index / engine.WIDTH) + 1) + ':' + (index % engine.WIDTH + 1);
  }

  function drillLevel(id, terrain) {
    const base = engine.generate([1, 1, 1, 1, 1, 13, 16, 18, 22][id] ?? 22);
    const drafted = id >= 11 ? engine.routeLevel(base,engine.markets[id-11]) : id >= 9 ? engine.routeLevel(base, id === 9 ? 'draftcanopy' : 'draftsun') : null;
    const original = drafted ? { ...base, board: id >= 11 ? drafted.board.map(engine.color) : drafted.board, palette: drafted.palette, goals: [] } : base;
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

  function scoreCard(run, name, team, role = 'fruit') {
    if (!run || run.week === null || run.duel) return null;
    const result = replay(run);
    if (!result?.won) return null;
    const stars = result.state.moves >= 6 ? 3 : result.state.moves >= 3 ? 2 : 1;
    const metrics = {
      frost: result.state.thawed,
      fruit: result.state.counts.reduce((sum, count) => sum + count, 0),
      cascade: result.review.cascade
    };
    return {
      version: 2, week: run.week, division: divisionOf(run.division), name: playerName(name), team: teamName(team),
      role: roleOf(role), metrics, actions: run.actions.map(action => action.slice()),
      score: result.state.score, moves: result.state.moves, stars
    };
  }

  function verifyCard(raw, week) {
    if (!raw || ![1, 2].includes(raw.version) || raw.week !== week || !Array.isArray(raw.actions) || raw.actions.length > 64) return null;
    const division = raw.version === 1 ? 'rookie' : divisionOf(raw.division);
    return scoreCard({ id: weeklyLevel(week, division), division, week, day: null, actions: raw.actions }, raw.name, raw.team, raw.role);
  }

  function chain(day, state, review, current) {
    if (current === 0) return orderMet(order(day, 'fruit'), state, review);
    if (current === 1) {
      const total = state.broken + state.thawed;
      return total >= 2 || (state.goals.every(goal => !['crate', 'frost'].includes(goal.type)) && state.collected >= 2);
    }
    return !review.boosted;
  }

  function mergeSave(current, incoming) {
    const merged = JSON.parse(JSON.stringify(current));
    const reached = save => validInt(save.supplies.reached, 1, engine.TOTAL) ? save.supplies.reached : 1;
    merged.supplies.reached = Math.max(reached(current), reached(incoming));
    for (const [key, stars] of Object.entries(incoming.progress)) {
      if (!/^[1-9]\d*$/.test(key) || Number(key) > engine.TOTAL || !validInt(stars, 1, 3)) continue;
      merged.progress[key] = Math.max(merged.progress[key] || 0, stars);
    }
    const own = journalApi.read(current.supplies.journal);
    const other = journalApi.read(incoming.supplies.journal);
    (typeof module==='undefined'?Collection27:require('./collection-core.js')).merge(own.album27,other.album27);
    for (const key of ['trials', 'masteryTrials', 'talentWins', 'talentDrills', 'fruitBadges', 'cleanLevels', 'skillClaimed', 'claimed', 'coinClaims', 'firstWins', 'attempts']) {
      own[key] = [...new Set([...own[key], ...other[key]])];
    }
    for (const [id, score] of Object.entries(other.scores)) own.scores[id] = Math.max(own.scores[id] || 0, score);
    for (const key of ['cascade', 'fusions', 'dailyWins', 'bestStreak']) own[key] = Math.max(own[key], other[key]);
    own.fruitCleared = own.fruitCleared.map((count, color) => Math.max(count, other.fruitCleared[color]));
    if ((other.lastDay ?? -1) > (own.lastDay ?? -1)) {
      own.lastDay = other.lastDay;
      own.streak = other.streak;
      own.dailyScore = other.dailyScore;
    } else if (other.lastDay === own.lastDay) {
      own.streak = Math.max(own.streak, other.streak);
      own.dailyScore = Math.max(own.dailyScore, other.dailyScore);
    }
    merged.supplies.journal = own;
    if(current.supplies.grove||incoming.supplies.grove){
      const grove=typeof module==='undefined'?Grove25:require('./grove-core');
      merged.supplies.grove=grove.merge(current.supplies.grove,incoming.supplies.grove);
    }
    const saved = merged.supplies.expedition ?? (merged.supplies.expedition = {});
    const extra = incoming.supplies.expedition ?? {};
    for (const key of ['stamps', 'orders', 'teamRewards', 'chainClaims', 'weeklyWins']) {
      const ids = value => Array.isArray(value) ? value.filter(id => validInt(id, 0, 1000000)) : [];
      saved[key] = [...new Set([...ids(saved[key]), ...ids(extra[key])])];
    }
    const routeKeys = value => Array.isArray(value) ? value.filter(id => {
      if (typeof id !== 'string') return false;
      const [kind, level] = id.split(':');
      return Object.hasOwn(engine.routeModes, kind) && validInt(Number(level), 1, engine.TOTAL);
    }) : [];
    saved.routes = [...new Set([...routeKeys(saved.routes), ...routeKeys(extra.routes)])];
    merged.extras = mergeExtras(current.extras, incoming.extras);
    merged.savedAt = new Date().toISOString();
    return merged;
  }

  const extraKeys = {
    highlands: 'fruit-rush-highlands-v1',
    crosswinds: 'fruit-rush-crosswinds-v1',
    harvest: 'fruit-rush-harvest-v1',
    garden: 'fruit-rush-garden-v1',
    lost: 'fruit-rush-lost-v1',
    market: 'fruit-rush-market-v1',
    festival: 'fruit-rush-festival-v1',
    designs: 'fruit-rush-designs-v1'
  };

  const displayFields = ['sky','splash','lens','shine','tempo','autoTune','pulse24',...Array.from({length:15},(_,i)=>'light'+i),'cut24','transition','impact24',...Array.from({length:15},(_,i)=>'skin'+i),...Array.from({length:15},(_,i)=>'feel'+i),'spin','flex','tilt','refresh','gleam','gift','ending','peer','skin',...Array.from({length:15},(_,i)=>'bend'+i),'lighting','motion','slice','pool','musicDrive',...Array.from({length:15},(_,i)=>'touch'+i),'animal','affinity','petStyle','dock','hintSlot','boosterOrder','slowFinish','finishMotion',
    'syncPulses','juice','performance','parade','conflict','layout', 'captions', 'adaptive', 'flash', 'magnifier', 'ambience', 'serving',
    'interval', 'cue', 'contrast', 'stereo', 'trip', 'ornament0', 'ornament1', 'ornament2', 'ornament3', 'battery', 'narration', 'scan', 'fold', 'matchPulse', 'powerPulse', 'rewardPulse', 'scene'];
  const record = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const labels = value => Array.isArray(value) ? value.filter(item =>
    typeof item === 'string' && /^[a-z0-9:-]{1,60}$/.test(item)).slice(0, 150) : [];

  function extras(input) {
    if (!record(input)) return {};
    const result = {};
    for (const name of Object.keys(extraKeys)) {
      const source = input[name];
      if (!record(source)) continue;
      const item = result[name] = {};
      if (record(source.settings)) item.settings = Object.fromEntries(displayFields.flatMap(field => {
        const value = source.settings[field];
        return typeof value === 'boolean' || typeof value === 'number' && value >= 0 && value <= 100 ||
          typeof value === 'string' && /^[a-z0-9-]{1,30}$/.test(value) ? [[field, value]] : [];
      }));
      for (const field of ['stamps', 'restored', 'medals']) if (Array.isArray(source[field])) item[field] = labels(source[field]);
      if(name==='festival'){
        if(record(source.collections))item.collections=Object.fromEntries(Object.entries(source.collections)
          .filter(([k,row])=>/^\d{6}$/.test(k)&&record(row)).map(([k,row])=>[k,{
            qty:Array.from({length:15},(_,i)=>validInt(row.qty?.[i],0,999999)?row.qty[i]:0),
            points:validInt(row.points,0,9999999)?row.points:0,
            claimed:!!row.claimed,packs:validInt(row.packs,0,999999)?row.packs:0
          }]));
        if(record(source.history))item.history=Object.fromEntries(Object.entries(source.history)
          .filter(([key,val])=>/^\d{1,7}:[A-F0-9]{8}:[ra]$/.test(key)&&validInt(val,1,100000000)));
        if(Array.isArray(source.cups))item.cups=[...new Set(source.cups.filter(x=>validInt(x,1,engine.TOTAL)))];
      }
      if (name === 'lost') {
        for (const field of ['treasures', 'weekly']) if (Array.isArray(source[field])) {
          item[field] = [...new Set(source[field].filter(id => field === 'treasures' ? validInt(id, 1, engine.TOTAL) :
            typeof id === 'string' && /^\d{1,6}:(?:[a-z]+:\d{1,6}|prize:[0-2])$/.test(id)))];
        }
      }
      if (record(source.patterns)) item.patterns = Object.fromEntries(['gate', 'vine', 'frost', 'lock'].flatMap(field =>
        ['plain', 'stripe', 'dot', 'grid'].includes(source.patterns[field]) ? [[field, source.patterns[field]]] : []));
      if (record(source.records)) item.records = Object.fromEntries(Object.entries(source.records).slice(-100).flatMap(([id, row]) => {
        if (!/^[a-z]+:[0-9]{1,5}(?::[a-z]+)?$/.test(id) || !record(row) || !validInt(row.time, 1, 86400000)) return [];
        const splits = Array.isArray(row.splits) ? row.splits.slice(0, 70).map(split =>
          record(split) && validInt(split.score, 0, 100000000) && validInt(split.stage, 0, 99) ?
            { score: split.score, stage: split.stage, ...(validInt(split.elapsed, 1, 86400000) ? { elapsed: split.elapsed } : {}) } : null) : [];
        return [[id, { time: row.time, score: validInt(row.score, 0, 100000000) ? row.score : 0, splits }]];
      }));
    }
    return result;
  }

  function mergeExtras(current, incoming) {
    const own = extras(current);
    for (const [name, other] of Object.entries(extras(incoming))) {
      const item = own[name] ?? (own[name] = {});
      for (const [field, value] of Object.entries(other)) {
        if (Array.isArray(value)) item[field] = [...new Set([...(item[field] ?? []), ...value])];
        else if (field==='history') {
          item.history??={};
          for(const [k,v] of Object.entries(value))item.history[k]=Math.max(item.history[k]||0,v);
        } else if(field==='collections'){
          // Keep the local wallet on conflict, merge missing seasons and never grant a second season chest.
          item.collections??={};
          for(const [k,v] of Object.entries(value)){
            if(!item.collections[k])item.collections[k]=v;
            else {const a=item.collections[k];a.claimed||=v.claimed;a.qty=a.qty.map((x,i)=>x||Math.min(1,v.qty[i]));}
          }
        }
        else if (field === 'records') {
          item.records ??= {};
          for (const [id, row] of Object.entries(value)) {
            if (!item.records[id] || row.time < item.records[id].time) item.records[id] = row;
          }
        } else if (!item[field]) item[field] = value;
      }
    }
    return extras(own);
  }

  function proof(card) {
    return JSON.stringify(card.actions);
  }

  const newRoutes = ['pressure', 'graft', 'weighted', 'shelter', 'compost'];

  const gardenRoutes = ['reservoir', 'scion', 'pulley', 'monsoon', 'mulch'];
  function packChallenge(id, variant, clock, rules = engine.heights.includes(variant) ? 24 : engine.festival.includes(variant) ? 23 : engine.markets.includes(variant) ? 22 : engine.lostKinds.includes(variant) ? 21 : gardenRoutes.includes(variant) ? 19 : 18) {
    return validInt(id, 1, engine.TOTAL) && (variant === 'campaign' || Object.hasOwn(engine.routeModes, variant)) &&
      [13, 18, 19, 21, 22, 23, 24].includes(rules) && (rules>=24 || !engine.heights.includes(variant)) && (rules>=23 || !engine.festival.includes(variant)) && (rules>=22 || !engine.markets.includes(variant)) && (rules >= 21 || !engine.lostKinds.includes(variant)) && (rules >= 18 || !newRoutes.includes(variant)) && (rules >= 19 || !gardenRoutes.includes(variant)) &&
      ['standard', 'relaxed', 'sprint'].includes(clock) ? 'FR' + rules + '.' + id + '.' + variant + '.' + clock : null;
  }

  function openChallenge(text) {
    const [, rule, raw, variant, clock] = /^FR(13|18|19|21|22|23|24)\.([1-9]\d{0,4})\.([a-z]+)\.(standard|relaxed|sprint)$/.exec(String(text).trim()) ?? [];
    return packChallenge(Number(raw), variant, clock, Number(rule)) ? { id: Number(raw), variant, clock, rules: Number(rule) } : null;
  }

  function duelResult(scores, bestOf) {
    const wins = [0, 0];
    for (let i = 0; i + 1 < scores.length; i += 2) {
      const [first, second] = scores.slice(i, i + 2);
      const order = Number(first.won) - Number(second.won) || first.score - second.score || first.moves - second.moves ||
        first.cascade - second.cascade;
      if (order) wins[(order > 0 ? first.player : second.player) - 1]++;
    }
    return { wins, done: scores.length >= bestOf * 2 || wins.some(win => win > Math.floor(bestOf / 2)) };
  }

  function parseBackup(text) {
    if (typeof text !== 'string' || text.length > 4500000) return null;
    try {
      const data = JSON.parse(text);
      if (data?.format !== 'Fruit Rush' || data.version !== 1 || !data.progress || !data.supplies ||
        typeof data.progress !== 'object' || typeof data.supplies !== 'object' ||
        Array.isArray(data.progress) || Array.isArray(data.supplies)) return null;
      if (data.run && !replay(data.run)) return null;
      if (data.extras !== undefined) data.extras = extras(data.extras);
      return data;
    } catch {
      return null;
    }
  }

  return { cap, weekOf, weeklyLevel, playerName, teamName, replay, coordinate, drillLevel, order, orderMet, scoreCard, verifyCard, divisionOf, roleOf, roles, chain, mergeSave, extraKeys, extras, proof, packChallenge, openChallenge, duelResult, parseBackup };
})();

if (typeof module !== 'undefined') module.exports = OrchardExpedition;
