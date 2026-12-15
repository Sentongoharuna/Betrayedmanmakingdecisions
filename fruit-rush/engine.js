'use strict';

const FruitEngine = (() => {
  const nutrition = typeof module === 'undefined' ? FruitGuide : require('./fruit-guide.js');
  const WIDTH = 8;
  const CELLS = WIDTH * WIDTH;
  const TOTAL = 10000;
  const LINE = 16;
  const BURST = 32;
  const PRISM = LINE | BURST;
  const GIANT = 64;
  const TALENTS = [128, 256];
  const EMPTY = -1;
  const VOID = -2;
  const validTile = tile => tile >= 0;
  const MELON = 6;
  const MELON_LEVEL = 16;
  const GRAPE = 7;
  const GRAPE_LEVEL = 18;
  const PINEAPPLE = 8;
  const PINEAPPLE_LEVEL = 22;
  const isMystery = id => id % 12 === 0;
  const power = tile => validTile(tile) ? tile & (PRISM | GIANT | TALENTS[0] | TALENTS[1]) : 0;
  const color = tile => validTile(tile) ? tile & 15 : tile;
  const neighbors = Array.from({ length: CELLS }, (_, cell) =>
    [cell - WIDTH, cell + WIDTH, cell - 1, cell + 1]
      .filter(other => other >= 0 && other < CELLS && adjacent(cell, other)));

  function random(seed) {
    function pick(limit) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return Math.floor(seed / 4294967296 * limit);
    }
    pick.fork = () => random(seed);
    return pick;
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
          if (validTile(tile) && end - start >= 3) {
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
        if (b >= CELLS || !adjacent(a, b) || !validTile(board[a]) || !validTile(board[b])) continue;
        if (power(board[a]) || power(board[b])) {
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

  function freshBoard(pick, colors, holes = []) {
    let board;
    do {
      board = [];
      for (let i = 0; i < CELLS; i++) {
        if (holes.includes(i)) { board.push(VOID); continue; }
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
      board: level.board.slice(), crates: new Set(level.crates),
      frost: new Map(level.frost), thawed: 0, nectar: new Set(level.nectar), collected: 0,
      colors: level.colors, palette: level.palette, extended: false,
      swaps:0, moves: level.moves, score: 0, counts: Array(level.palette ? nutrition.fruits.length : level.colors).fill(0), broken: 0,
      pick: random(level.refill), goals: level.goals,
      route: level.route ? {
        ...level.route, blockers: new Map(level.route.blockers), pods: level.route.pods.slice(), delivered: 0,
        stage: 0, pending: new Set(level.route.gates[0]), finaleShown: false, turns: 0, direction: 1, axes: 0, produced: 0, opened: 0, lastRouteTurn: -1, lastValveTurn: -1, partnerCounts: [0, 0], activeShelters: [], wet: false, valve: 0, carry: null
      } : null
    };
  }

  function goalValue(state, goal) {
    if(goal.type==='turns')return state.swaps;
    if (goal.type === 'route') {
      const route = state.route;
      if (markets.includes(route.kind)||festival.includes(route.kind)||heights.includes(route.kind)) return route.opened;
      if (route.kind === 'minerals') return nutrition.mineralTotal(state.counts, route.mineral);
      if (route.kind === 'flutter' || route.kind === 'glow') return route.opened;
      if (route.kind === 'goldgate') return route.stage;
      if (route.kind === 'teamharvest') return route.partnerCounts.filter((count, i) => count >= route.targets[i]).length;
      if (route.kind === 'reservoir') return route.west + route.east;
      if (['pulley', 'weighted', 'lift', 'drops', 'delivery', 'nursery'].includes(route.kind)) return route.delivered;
      if (route.kind === 'pressure') return route.stage;
      if (['scion', 'mulch', 'graft', 'compost'].includes(route.kind)) return route.opened;
      if (['bridge', 'lock'].includes(route.kind)) return route.opened;
      if (route.kind === 'crossgate') return Number(Boolean(route.axes & 1)) + Number(Boolean(route.axes & 2));
      if (['monsoon', 'shelter', 'ripe', 'draftsun', 'draftcanopy', 'draftrain', 'tide', 'storm', 'relay', 'sluice', 'switchlane', 'dispenser'].includes(route.kind)) return state.score;
      if (route.kind === 'trek' || journeyModes[route.kind]) return route.stage;
      if (route.gates.length > 2 || route.kind === 'gates' || route.finale) return route.stage;
      if (route.kind === 'islands' || route.kind === 'chutes' || route.kind === 'lanes') return state.score;
      if (route.kind === 'weeds') return Number(route.blockers.size === 0);
      if (route.kind === 'fork') return Number(route.branches.some(path => path.every(cell => !route.blockers.has(cell))));
      return route.total - route.blockers.size;
    }
    if (goal.type === 'score') return state.score;
    if (goal.type === 'crate') return state.broken;
    if (goal.type === 'frost') return state.thawed;
    if (goal.type === 'nectar') return state.collected;
    if (goal.type === 'nutrition') return nutrition.points(state.counts, goal.group);
    return state.counts[goal.color];
  }

  function complete(state) {
    return state.goals.length > 0 && state.goals.every(goal => goalValue(state, goal) >= goal.amount);
  }

  const lessons = [
    { id: 'canopy', name: 'Canopy Wave', powers: [LINE, BURST], tip: 'Pair a Crossbeam and a Sunburst to spread the blast.' },
    { id: 'bloom', name: 'Prism Bloom', powers: [PRISM, LINE], tip: 'Pair a Prism and a Crossbeam to clear matching fruit and nearby tiles.' },
    { id: 'aurora', name: 'Orchard Aurora', powers: [PRISM, PRISM], tip: 'Pair two Prisms to strike all 64 tiles.' }
  ];

  function createLesson(id) {
    const lesson = lessons.find(item => item.id === id);
    if (!lesson) throw new RangeError('Unknown fusion lesson');
    const board = freshBoard(random(901 + lessons.indexOf(lesson)), 6);
    const pair = [27, 28];
    pair.forEach((cell, index) => { board[cell] |= lesson.powers[index]; });
    const state = createState({ board, crates: [], frost: [], nectar: [], colors: 6, moves: 1, refill: 631, goals: [] });
    return { state, pair };
  }

  function cloneState(state) {
    return {
      ...state, board: state.board.slice(), counts: state.counts.slice(),
      crates: new Set(state.crates), frost: new Map(state.frost), nectar: new Set(state.nectar),
      pick: state.pick.fork(),
      route: state.route ? { ...state.route, blockers: new Map(state.route.blockers), pods: state.route.pods.slice(),
        pending: new Set(state.route.pending), partnerCounts: state.route.partnerCounts.slice(), activeShelters: state.route.activeShelters.slice() } : null
    };
  }

  function findHint(state) {
    if (state.moves < 1 || complete(state)) return null;
    const initial = state.goals.map(goal => goalValue(state, goal));
    let best;
    for (const move of legalMoves(state.board)) {
      const trial = cloneState(state);
      if(!play(trial, ...move))continue;
      const gain = trial.goals.map((goal, index) => Math.max(0,
        Math.min(goal.amount, goalValue(trial, goal)) - initial[index]));
      const rank = gain.reduce((sum, points, index) => sum + points /
        Math.max(1, trial.goals[index].amount - initial[index]), 0) + (complete(trial) ? 10 : 0);
      const score = trial.score - state.score;
      if (!best || rank > best.rank || (rank === best.rank && score > best.score)) {
        best = { move, gain, rank, score };
      }
    }
    return best ?? null;
  }

  function seedCrossbeam(state) {
    const center = 3 * WIDTH + 3;
    if (!validTile(state.board[center]) || power(state.board[center])) return false;
    state.board[center] = color(state.board[center]) | LINE;
    return true;
  }

  function fruitChoices(board) {
    return nutrition.fruits.flatMap((_, index) =>
      board.some(tile => color(tile) === index && !power(tile)) ? [index] : []);
  }

  function giantChoices(board) {
    return fruitChoices(board).filter(index => nutrition.fruits[index].grade === 'A');
  }

  function featuredFruits(id) {
    if (id >= PINEAPPLE_LEVEL && id % 20 === 2) return [MELON, GRAPE, PINEAPPLE];
    if (id >= GRAPE_LEVEL && id % 4 === 2) return [MELON, GRAPE];
    if (id >= MELON_LEVEL && id % 4 === 0) return [MELON];
    return [];
  }

  function levelFruitTypes(id) {
    const rare = featuredFruits(id);
    return Array.from({ length: rare.length ? rare.at(-1) + 1 : id <= 12 ? 5 : MELON }, (_, i) => i);
  }

  function goalTargets(state, goals = state.goals) {
    return goals.flatMap(goal => {
      if (goalValue(state, goal) >= goal.amount) return [];
      if(goal.type==='turns')return [];
      if (goal.type === 'route') {
        const { blockers, pods, pending } = state.route;
        return [...blockers.keys(), ...pods, ...pending, ...(['roots','monkey'].includes(state.route.kind) ? state.route.track.slice(0,1):[])];
      }
      if (goal.type === 'crate') return [...state.crates];
      if (goal.type === 'frost') return [...state.frost.keys()];
      if (goal.type === 'nectar') return [...state.nectar].flatMap(index => [index, ...neighbors[index]]);
      if (goal.type === 'fruit') return state.board.flatMap((tile, index) => color(tile) === goal.color ? [index] : []);
      if (goal.type === 'nutrition') return state.board.flatMap((tile, index) =>
        nutrition.fruits[color(tile)]?.group === goal.group ? [index] : []);
      return [];
    });
  }

  function talentPreview(board, from, to) {
    const mode = TALENTS.indexOf(power(board[from]));
    if (mode === -1 || !neighbors[from]?.includes(to)) return [];
    const preview = board.slice();
    swap(preview, from, to);
    return talentCells(preview, to, color(preview[to]), mode);
  }

  function seedGiant(state, fruit, mode = null, placement = 'center', exact = null) {
    if (mode === null ? !giantChoices(state.board).includes(fruit)
      : !TALENTS[mode] || !fruitChoices(state.board).includes(fruit)) return false;
    const center = (WIDTH - 1) / 2;
    const distance = index => Math.abs(index % WIDTH - center) + Math.abs(Math.floor(index / WIDTH) - center);
    const eligible = state.board.flatMap((tile, index) => color(tile) === fruit && !power(tile) ? [index] : []);
    function value(index) {
      if (placement === 'edge') return distance(index);
      if (placement !== 'goal' || mode === null) return -distance(index);
      const targets = new Set(goalTargets(state));
      const preview = state.board.slice();
      preview[index] |= TALENTS[mode];
      return Math.max(...neighbors[index].map(to =>
        talentPreview(preview, index, to).filter(cell => targets.has(cell)).length)) * WIDTH * 2 - distance(index);
    }
    if (exact !== null && !eligible.includes(exact)) return false;
    const position = exact ?? eligible.map(index => ({ index, score: value(index) }))
      .reduce((best, current) => current.score > best.score ? current : best).index;
    state.board[position] |= mode === null ? GIANT : TALENTS[mode];
    return true;
  }

  function play(state, a, b, animate = false) {
    if (state.moves < 1 || !Number.isInteger(a) || !Number.isInteger(b) ||
        a < 0 || b < 0 || a >= CELLS || b >= CELLS || !adjacent(a, b) || !validTile(state.board[a]) || !validTile(state.board[b])) return null;
    if(state.route?.kind==='honey' && (state.route.blockers.has(a)||state.route.blockers.has(b)))return null;
    const board = state.board;
    if (state.route?.kind === 'scion' && !state.route.choice) {
      choose(state, [...state.route.blockers.keys()].map(cell => neighbors[cell][0]));
    }
    swap(board, a, b);
    const activated = [a, b].filter(index => power(board[index]));
    if (!activated.length && !runs(board).length) {
      swap(board, a, b);
      return null;
    }
    const targets = new Map([[a, color(board[b])], [b, color(board[a])]]);
    state.moves--;state.swaps=(state.swaps||0)+1;
    return resolve(state, activated, animate, [b, a], targets, describeFusion(board, activated), true);
  }

  function tap(state, index, animate = false) {
    if (!Number.isInteger(index) || index < 0 || index >= CELLS || !validTile(state.board[index]) || state.moves < 1 || complete(state)) return null;
    return resolve(state, [index], animate);
  }

  function replant(state) {
    if (state.moves < 1 || complete(state)) return false;
    state.board = replantedBoard(state);
    return true;
  }

  function extend(state) {
    if (state.extended || complete(state)) return false;
    state.extended = true;
    state.moves += 3;
    if (!legalMoves(state.board).length) replant(state);
    return true;
  }

  function talentCells(board, index, fruit, mode) {
    const row = Math.floor(index / WIDTH);
    const col = index % WIDTH;
    const { hit } = nutrition.talents[fruit].modes[mode];
    return board.flatMap((tile, cell) => {
      const x = Math.abs(cell % WIDTH - col);
      const y = Math.abs(Math.floor(cell / WIDTH) - row);
      return validTile(tile) && (cell === index || hit(x, y, color(tile) === fruit, neighbors[cell].some(n => color(board[n]) === fruit))) ? [cell] : [];
    });
  }

  function blastCells(board, index, targets) {
    const row = Math.floor(index / WIDTH);
    const col = index % WIDTH;
    const charge = power(board[index]);
    const talent = TALENTS.indexOf(charge);
    if (talent !== -1) return talentCells(board, index, color(board[index]), talent);
    switch (charge) {
      case PRISM: {
        const target = targets.get(index) ?? color(board[index]);
        return board.flatMap((tile, cell) => color(tile) === target ? [cell] : []);
      }
      case GIANT: {
        const group = nutrition.fruits[color(board[index])].group;
        return board.flatMap((_, cell) => {
          const across = Math.abs(cell % WIDTH - col);
          const down = Math.abs(Math.floor(cell / WIDTH) - row);
          const hit = group === 'vitamin' ? across <= 1 : group === 'water' ? down <= 1 : across <= 2 && down <= 2;
          return hit ? [cell] : [];
        });
      }
      case BURST: {
        const area = [];
        for (let y = Math.max(0, row - 1); y <= Math.min(WIDTH - 1, row + 1); y++) {
          for (let x = Math.max(0, col - 1); x <= Math.min(WIDTH - 1, col + 1); x++) area.push(y * WIDTH + x);
        }
        return area;
      }
      default: return Array.from({ length: WIDTH }, (_, i) => [row * WIDTH + i, i * WIDTH + col]).flat();
    }
  }

  function newPowers(matched, preferred, fired) {
    const charges = new Map();
    function charge(cells, type) {
      const index = [...preferred, ...cells].find(cell =>
        cells.includes(cell) && !fired.has(cell) && !charges.has(cell));
      if (index !== undefined) charges.set(index, type);
    }
    const intersections = new Set();
    const seen = new Set();
    for (const line of matched) {
      for (const cell of line) {
        if (seen.has(cell)) intersections.add(cell);
        seen.add(cell);
      }
    }
    matched.filter(line => line.length >= 5).forEach(line => charge(line, PRISM));
    for (const cell of intersections) charge([cell], BURST);
    matched.filter(line => line.length === 4 && !line.some(cell => intersections.has(cell)))
      .forEach(line => charge(line, LINE));
    return charges;
  }

  function describeFusion(board, activated) {
    if (activated.length !== 2) return null;
    const [one, two] = activated.map(index => power(board[index]));
    if (one === PRISM && two === PRISM) return 'Orchard Aurora';
    if (one === PRISM || two === PRISM) return 'Prism Bloom';
    if (one >= GIANT || two >= GIANT) return 'Giant Harvest';
    return 'Canopy Wave';
  }

  function addFusionHits(hits, fusion, board, activated, targets) {
    if (!fusion) return;
    if (fusion === 'Orchard Aurora') {
      for (let i = 0; i < CELLS; i++) hits.add(i);
    } else if (fusion === 'Prism Bloom') {
      const prism = activated.find(index => power(board[index]) === PRISM);
      for (const index of blastCells(board, prism, targets)) {
        neighbors[index].forEach(cell => hits.add(cell));
      }
    } else {
      for (const center of activated) {
        for (const neighbor of neighbors[center]) {
          hits.add(neighbor);
          neighbors[neighbor].forEach(cell => hits.add(cell));
        }
      }
    }
  }

  function routeView(route) {
    return route ? {
      kind: route.kind, phase:route.phase, cuts:route.cuts, guard:route.guard, stolen:route.stolen, mineral: route.mineral, escaped: route.escaped, west: route.west, east: route.east, output: route.output, track: route.track, podTags: route.podTags, exits: Object.values(route.exits ?? {}), blockers: [...route.blockers], pods: route.pods.slice(),
      pending: [...route.pending], holes: route.holes, transport: route.transport, turns: route.turns,
      objective: route.steps?.[route.stage], nextObjective: route.steps?.[route.stage + 1],
      total: route.total, valve: route.valve, wet: route.wet, carry: route.carry, players: route.players, pockets: route.pockets,
      partnerCounts: route.partnerCounts?.slice(), shelters: route.activeShelters?.slice(), weights: route.weights, targets: route.targets, growth: route.growth, direction: route.direction, axes: route.axes, opened: route.opened, produced: route.produced, trigger: route.trigger, recipe: route.recipe, switchCell: route.switchCell, cargo: route.cargo, stage: route.stage, delivered: route.delivered, finaleShown: route.finaleShown
    } : null;
  }

  function advanceRoute(route, hits, rays) {
    if (!route) return;
    if(heights.includes(route.kind))return;
    if(festival.includes(route.kind)){
      for(const [cell,layers] of route.blockers){
        if(route.track.includes(cell) ? !rays?.has(cell) : !hits.includes(cell)&&!neighbors[cell].some(x=>hits.includes(x)))continue;
        if(layers>1)route.blockers.set(cell,layers-1);
        else {route.blockers.delete(cell);route.opened++;}
      }
      return;
    }
    if(route.kind==='monkey'){
      route.opened+=hits.length;
      if(hits.includes(route.track[0])) route.guard=Math.max(route.guard,1);
      return;
    }
    if(route.kind==='roots'){
      while(route.track.length && hits.includes(route.track[0])){ route.track=route.track.slice(1); route.opened++; }
      return;
    }
    if(route.kind==='cache'||route.kind==='honey'){
      for (const cell of route.blockers.keys()){
        if(!hits.includes(cell)&&!(route.kind==='honey'&&neighbors[cell].some(x=>hits.includes(x))))continue;
        route.blockers.delete(cell);
        route.opened++;
        if(route.kind==='cache')route.gifts=[...(route.gifts??[]),cell];
      }
      return;
    }
    if (route.kind === 'flutter') {
      route.track = route.track.filter(cell => !hits.includes(cell));
      route.opened = route.total - route.track.length;
      return;
    }
    if (route.kind === 'glow') {
      for (const [cell, count] of route.blockers) {
        if (!hits.some(hit => hit === cell || adjacent(cell, hit))) continue;
        if (count === 1) route.blockers.delete(cell);
        else route.blockers.set(cell, count - 1);
        route.opened++;
      }
      return;
    }
    if (route.kind === 'pulley' || route.kind === 'lift' || route.kind === 'weighted') {
      route.pods = route.pods.flatMap(pod => {
        let climb = hits.filter(cell => cell < pod && cell % WIDTH === pod % WIDTH).length;
        if (route.kind === 'pulley') climb = Number(hits.includes(route.weights[pod % WIDTH]));
        if (route.kind === 'weighted' && hits.includes(route.weights[pod % WIDTH])) climb++;
        const next = pod - climb * WIDTH;
        if (next > route.exits[pod % WIDTH]) return [next];
        route.delivered++;
        return [];
      });
    } else if (route.kind === 'drops' || route.kind === 'delivery') {
      route.pods = route.pods.flatMap(pod => {
        let fall = 0;
        for (let below = pod; below < CELLS; below += WIDTH) if (hits.includes(below)) fall++;
        const next = pod + fall * WIDTH;
        const exit = route.exits?.[pod % WIDTH] ?? CELLS - WIDTH + pod % WIDTH;
        if (next <= exit) return [next];
        route.delivered++;
        return [];
      });
    } else if (route.kind === 'goldgate' || route.kind === 'gates' || route.finale) {
      for (const hit of hits) route.pending.delete(hit);
      if (route.pending.size === 0 && route.stage < route.gates.length) {
        route.stage++;
        route.pending = new Set(route.gates[route.stage]);
      }
    } else {
      for (const hit of hits) {
        const layers = route.blockers.get(hit);
        if (layers === 1) route.blockers.delete(hit);
        if (layers > 1) route.blockers.set(hit, layers - 1);
      }
    }
  }

  const journeyModes = {
    pollinate: { title: 'Pollinator Relay', help: 'Match the requested fruit on each blossom to guide the bee along its route.' },
    valves: { title: 'Irrigation Valves', help: 'Clear the valve to direct water to the marked bed. Clear the bed while water points toward it.' },
    packing: { title: 'Market Packing', help: 'Collect fruit for the current order. Each packed order unlocks the next one.' },
    tide: { title: 'Tidal Orchard', help: 'Every second turn the tide covers or uncovers the marked pockets, changing where fruit can fall.' },
    lantern: { title: 'Lantern Trail', help: 'Clear fruit near the marked lantern to light a clue and reveal the next part of the trail.' },
    storm: { title: 'Storm Forecast', help: 'The wind moves the marked row after each swap. Check the forecast before the gust changes direction.' },
    relay: { title: 'Cooperative Harvest', help: 'Take turns on one board. Each player earns a score bonus by matching their assigned fruit.' },
    carry: { title: 'Carryover Finale', help: 'Clear either marked reward tile to advance. One grants an extra move on the next board, and one brings a Crossbeam.' }
  };

  const heights=['orchid','prismfall','press','guardian','cavern'];
  // Use the actual cascade solver to select attainable targets. Never give
  // the player credit during this pass or mutate the campaign board.
  function summitBoard(level,kind){
    const id=level.number,k=heights.indexOf(kind),n=id+167*(k+1);
    const palette=Array.from({length:level.colors},(_,i)=>(n*11+i*7)%15);
    const board=level.board.map(tile=>palette[color(tile)]|power(tile));
    const anchor=(n*23)%64;
    board[anchor]=color(board[anchor])|[BURST,LINE,TALENTS[n%2],BURST,LINE][k];
    board[anchor^1]=color(board[anchor^1])|LINE;
    const route={kind,blockers:[],gates:[[],[]],pods:[],track:[],total:0,prize:0,cargo:color(board[anchor])};
    if(kind==='prismfall')route.track=[(anchor+13)%64,(anchor+33)%64,(anchor+51)%64];
    if(kind==='press'){
      const r=8*(n%8);
      route.track=Array.from({length:8},(_,i)=>r+(n%3?i:7-i));
      route.blockers.push([route.track[0],1]);
    }
    const result={...level,board,palette,route,goals:[],solution:[]};
    const proof=createState(result),waves=[];
    for(let i=0;i<6+n%3;i++){
      const legal=legalMoves(proof.board);
      const pair=i?legal[(n*11+17*i)%legal.length]:[anchor,anchor^1];
      result.solution.push(pair);
      const move=play(proof,...pair,kind==='orchid'||kind==='cavern');
      for(const f of move.frames)if(f.removed.length>=2)waves.push(f.removed);
    }
    if(kind==='orchid'||kind==='cavern'){
      const used=new Set();
      for(const hits of waves){
        const row=hits.filter(c=>!used.has(c));
        if(kind==='orchid'&&row.length>=2) {
          used.add(row[0]);used.add(row.at(-1));
        } else if(kind==='cavern'&&row.length)used.add(row[n%row.length]);
        if(used.size>=(kind==='orchid'?6:4)+2*(n%2))break;
      }
      route.track=[...used];
      route.total=used.size/(kind==='orchid'?2:1);
      route.prize=kind==='cavern'?used.size*4:used.size;
    }else{
      route.total=Math.max(1,Math.floor(proof.route.opened*(kind==='guardian'?.91:.82)));
      route.prize=kind==='guardian'?25:5;
    }
    result.goals=[{type:'route',amount:route.total},{type:'score',amount:Math.max(10,Math.floor(proof.score*.84/10)*10)}];
    return result;
  }
  // Calibrate three separate health bars against the route's legal solution.
  function guardianBattle(l){
    if(l.route?.kind!=='guardian')return l;
    const s=createState(l),bars=[];
    for(let i=0;i<l.solution.length;i++){
      play(s,...l.solution[i]);
      bars[Math.floor(3*i/l.solution.length)]=s.route.opened;
    }
    const cuts=[];let total=0,prev=0;
    for(const hp of bars){
      total+=Math.max(1,Math.floor((hp-prev)*.82));cuts.push(total);prev=hp;
    }
    return {...l,route:{...l.route,total,cuts,phase:0,shieldTurn:-1,prize:40},
      goals:[{type:'route',amount:total},l.goals[1]]};
  }
  function summitHits(state,removed,combo,fired) {
    const r=state.route;
    if(!r||!heights.includes(r.kind))return;
    const hit=c=>removed.includes(c);
    const touching=c=>hit(c)||neighbors[c].some(hit);
    if(r.kind==='guardian'){
      const affinity=removed.filter(c=>color(state.board[c])===r.cargo).length;
      const shield=(r.turns+1)%3===0&&!fired.size&&!affinity;
      let damage=(shield?Math.floor(removed.length/2):removed.length)+fired.size*4+affinity*2+Math.min(5,combo-1);
      if(r.cuts){
        if(r.shieldTurn===state.swaps||r.phase>=3)return;
        if(r.phase===0)damage+=affinity;
        else if(r.phase===1)damage+=fired.size*6;
        else damage+=Math.max(0,combo-1)*4;
        r.opened=Math.min(r.cuts[r.phase],r.opened+damage);
        if(r.opened===r.cuts[r.phase]){r.phase++;r.shieldTurn=state.swaps;}
      }else r.opened+=damage;
      r.output=shield?'Shield absorbed half':affinity?'Affinity bonus':fired.size?'Power strike':'Direct hit';
    }
    if(r.kind==='orchid'){
      const left=[];
      for(let j=0;j<r.track.length;j+=2){
        if(touching(r.track[j])&&touching(r.track[j+1]))r.opened++;
        else left.push(r.track[j],r.track[j+1]);
      }
      r.track=left;
    }
    if(r.kind==='press'){
      // A matched inlet activates all consecutive pipes already primed.
      for(const c of r.track)if(touching(c))r.blockers.set(c,1);
      while(r.stage<8&&r.blockers.has(r.track[r.stage]))r.stage++;
      r.opened+=r.stage+removed.filter(c=>color(state.board[c])===r.cargo).length;
    }
    if(r.kind==='cavern'&&r.track.length&&hit(r.track[0])){
      r.opened++;r.track=r.track.slice(1);
    }
    if(r.kind==='prismfall')r.opened+=r.track.filter(hit).length*3+removed.filter(c=>color(state.board[c])===r.cargo).length;
  }


  const festival=['crystal','blanket','baskets','crown'];
  const markets=['honey','roots','cache','monkey'];
  const routeModes = {
    orchid:{title:'Twin orchids',help:'Charge both flowers with the same number in one cascade wave. Clear on or beside each.'},
    prismfall:{title:'Changing colours',help:'Each marked tile cycles to the next fruit after a turn. Hit it for 3 drops, or collect the featured fruit for 1.'},
    press:{title:'Juice factory',help:'Clear beside pipes to prime them. Every connected pipe from 1 pumps juice per wave. Featured fruit adds a drop.'},
    guardian:{title:'Summit guardian',help:'Clear fruit to wear down the guardian. Every third turn use a power or the featured fruit to break its shield.'},
    cavern:{title:'Secret orchard',help:'Match on the lit gem. Each discovery lights the next one. Three campaign stars open this orchard.'},
    waterway: { title: 'Irrigation', help: 'Clear the marked gates to carry water across the orchard.' },
    drops: { title: 'Seed Drop', help: 'Clear fruit on or below the seed pods to drop them through the bottom edge.' },
    gates: { title: 'Two-stage Orchard', help: 'Clear the first gate markers to reveal the second set. Both share the same moves.' },
    vines: { title: 'Layered Vines', help: 'Clear fruit on a vine tile once per layer.' },
    fork: { title: 'Irrigation Fork', help: 'Open either marked channel. The branch gates have different layer counts.' },
    delivery: { title: 'Coloured Seed Exits', help: 'Drop each coloured pod to its matching outlet. Clear fruit below each pod.' },
    finale: { title: 'Second-board Finale', help: 'Open the first board’s gates. Finish the new board using the moves and time you have left.' },
    islands: { title: 'Orchard Islands', help: 'Match on the islands. Gaps stop swaps and split the falling fruit into separate sections.' },
    chutes: { title: 'Fruit Chutes', help: 'After each move, the marked entry and exit exchange their fruit once.' },
    lanes: { title: 'Rotating Harvest Lane', help: 'After each move, the marked row rotates one tile. New matches count as cascades.' },
    weeds: { title: 'Living Vines', help: 'Uncleared vines grow to a nearby tile when their turn counter runs out.' },
    shields: { title: 'Blast Gates', help: 'A gate absorbs a row or column blast. Match on a gate to wear down its layers.' },
    shortcut: { title: 'Finale Shortcut', help: 'Open a lighter gate and finish a small target on the second board.' },
    detour: { title: 'Finale Detour', help: 'Open the heavier first gate and finish two targets on the second board.' },
    bridge: { title: 'Reconnecting Islands', help: 'Clear the marked bridge anchor to restore the missing squares.' },
    sluice: { title: 'One-way Chute', help: 'The upper fruit feeds the outlet. Fresh fruit replaces the fruit at the inlet.' },
    switchlane: { title: 'Reversing Harvest Lane', help: 'Clear the marked switch to reverse the moving row.' },
    nursery: { title: 'Seed Nursery', help: 'Make a move to grow a pod, then clear its marked bed to harvest it.' },
    lock: { title: 'Recipe Lock', help: 'Create the indicated special fruit to open the recipe lock.' },
    dispenser: { title: 'Timed Fruit Dispenser', help: 'The marked dispenser releases its fruit every two moves. Every third release is a Crossbeam.' },
    crossgate: { title: 'Two-direction Blast Gate', help: 'Strike the marked tile horizontally and vertically with Crossbeams. Two indicators track the hits.' },
    medley: { title: 'Harvest Finale', help: 'Open the first gates, then clear the two sets of harvest targets while the second board’s lane rotates.' },
    ...journeyModes,
    ripe: { title: 'Ripening Beds', help: 'After two swaps, each marked bed ripens. Clear ripe beds for bonus points.' },
    lift: { title: 'Canopy Basket Lift', help: 'Clear fruit above each basket to raise it toward its canopy exit.' },
    draftsun: { title: 'Seed Draft · Sun', help: 'Play with the Sun seed packet, led by golden jackfruit.' },
    draftcanopy: { title: 'Seed Draft · Canopy', help: 'Play with the Canopy seed packet, led by purple passion fruit.' },
    draftrain: { title: 'Seed Draft · Rain', help: 'Play with both tropical fruits and the Rain seed packet.' },
    trek: { title: 'Three-board Trek', help: 'Cross three connected orchard boards on one move budget. Find the marked clearing on each board.' },
    teamharvest: { title: 'Partner Goals', help: 'Alternate swaps. Each player completes their own fruit quota on the shared board.' },
    pressure: { title: 'Reservoir Pressure', help: 'Open both valves in each bank. When one valve is open, pressure travels to its paired valve.' },
    graft: { title: 'Graft Sockets', help: 'Clear marked sockets to graft the newest fruit in that spot to a neighbouring colour.' },
    weighted: { title: 'Counterweight Lift', help: 'Clear fruit above baskets and hit their counterweights to lift them faster.' },
    shelter: { title: 'Storm Shelters', help: 'Clear the shelter posts to guard adjacent tiles from the rotating gust.' },
    compost: { title: 'Compost Beds', help: 'Clear each compost pile. The last layer feeds a Crossbeam into the bed.' },
    reservoir: { title: 'Shared Reservoir', help: 'Each successful swap pumps two drops. Choose which bed gets priority. Overflow goes to the other bed. Water the west bed for a Crossbeam or the east for a Sunburst.' },
    scion: { title: 'Graft Garden', help: 'Choose a neighbouring fruit for each socket before swapping. Clear the sockets and reach the score target with your new colours.' },
    pulley: { title: 'Linked Pulleys', help: 'Clear each numbered counterweight to lift its matching basket in another column.' },
    monsoon: { title: 'Monsoon Passage', help: 'Watch the forecast. A row shifts every turn and four pockets flood or drain every second turn.' },
    mulch: { title: 'Compost Kitchen', help: 'Clear each bed. Its fruit and its horizontal neighbour make a power. Same fruit makes a Prism, the same nutrient makes a Sunburst, and mixed nutrients make a Crossbeam.' },
    flutter: { title: 'Butterfly Ridge', help: 'Clear the tiles with butterflies. After each swap the survivors fly up one row. Escaped butterflies circle back from below.' },
    glow: { title: 'Firefly Grove', help: 'Match on or beside a lantern to release one firefly per cascade. Empty every lantern.' },
    minerals: { title: 'Mineral Market', help: 'Build a fruit basket to reach the mineral target. Each tile represents 10 g of raw fruit. Check the market rates above the board.' },
    honey: { title:'Kampala · Honey Lane', help:'Honey holds fruit in place. Clear on or beside each amber cell, then reach the score target.' },
    roots: { title:'Jinja · River Roots', help:'Start at the bright root. Clear along the connected roots in order, then finish your score.' },
    cache: { title:'Entebbe · Pier Crates', help:'Clear fruit on the sealed crates. A hidden power lands in each opened crate. Use it to reach the score.' },
    monkey: { title:'Fort Portal · Monkey Trail', help:'Match fruit into the basket. A monkey takes two every turn unless hit or shielded. Fire Avocado to protect the next two turns.' },
    crystal:{title:'Crystal Grove',help:'Only the rays of a fruit power can shatter blue crystals. Start by moving a charged fruit.'},
    blanket:{title:'Hidden Gold',help:'Match on or beside woven squares to lift their layers. Uncover every coin and win to bank the treasure once.'},
    baskets:{title:'Rainbow Baskets',help:'Fill every basket with the exact fruit pictured in its goal. Match several colours in a cascade.'},
    crown:{title:'Pearl Cup final',help:'Break blue crystals with powers, lift woven covers and fill the champion’s basket.'},
    goldgate: { title: 'Golden Pass', help: 'Find both keys on the board, then clear the lock. Earn both trail seals in The Lost Orchard for the hidden treasure.' }
  };

  const routeModifiers = {
    standard: 'Standard', quick: 'Move limit', clean: 'No boosters'
  };

  function routeBoard(level, kind, modifier = 'standard') {
    const board = routeLevel(level, kind);
    if (modifier !== 'quick') return board;
    return { ...board, moves: Math.max(board.solution.length + 1, Math.floor(board.moves * .73)) };
  }

  function boardFingerprint(level) {
    const fields = [level.number, level.board, level.moves, level.crates, level.frost, level.nectar,
      level.colors, level.palette, level.refill, level.goals, level.route ?? null];
    let hash = 2166136261;
    for (const symbol of JSON.stringify(fields)) hash = Math.imul(hash ^ symbol.charCodeAt(0), 16777619);
    return (hash >>> 0).toString(16).padStart(8, '0');
  }

  function routeLevel(level, kind) {
    if (!Object.hasOwn(routeModes, kind)) throw new RangeError('Unknown route');
    if (heights.includes(kind)) return summitBoard(level,kind);
    if (festival.includes(kind)) return festivalRoute(level,kind);
    if (markets.includes(kind)) return marketRoute(level,kind);
    if (lostKinds.includes(kind)) return lostRoute(level, kind);
    if (['reservoir', 'scion', 'pulley', 'monsoon', 'mulch'].includes(kind)) return gardenRoute(level, kind);
    if (['pressure', 'graft', 'weighted', 'shelter', 'compost'].includes(kind)) return workshopRoute(level, kind);
    if (kind === 'trek') return journeyRoute(level, kind);
    if (['ripe', 'lift', 'draftsun', 'draftcanopy', 'draftrain', 'teamharvest'].includes(kind)) return valleyRoute(level, kind);
    if (Object.hasOwn(journeyModes, kind)) return journeyRoute(level, kind);
    if (['islands', 'chutes', 'lanes', 'weeds', 'shields'].includes(kind)) return featureRoute(level, kind);
    if (['bridge', 'sluice', 'switchlane', 'nursery', 'lock', 'dispenser', 'crossgate'].includes(kind)) return harvestRoute(level, kind);
    const base = createState({ ...level, goals: [] });
    const waves = level.solution.flatMap(pair => play(base, ...pair, true).frames.filter(frame => frame.hits.length).map(frame => frame.removed));
    const seen = new Map();
    for (const wave of waves) for (const cell of wave) seen.set(cell, (seen.get(cell) || 0) + 1);
    const offset = level.number % WIDTH;
    const rows = Array.from({ length: WIDTH }, (_, i) => (i + offset) % WIDTH);
    const depth = 2 + Math.floor((level.orchard - 1) / 25);
    const route = { kind, track: [], blockers: [], pods: [], gates: [[], []] };
    let goal;
    if (kind === 'waterway' || kind === 'fork') {
      const paths = rows.map(row => rows.map(col => row * WIDTH + col).sort((a, b) => a - b));
      const candidates = paths.sort((a, b) => b.filter(cell => seen.has(cell)).length - a.filter(cell => seen.has(cell)).length);
      route.track = candidates[0];
      route.blockers = route.track.filter(cell => seen.has(cell)).slice(0, depth + 1).map(cell => [cell, 1]);
      goal = route.blockers.length;
      if (kind === 'fork') {
        const alternate = candidates[1];
        const branch = alternate.filter(cell => seen.has(cell)).slice(0, depth);
        route.branches = [route.blockers.map(([cell]) => cell), branch.length ? branch : alternate.slice(0, 2)];
        for (const cell of route.branches[1]) route.blockers.push([cell, 2]);
        route.track = route.track.concat(alternate);
        goal = 1;
      }
    } else if (kind === 'drops' || kind === 'delivery') {
      const bottom = CELLS - WIDTH;
      route.pods = rows.flatMap(col => {
        const start = [bottom - WIDTH + col, bottom + col].find(cell => {
          const forecast = { kind: 'drops', pods: [cell], delivered: 0 };
          for (const wave of waves) advanceRoute(forecast, wave);
          return forecast.delivered > 0;
        });
        return start === undefined ? [] : [start];
      }).slice(0, Math.max(1, depth - 1));
      if (!route.pods.length) {
        // The documented route always clears tiles. Use its lowest reached cell as the exit.
        const exit = Math.max(...seen.keys());
        route.exits = { [exit % WIDTH]: exit };
        route.pods = [exit];
      }
      if (kind === 'delivery') {
        route.podTags = Object.fromEntries(route.pods.map((cell, index) => [cell % WIDTH, index + 1]));
      }
      goal = route.pods.length;
    } else if (['finale', 'shortcut', 'detour', 'medley'].includes(kind)) {
      const next = generate((level.number + (kind === 'detour' ? 617 : 0)) % TOTAL + 1);
      const finaleState = createState({ ...next, goals: [] });
      const first = play(finaleState, ...next.solution[0], true);
      const destination = first.frames.find(frame => frame.removed.length);
      const limit = kind === 'shortcut' ? 1 : Math.min(3, depth);
      route.gates = [waves[0].slice(0, limit), destination.removed.slice(0, limit)];
      route.finale = { board: next.board, colors: next.colors, refill: next.refill };
      route.solution = [level.solution[0], next.solution[0]];
      if (kind === 'detour') {
        const later = play(finaleState, ...next.solution[1], true).frames.find(frame => frame.removed.length);
        // The second stage can already open in the first cascade. The remaining gate still needs a fresh hit.
        const opening = first.frames.filter(frame => frame.removed.length);
        const extra = opening[1]?.removed ?? later.removed;
        route.gates.push(extra.slice(0, 1));
        route.solution.push(next.solution[1]);
      }
      if (kind === 'medley') {
        route.transport = Array.from({ length: WIDTH }, (_, col) => offset * WIDTH + col);
        route.gates[1] = destination.removed.slice(0, 2);
        const rehearsal = createState({ ...next, crates: [], frost: [], nectar: [], goals: [], route: { ...route, kind: 'lanes', finale: null } });
        play(rehearsal, ...next.solution[0]);
        const step = legalMoves(rehearsal.board)[(level.number + depth) % legalMoves(rehearsal.board).length];
        const last = play(rehearsal, ...step, true).frames.find(frame => frame.removed.length);
        route.gates.push(last.removed.slice(0, Math.min(2, last.removed.length)));
        route.solution.push(step);
      }
      goal = route.gates.length;
    } else if (kind === 'gates') {
      const middle = Math.max(1, Math.floor(waves.length / 2));
      const west = [...new Set(waves.slice(0, middle).flat())];
      const east = [...new Set(waves.slice(middle).flat())];
      const preferred = (cells, right) => {
        const half = cells.filter(cell => (cell % WIDTH >= WIDTH / 2) === right);
        return (half.length ? half : cells).slice(0, depth);
      };
      route.gates = [preferred(west, false), preferred(east, true)];
      goal = 2;
    } else {
      const best = [...seen.entries()].sort((a, b) => b[1] - a[1] || (a[0] + offset) % CELLS - (b[0] + offset) % CELLS);
      route.blockers = best.slice(0, depth + 1).map(([cell, count], rank) => [cell, Math.min(count, rank ? 2 : 3)]);
      goal = route.blockers.length;
    }
    route.total = goal;
    return { ...level, route, solution: route.solution ?? level.solution, goals: [{ type: 'route', amount: goal }] };
  }

  function featureRoute(level, kind) {
    const index = level.number % WIDTH;
    const masks = [
      [0, 1, 8, 9, 54, 55, 62, 63],
      [3, 11, 19, 27, 35, 43, 51, 59],
      [0, 7, 8, 15, 48, 55, 56, 63]
    ];
    const route = { kind, track: [], blockers: [], pods: [], gates: [[], []] };
    const variant = { ...level, route, goals: [] };
    if (kind === 'islands') {
      route.holes = masks[level.number % masks.length];
      variant.board = level.board.map((tile, cell) => route.holes.includes(cell) ? VOID : tile);
      if (!legalMoves(variant.board).length) variant.board = freshBoard(random(level.refill), level.colors, route.holes);
      variant.crates = level.crates.filter(cell => !route.holes.includes(cell));
      variant.nectar = level.nectar.filter(cell => !route.holes.includes(cell));
      variant.frost = level.frost.filter(([cell]) => !route.holes.includes(cell));
    }
    if (kind === 'chutes') route.transport = [index, CELLS - 1 - index];
    if (kind === 'lanes') route.transport = Array.from({ length: WIDTH }, (_, col) => index * WIDTH + col);
    const probe = createState(variant);
    const solution = [];
    const rounds = kind === 'weeds' || kind === 'shields' ? 1 : 3;
    for (let i = 0; i < rounds; i++) {
      const moves = legalMoves(probe.board);
      const move = moves[(level.number + i * 19) % moves.length];
      const frames = play(probe, ...move, true).frames;
      if (kind === 'weeds' || kind === 'shields') {
        route.blockers = frames.find(frame => frame.removed.length).removed.slice(0, kind === 'weeds' ? 3 : 2)
          .map(cell => [cell, 1]);
        if (kind === 'weeds') route.growth = 2 + index % 3;
      }
      solution.push(move);
    }
    const amount = kind === 'weeds' ? 1 : kind === 'shields' ? route.blockers.length : Math.max(30, probe.score - probe.score % 10);
    route.total = amount;
    return { ...variant, solution, goals: [{ type: 'route', amount }] };
  }

  function harvestRoute(level, kind) {
    const baseKind = kind === 'bridge' ? 'islands' : kind === 'switchlane' ? 'lanes' : 'chutes';
    const empty = { kind, track: [], blockers: [], pods: [], gates: [[], []] };
    const boardIndex = level.number % WIDTH;
    const lane = Array.from({ length: WIDTH }, (_, col) => boardIndex * WIDTH + col);
    const inherited = ['bridge', 'sluice', 'switchlane'].includes(kind) ? featureRoute(level, baseKind) : level;
    const route = { ...inherited.route, ...empty };
    const variant = { ...inherited, route, goals: [] };
    let opening = inherited.solution[0];
    if (kind === 'bridge' || kind === 'switchlane') {
      const sample = createState({ ...inherited, goals: [] });
      const wave = play(sample, ...opening, true).frames.find(frame => frame.removed.length);
      route.trigger = wave.removed[level.number % wave.removed.length];
    }
    if (kind === 'switchlane') route.switchCell = route.trigger;
    if (kind === 'dispenser') {
      route.trigger = lane[(boardIndex * 3) % WIDTH];
      route.cargo = level.number % level.colors;
    }
    if (kind === 'crossgate') {
      const gate = (1 + boardIndex % 6) * WIDTH + 2 + level.number % 4;
      variant.board = level.board.slice();
      // Swapping the loaded pair strikes the gate across its row and through its column.
      opening = [gate - 1, gate];
      for (const cell of opening) variant.board[cell] |= LINE;
      route.trigger = gate;
    }
    if (kind === 'lock') {
      const horizontal = level.number % 2 === 0;
      const cells = horizontal ? [24, 25, 26, 27, 28, 34] : [3, 11, 19, 27, 35, 20];
      const from = cells.pop();
      const to = cells[2];
      const recipeLength = level.number % 3 === 0 ? 5 : 4;
      const fruit = level.number % level.colors;
      const pick = random(level.refill);
      route.recipe = recipeLength === 5 ? PRISM : LINE;
      route.trigger = to;
      do {
        variant.board = freshBoard(pick, level.colors);
        for (const cell of cells.slice(0, recipeLength)) variant.board[cell] = fruit;
        variant.board[from] = fruit;
        variant.board[to] = (fruit + 1) % level.colors;
        if (recipeLength === 4 && color(variant.board[cells[4]]) === fruit) variant.board[cells[4]] = (fruit + 1) % level.colors;
        if (runs(variant.board).length) continue;
        const swapped = variant.board.slice();
        [swapped[from], swapped[to]] = [swapped[to], swapped[from]];
        const charges = newPowers(runs(swapped), [to, from], new Set());
        if (charges.get(to) === route.recipe) break;
      } while (true);
      opening = [from, to];
    }
    if (kind === 'nursery') {
      const sample = createState(variant);
      play(sample, ...opening);
      const moves = legalMoves(sample.board);
      route.followup = moves[level.number % moves.length];
      const next = play(sample, ...route.followup, true).frames.find(frame => frame.removed.length);
      route.trigger = next.removed[level.number % next.removed.length];
    }
    const proof = createState(variant);
    const solution = [opening];
    play(proof, ...opening);
    if (kind === 'nursery') solution.push(route.followup);
    if (['sluice', 'switchlane', 'dispenser'].includes(kind)) {
      for (let turn = 1; turn < 3; turn++) {
        const moves = legalMoves(proof.board);
        const move = moves[(level.number + turn * 19) % moves.length];
        play(proof, ...move);
        solution.push(move);
      }
    }
    const amount = kind === 'crossgate' ? 2 : ['sluice', 'switchlane', 'dispenser'].includes(kind) ? proof.score : 1;
    route.total = amount;
    return { ...variant, solution, goals: [{ type: 'route', amount }] };
  }

  const seedPackets = {
    draftsun: [10, 1, 2, 0, 4, 5, 6, 7, 8],
    draftcanopy: [9, 5, 2, 3, 0, 1, 6, 7, 8],
    draftrain: [9, 10, 6, 3, 4, 5, 2, 7, 8]
  };

  const lostKinds = ['flutter', 'glow', 'minerals', 'goldgate'];
  // Resolve a deterministic opening first. Only mark positions reached by that proof.
  function festivalRoute(level,kind) {
    const id=level.number, city=festival.indexOf(kind), n=id+city*73;
    const palette=Array.from({length:level.colors},(_,i)=>(n*7+i*4)%15);
    const board=level.board.map(tile=>palette[color(tile)]|power(tile));
    const anchor=(n*19)%CELLS;
    board[anchor]=color(board[anchor])|LINE;
    board[anchor^1]=color(board[anchor^1])|TALENTS[n%2];
    const route={kind,city,blockers:[],track:[],gates:[[],[]],pods:[],total:0,prize:0};
    const result={...level,board,palette,route,goals:[],solution:[]};
    const proof=createState(result), reached=new Map(),rays=new Set();
    for(let t=0;t<5+n%3;t++){
      const options=legalMoves(proof.board);
      const pair=t?options[(t*31+n)%options.length]:[anchor,anchor^1];
      result.solution.push(pair);
      for(const wave of play(proof,...pair,true).frames){
        if(!wave.hits.length)continue;
        for(const x of wave.rays)rays.add(x);
        for(const x of new Set(wave.removed.flatMap(y=>[y,...neighbors[y]])))reached.set(x,(reached.get(x)||0)+1);
      }
    }
    const order=(a,b)=>((a*47+n)%64)-((b*47+n)%64);
    if(kind==='crystal'||kind==='crown'){
      route.track=[...rays].sort(order).slice(0,3+id%4);
      route.blockers=route.track.map(x=>[x,1]);
    }
    if(kind==='blanket'||kind==='crown'){
      const cloth=[...reached.keys()].filter(x=>!route.track.includes(x)).sort(order).slice(0,4+n%3);
      for(const x of cloth)route.blockers.push([x,Math.min(reached.get(x),2)]);
      route.prize=cloth.length*2;
    }
    route.total=route.blockers.length;
    if(route.total)result.goals.push({type:'route',amount:route.total});
    if(kind==='baskets'||kind==='crown'){
      const best=palette.filter(c=>proof.counts[c]).sort((a,b)=>proof.counts[b]-proof.counts[a]);
      for(const c of best.slice(0,kind==='crown'?1:3))result.goals.push({type:'fruit',color:c,amount:Math.max(1,Math.floor(proof.counts[c]*.86))});
    }
    if(kind!=='baskets')result.goals.push({type:'score',amount:Math.max(10,Math.floor(proof.score*.82/10)*10)});
    return result;
  }

  function marketRoute(level,kind) {
    const id=level.number, city=markets.indexOf(kind);
    const take=4+(id+city)%3;
    const route={kind,track:[],pods:[],blockers:[],gates:[[],[]],guard:0,stolen:0,city};
    const palette=Array.from({length:level.colors},(_,i)=> i<4 ? 11+(i+city)%4 : (id+i-4+city)%11);
    const variant={...level,palette,board:level.board.map(tile=>palette[color(tile)]|power(tile)),goals:[],route};
    // Keep city specials on a reproducible tile, including in replays and challenge codes.
    const target=11+city, slot=variant.board.findIndex(t=>color(t)===target);
    if(slot>=0) variant.board[slot]=target|TALENTS[(id-1)%2];
    if(kind==='monkey') {
      route.track=[(id*23+18)%CELLS];
      const avocado=variant.board.findIndex(t=>color(t)===13);
      if(avocado>=0)variant.board[avocado]=13|TALENTS[id%2];
    }
    const solution=[], proof=createState(variant);
    const involved=new Set(), marks=new Set();
    for(let i=0;i<take;i++){
      const options=legalMoves(proof.board);
      const move=i===0 && slot>=0 ? options.find(pair=>pair.includes(slot)) : options[(id+37*i)%options.length];
      solution.push(move);
      move.forEach(x=>involved.add(x));
      const wave=play(proof,...move,true).frames.find(f=>f.removed.length).removed;
      if(kind==='honey'){
        const good=wave.flatMap(x=>[x,...neighbors[x]]).filter(x=>!involved.has(x)&&!marks.has(x));
        if(good.length)marks.add(good[(id+i)%good.length]);
      }
      if(kind==='roots' && !i){
        let longest=[];
        for(const cell of wave){
          const chain=[cell];
          while(chain.length<5){
            const tip=chain.at(-1);
            const next=wave.find(x=>!chain.includes(x)&&Math.abs(x%WIDTH-tip%WIDTH)<=1&&Math.abs(Math.floor(x/WIDTH)-Math.floor(tip/WIDTH))<=1);
            if(next===undefined)break;
            chain.push(next);
          }
          if(chain.length>longest.length)longest=chain;
        }
        route.track=longest;
      }
      if(kind==='roots' && i>0 && route.track.length<8){
        const tail=route.track.at(-1);
        const extra=wave.find(x=>!route.track.includes(x)&&Math.abs(x%WIDTH-tail%WIDTH)<=1&&Math.abs(Math.floor(x/WIDTH)-Math.floor(tail/WIDTH))<=1);
        if(extra!==undefined)route.track=[...route.track,extra];
      }
      if(kind==='cache' && i<3){
        const available=wave.filter(x=>!marks.has(x));
        if(available.length) marks.add(available[(id+i)%available.length]);
      }
    }
    if(kind==='cache'||kind==='honey')route.blockers=[...marks].map(cell=>[cell,1]);
    route.total=kind==='monkey'?Math.max(1,Math.floor(proof.route.opened*.8)):kind==='roots'?route.track.length:marks.size;
    // Released crate powers change future cascades, so solve from the new layout.
    if(kind==='cache'){
      const test=createState(variant);
      const guaranteed=new Set();
      for(let i=0;i<solution.length;i++){
        const options=legalMoves(test.board);
        if(!options.some(p=>p[0]===solution[i][0]&&p[1]===solution[i][1]))solution[i]=options[(i+id)%options.length];
        play(test,...solution[i]);
        for(const x of marks)if(!test.route.blockers.has(x))guaranteed.add(x);
      }
      // Only the unopened crates are removed. They have had no effect on this sequence.
      route.blockers=route.blockers.filter(([x])=>guaranteed.has(x));
      route.total=route.blockers.length;
      proof.score=test.score;
    }
    const goals=[{type:'route',amount:route.total}];
    if(kind!=='monkey')goals.push({type:'score',amount:Math.max(10,Math.floor(proof.score*.84/10)*10)});
    return {...variant,solution,goals};
  }

  function lostRoute(level, kind) {
    const id = level.number;
    const route = { kind, track: [], blockers: [], pods: [], gates: [[], []] };
    const variant = { ...level, route, goals: [] };
    const turns = kind === 'minerals' ? 4 + id % 3 : 3 + id % 2;
    const probe = createState({ ...level, goals: [] });
    const waves = [], solution = [];
    for (let t = 0; t < turns; t++) {
      const options = legalMoves(probe.board);
      const pair = options[(id + t * 23) % options.length];
      solution.push(pair);
      waves.push(play(probe, ...pair, true).frames.find(f => f.removed.length).removed);
    }
    if (kind === 'minerals') {
      route.mineral = id % 2 ? 'potassium' : 'magnesium';
      route.total = nutrition.mineralTotal(probe.counts, route.mineral);
    } else if (kind === 'goldgate') {
      route.gates = waves.slice(0, 3).map((cells, i) => [cells[(id + i) % cells.length]]);
      route.total = 3;
    } else if (kind === 'flutter') {
      // Reverse each flight to place butterflies on the initial board, one per planned turn.
      route.escaped = 0;
      const start = new Set();
      waves.forEach((cells, turn) => {
        const choices = cells.map(cell => (cell + WIDTH * turn) % CELLS).filter(cell => !start.has(cell));
        if (choices.length) start.add(choices[(id + turn) % choices.length]);
      });
      route.track = [...start];
      route.total = start.size;
    } else {
      const jars = new Map();
      for (const [turn, cells] of waves.entries()) {
        const possible = [...new Set(cells.flatMap(cell => [cell, ...neighbors[cell]]))];
        const existing = possible.find(cell => jars.has(cell));
        const cell = existing ?? possible[(id + turn) % possible.length];
        jars.set(cell, (jars.get(cell) ?? 0) + 1);
      }
      route.blockers = [...jars];
      route.total = waves.length;
    }
    return { ...variant, solution, goals: [{ type: 'route', amount: route.total }] };
  }

  // The companion is part of the run, never the generated board. Its opening powers
  // replay identically even if a new pet or a different fruit is selected later.
  function bringCompanion(state, companion) {
    if (!lostKinds.includes(state.route?.kind) || !companion) return false;
    const { animal, fruit, rank, style } = companion;
    if (!['crane', 'gecko', 'bee'].includes(animal) || !Number.isInteger(fruit) ||
        !nutrition.fruits[fruit] || ![1, 2, 3].includes(rank) || ![0, 1].includes(style)) return false;
    const available = state.board.flatMap((tile, pos) => color(tile) === fruit && !power(tile) ? [pos] : []);
    if (!available.length) return false;
    const charges = { crane: LINE, gecko: BURST, bee: PRISM };
    const towards = style === 0 ? 27 : 63;
    available.sort((a, b) => Math.abs(a - towards) - Math.abs(b - towards));
    state.board[available[0]] |= charges[animal];
    if (rank >= 2 && available.length > 1) state.board[available[1]] |= TALENTS[style];
    if (rank >= 3) state.moves += 2;
    return true;
  }

  function gardenRoute(level, kind) {
    const route = { kind, track: [], blockers: [], pods: [], gates: [[], []] };
    const variant = { ...level, route, goals: [] };
    const id = level.number;
    const index = id % WIDTH;
    const solution = [];
    const goal = amount => {
      route.total = amount;
      return { ...variant, solution, goals: [{ type: 'route', amount }] };
    };
    if (kind === 'monsoon') {
      // Keep the movable row clear of the four flood pockets, including at high tide.
      const row = 2 + id % 4;
      route.transport = Array.from({ length: WIDTH }, (_, col) => row * WIDTH + col);
      route.pockets = [index, 56 + (index + 3) % WIDTH, 8 + index, 48 + (index + 3) % WIDTH];
    }
    if (kind === 'reservoir') {
      route.targets = [2 + id % 3, 5 + id % 4];
      route.west = route.east = 0;
      route.track = [16 + id % 4, 36 + id % 4];
    }
    const probe = createState(variant);
    const opening = level.solution[0];
    const first = play(cloneState(probe), ...opening, true).frames.find(frame => frame.removed.length);
    if (kind === 'pulley') {
      route.exits = {};
      route.weights = {};
      const used = new Set(first.removed);
      for (const weight of first.removed.slice(0, 2 + id % 2)) {
        for (let offset = 1; offset < WIDTH; offset++) {
          const col = (weight + offset) % WIDTH;
          if (Object.hasOwn(route.weights, col)) continue;
          let pod = -1;
          for (let i = 0; i < 7; i++) {
            const cell = col + (1 + (i + id) % 7) * WIDTH;
            if (!used.has(cell) && !used.has(cell - WIDTH)) { pod = cell; break; }
          }
          if (pod < 0) continue;
          route.weights[col] = weight;
          route.pods.push(pod);
          route.exits[col] = pod - WIDTH;
          break;
        }
      }
      solution.push(opening);
      return goal(route.pods.length);
    }
    if (kind === 'scion' || kind === 'mulch') {
      route.blockers = first.removed.slice(0, 2 + id % 2).map(cell => [cell, 1]);
      probe.route.blockers = new Map(route.blockers);
    }
    const rounds = kind === 'monsoon' ? 5 + id % 2 : kind === 'reservoir' ?
      Math.ceil((route.targets[0] + route.targets[1]) / 2) : 3;
    for (let turn = 0; turn < rounds; turn++) {
      const choices = legalMoves(probe.board);
      const pair = turn ? choices[(id + turn * 13) % choices.length] : opening;
      solution.push(pair);
      play(probe, ...pair);
    }
    if (kind === 'monsoon') return goal(probe.score);
    if (kind === 'reservoir') {
      const mission = goal(route.targets[0] + route.targets[1]);
      mission.goals.push({ type: 'score', amount: Math.max(rounds * 30, Math.floor(probe.score * .65)) });
      return mission;
    }
    const mission = goal(route.blockers.length);
    mission.goals.push({ type: 'score', amount: probe.score });
    return mission;
  }

  function compostPower(a, b) {
    return a === b ? PRISM : nutrition.fruits[a].group === nutrition.fruits[b].group ? BURST : LINE;
  }

  // Only accept choices available on the board before the move. The saved action
  // contains the source cell so replay never depends on current menu settings.
  function choose(state, choice) {
    const r = state.route;
    if (choice == null) {
      if (r) delete r.choice;
      return true;
    }
    if (r?.kind === 'scion') {
      if (!Array.isArray(choice) || choice.length !== r.blockers.size) return false;
      const cells = [...r.blockers.keys()];
      if (!choice.every((cell, i) => Number.isInteger(cell) && neighbors[cells[i]].includes(cell))) return false;
      r.choice = Object.fromEntries(cells.map((cell, i) => [cell, color(state.board[choice[i]])]));
    } else if (r?.kind === 'reservoir' && [0, 1].includes(choice)) {
      r.choice = choice;
    } else if (r?.kind === 'teamharvest' && [0, 1].includes(choice)) {
      r.choice = choice;
    } else return false;
    return true;
  }

  function workshopRoute(level, kind) {
    const index = level.number % WIDTH;
    if (kind === 'weighted') {
      const base = valleyRoute(level, 'lift');
      const weights = {};
      for (const pod of base.route.pods) {
        const col = pod % WIDTH;
        weights[col] = Math.floor(pod / WIDTH) * WIDTH + (col + 1 + index % 2) % WIDTH;
      }
      return { ...base, route: { ...base.route, kind, weights } };
    }
    const route = { kind, track: [], blockers: [], pods: [], gates: [[], []] };
    const variant = { ...level, route, goals: [] };
    if (kind === 'shelter') {
      route.transport = Array.from({ length: WIDTH }, (_, col) => index * WIDTH + col);
      route.track = [route.transport[index], route.transport[(index + 4) % WIDTH]];
    }
    const probe = createState(variant);
    const solution = [];
    const waves = [];
    const depth = level.number % 4 === 0 ? 3 : 2;
    for (let turn = 0; turn < depth; turn++) {
      const moves = legalMoves(probe.board);
      const move = moves[(level.number + turn * 19) % moves.length];
      solution.push(move);
      const frame = play(probe, ...move, true).frames.find(item => item.removed.length);
      waves.push(frame.removed);
    }
    if (kind === 'pressure') route.gates = waves.map((cells, turn) => {
      const first = (index + turn) % cells.length;
      return [cells[first], cells[(first + 1) % cells.length]];
    });
    if (kind === 'graft' || kind === 'compost') {
      route.blockers = waves[0].slice(0, 2 + level.number % 2).map(cell => [cell, 1]);
    }
    const amount = kind === 'pressure' ? route.gates.length : kind === 'shelter' ? probe.score : route.blockers.length;
    route.total = amount;
    return { ...variant, solution, goals: [{ type: 'route', amount }] };
  }

  function prepareWorkshop(state, removed) {
    const route = state.route;
    if (!route) return [];
    if (route.kind === 'pressure') {
      for (const cell of removed) if (route.pending.delete(cell)) route.valve++;
      if (!route.pending.size && route.stage < route.gates.length) {
        route.stage++;
        route.pending = new Set(route.gates[route.stage]);
        route.valve = 0;
      }
      return [];
    }
    if (route.kind === 'shelter') {
      const ready = route.track.filter(cell => removed.includes(cell));
      route.activeShelters = [...new Set([...route.activeShelters, ...ready])];
      return [];
    }
    if (!['scion', 'mulch', 'graft', 'compost'].includes(route.kind)) return [];
    return removed.flatMap(cell => {
      if (!route.blockers.has(cell)) return [];
      route.opened++;
      if (route.kind === 'scion') return [[cell, route.choice?.[cell] ?? color(state.board[neighbors[cell][0]])]];
      if (route.kind === 'mulch') return [[cell, compostPower(color(state.board[cell]), color(state.board[cell ^ 1]))]];
      const next = neighbors[cell].find(index => !removed.includes(index) && validTile(state.board[index]));
      return [[cell, next === undefined ? color(state.board[cell]) : color(state.board[next])]];
    });
  }

  function valleyRoute(level, kind) {
    const route = { kind, track: [], blockers: [], pods: [], gates: [[], []] };
    const variant = { ...level, route, goals: [] };
    const packet = seedPackets[kind];
    if (packet) {
      variant.palette = packet.slice(0, level.colors);
      variant.board = level.board.map(tile => variant.palette[color(tile)] | power(tile));
    }
    if (kind === 'teamharvest') {
      route.players = [];
      route.targets = [1, 1];
    }
    if (kind === 'ripe') {
      const col = level.number % WIDTH;
      route.pockets = [16 + col, 24 + (col + 2) % WIDTH, 40 + (col + 4) % WIDTH, 48 + col];
    }
    const proof = createState(variant);
    const solution = [];
    if (kind === 'lift') {
      const move = level.solution[0];
      const hit = play(proof, ...move, true).frames.find(frame => frame.removed.length).removed;
      route.exits = {};
      for (const cell of [...new Set(hit)].sort((a, b) => a - b)) {
        if (cell >= CELLS - WIDTH || Object.hasOwn(route.exits, cell % WIDTH)) continue;
        route.exits[cell % WIDTH] = cell;
        route.pods.push(cell + WIDTH);
        if (route.pods.length === 2) break;
      }
      if (!route.pods.length) {
        const future = legalMoves(proof.board).find(pair => {
          const copy = cloneState(proof);
          return play(copy, ...pair, true).frames.some(frame => frame.removed.some(cell => cell < CELLS - WIDTH));
        });
        if (future) {
          const frame = play(proof, ...future, true).frames.find(item => item.removed.some(cell => cell < CELLS - WIDTH));
          const cell = frame.removed.find(index => index < CELLS - WIDTH);
          route.exits[cell % WIDTH] = cell;
          route.pods.push(cell + WIDTH);
          solution.push(future);
        } else {
          const pick = random(level.refill + 43);
          let board;
          let opening;
          do {
            board = freshBoard(pick, level.colors);
            opening = legalMoves(board).find(pair => pair.every(cell => cell < WIDTH - 1));
          } while (!opening);
          return valleyRoute({ ...level, board, solution: [opening] }, kind);
        }
      }
      solution.unshift(move);
      route.total = route.pods.length;
      return { ...variant, solution, goals: [{ type: 'route', amount: route.total }] };
    }
    for (let step = 0; step < (kind === 'ripe' ? 5 : 3); step++) {
      const moves = legalMoves(proof.board);
      const move = moves[(level.number + step * 17) % moves.length];
      if (kind === 'teamharvest' && step < 2) {
        const frame = play(cloneState(proof), ...move, true).frames.find(item => item.removed.length);
        const target = frame.removed[0];
        route.players.push(color(frame.board[target]));
      }
      play(proof, ...move);
      solution.push(move);
    }
    const amount = kind === 'teamharvest' ? 2 : proof.score;
    route.total = amount;
    return { ...variant, solution, goals: [{ type: 'route', amount }] };
  }

  function replantedBoard(state) {
    const board = freshBoard(state.pick, state.colors, state.route?.holes);
    return state.palette ? board.map(tile => validTile(tile) ? state.palette[tile] : tile) : board;
  }

  function journeyRoute(level, kind) {
    const index = level.number % WIDTH;
    const route = { kind, track: [], blockers: [], pods: [], gates: [[], []], steps: [] };
    const variant = { ...level, route, goals: [] };
    const solution = [];
    if (kind === 'carry' || kind === 'trek') {
      const boards = [level, generate((level.number + 241) % TOTAL + 1), generate((level.number + 997) % TOTAL + 1)];
      for (const [stage, board] of boards.entries()) {
        const opening = board.solution[0];
        const sample = createState({ ...board, goals: [] });
        const wave = play(sample, ...opening, true).frames.find(frame => frame.removed.length);
        const first = (index + stage) % wave.removed.length;
        const alternative = legalMoves(board.board).slice(0, 8).flatMap(pair => {
          const probe = createState({ ...board, goals: [] });
          const other = play(probe, ...pair, true).frames.find(frame => frame.removed.length);
          return other.removed.filter(cell => !wave.removed.includes(cell));
        })[0] ?? wave.removed[(first + 1) % wave.removed.length];
        route.steps.push({ cell: wave.removed[first], alternative });
        solution.push(opening);
      }
      if (kind === 'trek') variant.moves = 14 + level.number % 4;
      route.boards = boards.slice(1).map(({ board, colors, refill }) => ({ board, colors, refill }));
      route.total = 3;
      return { ...variant, solution, goals: [{ type: 'route', amount: 3 }] };
    }
    if (kind === 'relay') route.players = [index % level.colors, (index + 1) % level.colors];
    if (kind === 'storm') route.transport = Array.from({ length: WIDTH }, (_, col) => index * WIDTH + col);
    if (kind === 'tide') route.pockets = [index, 56 + (index + 3) % WIDTH, 8 + index, 48 + (index + 3) % WIDTH];
    const probe = createState(variant);
    const rounds = kind === 'tide' ? 5 : kind === 'storm' ? 4 : 3;
    for (let turn = 0; turn < rounds; turn++) {
      const choices = legalMoves(probe.board);
      const move = choices[(level.number + turn * 13) % choices.length];
      const wave = play(probe, ...move, true).frames.find(frame => frame.removed.length);
      const cell = wave.removed[(index + turn) % wave.removed.length];
      const fruit = color(wave.board[cell]);
      if (kind === 'pollinate') route.steps.push({ cell, fruit });
      if (kind === 'valves') route.steps.push({ cell, valveCell: wave.removed.find(other => other !== cell), direction: (turn + 1) % 2 });
      if (kind === 'packing') route.steps.push({ fruit, quantity: Math.min(3, wave.removed.filter(other => color(wave.board[other]) === fruit).length) });
      if (kind === 'lantern') route.steps.push({ cell: neighbors[cell][(turn + index) % neighbors[cell].length] });
      solution.push(move);
    }
    const amount = route.steps.length || probe.score;
    route.total = amount;
    return { ...variant, solution, goals: [{ type: 'route', amount }] };
  }

  function journeyHits(state, removed) {
    const route = state.route;
    if (!route) return 0;
    if (route.kind === 'ripe' && route.turns >= 2) {
      return 45 * removed.filter(cell => route.pockets.includes(cell)).length;
    }
    if (route.kind === 'teamharvest') {
      const index = route.turns % 2;
      route.partnerCounts[index] += removed.filter(cell => color(state.board[cell]) === route.players[index]).length;
      return 0;
    }
    if (route.kind === 'relay') {
      const fruit = route.players[route.turns % 2];
      return 15 * removed.filter(cell => color(state.board[cell]) === fruit).length;
    }
    const step = route.steps?.[route.stage];
    if (!step || route.lastRouteTurn === route.turns) return 0;
    const count = removed.filter(cell => color(state.board[cell]) === step.fruit).length;
    const hit = removed.includes(step.cell);
    let done = false;
    if (route.kind === 'pollinate') done = hit && color(state.board[step.cell]) === step.fruit;
    if (route.kind === 'valves') {
      if (removed.includes(step.valveCell) && route.lastValveTurn !== route.turns) {
        route.lastValveTurn = route.turns;
        route.valve ^= 1;
      }
      done = hit && route.valve === step.direction;
    }
    if (route.kind === 'packing') {
      route.produced += count;
      done = route.produced >= step.quantity;
      if (done) route.produced = 0;
    }
    if (route.kind === 'lantern') done = hit || neighbors[step.cell].some(cell => removed.includes(cell));
    if (route.kind === 'carry' || route.kind === 'trek') {
      done = hit || removed.includes(step.alternative);
      if (done) {
        const crossbeam = removed.includes(step.alternative);
        route.carry = route.kind === 'trek' ? null : crossbeam ? 'Crossbeam' : 'Extra move';
      }
    }
    if (done) { route.stage++; route.lastRouteTurn = route.turns; }
    return 0;
  }

  function carryBoard(state, route) {
    const next = route.boards[route.stage - 1];
    if (!next) return;
    state.board.splice(0, CELLS, ...next.board);
    state.colors = next.colors;
    while (state.counts.length < state.colors) state.counts.push(0);
    state.pick = random(next.refill);
    state.crates.clear();
    state.nectar.clear();
    state.frost.clear();
    if (route.carry === 'Crossbeam') {
      const cell = state.board.findIndex((_, cell) => cell < WIDTH);
      state.board[cell] |= LINE;
    } else if (route.kind !== 'trek') {
      state.moves++;
    }
  }

  function harvestHits(state, removed, charged, fired) {
    const route = state.route;
    if (!route) return;
    const hit = removed.includes(route.trigger);
    if (route.kind === 'bridge' && hit && !route.opened) {
      for (const cell of route.holes) state.board[cell] = EMPTY;
      route.holes = [];
      route.opened = 1;
    }
    if (route.kind === 'switchlane' && hit) route.direction *= -1;
    if (route.kind === 'nursery' && hit && route.produced && !route.delivered) route.delivered = 1;
    if (route.kind === 'lock' && [...charged.values()].includes(route.recipe)) route.opened = 1;
    if (route.kind === 'crossgate') {
      for (const cell of fired) {
        if (power(state.board[cell]) !== LINE) continue;
        if (Math.floor(cell / WIDTH) === Math.floor(route.trigger / WIDTH) && cell !== route.trigger) route.axes |= 1;
        if (cell % WIDTH === route.trigger % WIDTH) route.axes |= 2;
      }
    }
  }

  function blockedRay(route, from, to) {
    if (route?.kind !== 'shields' || from === to) return false;
    const sameRow = Math.floor(from / WIDTH) === Math.floor(to / WIDTH);
    const sameColumn = from % WIDTH === to % WIDTH;
    if (!sameRow && !sameColumn) return false;
    const step = Math.sign(to - from) * (sameRow ? 1 : WIDTH);
    for (let cell = from + step; cell !== to; cell += step) if (route.blockers.has(cell)) return true;
    return false;
  }

  function stormDirection(route) {
    return route.transport[0] % 16 ? -1 : 1;
  }

  function shiftTerrain(state) {
    const route = state.route;
    if (!route) return false;
    route.turns++;
    if(route.kind==='prismfall'){
      for(const c of route.track){
        const p=state.palette;
        state.board[c]=p[(p.indexOf(color(state.board[c]))+1)%p.length]|power(state.board[c]);
      }
      return true;
    }
    if(route.kind==='monkey'){
      if(route.guard>0)route.guard--;
      else { const steal=Math.min(2,route.opened);route.stolen+=steal;route.opened-=steal; }
      route.track=[(route.track[0]+(route.turns%2?9:15))%CELLS];
      return true;
    }
    if (route.kind === 'flutter') {
      route.track = route.track.map(cell => {
        if (cell < WIDTH) route.escaped++;
        return (cell + CELLS - WIDTH) % CELLS;
      });
      return true;
    }
    if (route.kind === 'weeds' && route.turns % route.growth === 0 && route.blockers.size && route.blockers.size < 12) {
      const choices = [...route.blockers.keys()].flatMap(cell => neighbors[cell]).filter(cell => !route.blockers.has(cell));
      if (choices.length) route.blockers.set(choices[(route.turns + route.blockers.size) % choices.length], 1);
    }
    if (route.kind === 'nursery' && !route.produced) { route.produced = 1; return true; }
    if (route.kind === 'dispenser' && route.turns % 2 === 0) {
      route.produced++;
      state.board[route.trigger] = route.cargo | (route.produced % 3 === 0 ? LINE : 0);
      return true;
    }
    if (route.kind === 'medley' && !route.finaleShown) return false;
    if (route.kind === 'reservoir') {
      let planted = false;
      const beds = ['west', 'east'];
      for (let drop = 0; drop < 2; drop++) {
        let bed = route.choice ?? (route.west < route.east ? 0 : 1);
        if (route[beds[bed]] >= route.targets[bed]) bed = 1 - bed;
        if (route[beds[bed]] >= route.targets[bed]) break;
        if (++route[beds[bed]] === route.targets[bed]) {
          const cell = route.track[bed];
          state.board[cell] = color(state.board[cell]) | (bed ? BURST : LINE);
          planted = true;
        }
      }
      return planted;
    }
    if ((route.kind === 'monsoon' || route.kind === 'tide') && route.turns % 2 === 0) {
      route.wet = !route.wet;
      route.holes = route.wet ? route.pockets : [];
      for (const cell of route.pockets) state.board[cell] = route.wet ? VOID : state.pick(state.colors);
      if (route.kind === 'tide') return true;
    }
    if (route.kind === 'monsoon' || route.kind === 'storm' || route.kind === 'shelter') route.direction = (Math.floor(route.turns / 2) % 2 ? -1 : 1) * stormDirection(route);
    const activeCover = route.kind === 'shelter' ? new Set(route.activeShelters.flatMap(cell => [cell, ...neighbors[cell]])) : null;
    const lane = activeCover ? route.transport.filter(cell => !activeCover.has(cell)) : route.transport;
    if (!lane?.length) return false;
    const tiles = lane.map(cell => state.board[cell]);
    if (route.kind === 'sluice') {
      state.board[lane[1]] = tiles[0];
      state.board[lane[0]] = state.pick(state.colors);
    } else {
      lane.forEach((cell, index) => { state.board[cell] = tiles[(index + tiles.length - route.direction) % tiles.length]; });
    }
    return true;
  }

  function settleColumn(state, board, column, moved, animate) {
    for (let end = (WIDTH - 1) * WIDTH + column; end >= 0;) {
      if (board[end] === VOID) { end -= WIDTH; continue; }
      let top = end;
      while (top >= WIDTH && board[top - WIDTH] !== VOID) top -= WIDTH;
      let dest = end;
      for (let src = end; src >= top; src -= WIDTH) {
        if (board[src] === EMPTY) continue;
        board[dest] = board[src];
        if (animate && src !== dest) moved.push([dest, (dest - src) / WIDTH]);
        dest -= WIDTH;
      }
      const newRows = (dest - top) / WIDTH + 1;
      for (; dest >= top; dest -= WIDTH) {
        const seed = state.pick(state.colors);
        board[dest] = state.palette?.[seed] ?? seed;
        if (animate) moved.push([dest, newRows]);
      }
      end = top - WIDTH;
    }
  }

  function resolve(state, activated, animate, preferred = [], targets = new Map(), fusion = null, turn = false) {
    const board = state.board;
    let matched = runs(board);
    const frames = [];
    function frame(hits = [], moved = [], blasts = [], removed = []) {
      if (animate) frames.push({
        board: state.board.slice(), crates: [...state.crates], frost: [...state.frost],
        nectar: [...state.nectar], hits, moved, blasts, removed, score: state.score,
        goals: state.goals.map(goal => goalValue(state, goal)), route: routeView(state.route)
      });
    }
    frame();
    let combo = 0;
    while (matched.length || (combo === 0 && activated.length) || turn) {
      if (!matched.length && (combo || !activated.length)) {
        if (!turn) break;
        turn = false;
        if (!complete(state) && shiftTerrain(state)) {
          frame();
          matched = runs(board);
        }
        if (!matched.length) break;
      }
      const hits = new Set(matched.flat());
      if (combo === 0) {
        activated.forEach(index => hits.add(index));
        addFusionHits(hits, fusion, board, activated, targets);
        for (const cell of hits) if (!validTile(board[cell])) hits.delete(cell);
      }
      const team = state.route;
      if (combo === 0 && team?.kind === 'teamharvest' && team.choice != null) {
        const target = team.players[team.turns % 2];
        const origin = [...hits].find(cell => color(board[cell]) === target);
        if (origin !== undefined) {
          for (const cell of talentCells(board, origin, target, team.choice)) hits.add(cell);
          team.output = nutrition.talents[target].modes[team.choice].name;
        } else team.output = '';
      }
      const blasts = [...hits].filter(index => power(board[index]));
      const fired = new Set();
      const rays=state.route&&festival.includes(state.route.kind)?new Set():null;
      for (const index of blasts) {
        if (fired.has(index)) continue;
        fired.add(index);
        for (const cell of blastCells(board, index, combo === 0 ? targets : new Map())) {
          if (!validTile(board[cell]) || blockedRay(state.route, index, cell)) continue;
          rays?.add(cell);
          if (!hits.has(cell) && power(board[cell])) blasts.push(cell);
          hits.add(cell);
        }
      }

      const charged = newPowers(matched, combo === 0 ? preferred : [], fired);
      combo++;
      const removed = [...hits].filter(cell => !charged.has(cell));
      frame([...hits], [], [...fired], removed);
      if(rays&&animate)frames.at(-1).rays=[...rays];
      const previousStage = state.route?.stage;
      const routeBonus = journeyHits(state, removed);
      const conversions = prepareWorkshop(state, removed);
      summitHits(state,removed,combo,fired);
      harvestHits(state, removed, charged, fired);
      const guarded=state.route?.kind==='monkey'&&[...fired].some(index=>color(board[index])===13 && TALENTS.includes(power(board[index])));
      for (const index of hits) {
        const tileColor = color(board[index]);
        if (charged.has(index)) {
          board[index] = tileColor | charged.get(index);
          continue;
        }
        state.counts[tileColor]++;
        if (state.nectar.size) {
          if (state.nectar.delete(index)) state.collected++;
          for (const neighbor of neighbors[index]) {
            if (state.nectar.delete(neighbor)) state.collected++;
          }
        }
        if (state.crates.delete(index)) state.broken++;
        const frost = state.frost.get(index);
        if (frost === 1) {
          state.frost.delete(index);
          state.thawed++;
        } else if (frost === 2) {
          state.frost.set(index, 1);
        }
        board[index] = EMPTY;
      }
      if(guarded)state.route.guard=2;
      advanceRoute(state.route, removed, rays);
      state.score += hits.size * 10 * combo + routeBonus;
      const moved = [];
      for (let column = 0; column < WIDTH; column++) settleColumn(state, board, column, moved, animate);
      for (const [cell, graft] of conversions) {
        if (['graft', 'scion'].includes(state.route.kind)) board[cell] = graft | power(board[cell]);
        else if (state.route.kind === 'mulch') {
          board[cell] = color(board[cell]) | graft;
          state.route.output = graft === PRISM ? 'Prism' : graft === BURST ? 'Sunburst' : 'Crossbeam';
        }
        else board[cell] |= LINE;
      }
      if(state.route?.gifts?.length){
        for(const cell of state.route.gifts){
          const type=(state.route.city+cell+state.route.turns+state.route.opened)%3;
          board[cell]=color(board[cell])|[LINE,BURST,PRISM][type];
          state.route.output=['Crossbeam','Sunburst','Prism'][type];
        }
        state.route.gifts=[];
      }
      frame([], moved);
      const route = state.route;
      if (['carry', 'trek'].includes(route?.kind) && route.stage !== previousStage && route.stage < route.total) {
        carryBoard(state, route);
        route.turns++;
        frame();
        break;
      }
      if (route?.finale && route.stage === 1 && !route.finaleShown) {
        route.finaleShown = true;
        state.board.splice(0, CELLS, ...route.finale.board);
        state.colors = route.finale.colors;
        while (state.counts.length < state.colors) state.counts.push(0);
        state.pick = random(route.finale.refill);
        state.crates.clear();
        state.nectar.clear();
        state.frost.clear();
        frame();
        break;
      }
      matched = runs(board);
    }
    const shuffled = legalMoves(board).length === 0 && state.moves > 0 && !complete(state);
    if (shuffled) {
      state.board = replantedBoard(state);
      frame();
    }
    if(state.route?.kind==='honey' && !legalMoves(state.board).some(pair=>pair.every(cell=>!state.route.blockers.has(cell)))){
      const pair=legalMoves(state.board)[0]??[];
      for(const cell of pair) if(state.route.blockers.delete(cell)) state.route.opened++;
      frame();
    }
    if (state.route?.kind === 'scion') delete state.route.choice;
    return { frames, combo, shuffled, fusion };
  }

  // Version the longer campaign separately so old runs, seeded league
  // challenges and practice drills can still be replayed byte-for-byte.
  function campaign(levelNumber){
    const l=generate(levelNumber);
    const floor=10+(levelNumber-1)%5;
    const target=Math.max(floor,l.solution.length);
    const base={...l,moves:20+(levelNumber*7+2)%9,
      goals:[...l.goals,{type:'turns',amount:floor}],solution:l.solution.slice(),full:true};
    const s=createState(base);
    for(const m of base.solution)play(s,...m);
    while(base.solution.length<target){
      const list=legalMoves(s.board),pair=list[(base.solution.length*23+levelNumber)%list.length];
      if(!pair||!play(s,...pair))throw new Error('Unplayable harvest '+levelNumber);
      base.solution.push(pair);
    }
    return base;
  }
  function generate(levelNumber) {
    return buildLevel(levelNumber);
  }

  function generateDaily(day) {
    if (!Number.isSafeInteger(day) || day < 0) throw new RangeError('Choose a valid daily puzzle date.');
    return buildLevel(401 + day % 9600, day);
  }

  function buildLevel(levelNumber, day) {
    if (!Number.isInteger(levelNumber) || levelNumber < 1 || levelNumber > TOTAL) {
      throw new RangeError('Choose a level from 1 to 10,000.');
    }
    const orchard = Math.floor((levelNumber - 1) / 100) + 1;
    const rank = Math.min(4, Math.floor((orchard - 1) / 20));
    const daily = day !== undefined;
    const rare = daily ? [] : featuredFruits(levelNumber);
    const featured = rare.at(-1);
    const mystery = !daily && isMystery(levelNumber);
    const colors = featured === undefined ? (levelNumber <= 12 ? 5 : MELON) : featured + 1;
    const kind = levelNumber <= 3 ? levelNumber - 1 : (levelNumber - 1) % (levelNumber < 7 ? 4 : 6);
    const seed = daily ? Math.imul(day, 0x27d4eb2d) ^ 0x85ebca6b : Math.imul(levelNumber, 0x9e3779b1);
    const pick = random(seed);
    const board = freshBoard(pick, colors);
    const crates = new Set();
    const crateLevel = levelNumber >= 3 && [2, 3, 5].includes(kind);
    if (crateLevel) {
      while (crates.size < 7 + rank * 2) crates.add(pick(CELLS));
    }

    const frost = new Map();
    if (levelNumber >= 7 && (levelNumber === 7 || kind >= 4)) {
      while (frost.size < 8 + rank * 2) {
        const cell = pick(CELLS);
        if (!crates.has(cell)) frost.set(cell, orchard > 4 && pick(3) === 0 ? 2 : 1);
      }
    }

    const nectar = new Set();
    if (daily || mystery || (levelNumber >= 14 && levelNumber % 7 === 0)) {
      while (nectar.size < 7 + rank) {
        const cell = pick(CELLS);
        if (!crates.has(cell) && !frost.has(cell)) nectar.add(cell);
      }
    }

    const steps = 7 + rank + pick(3);
    const challenge = levelNumber % 10 === 0;
    const spareMoves = levelNumber <= 12 ? 10 : 8 - rank;
    const level = {
      number: levelNumber, orchard, mystery, board, crates: [...crates], frost: [...frost], nectar: [...nectar], colors, goals: [],
      moves: steps + spareMoves - (daily || challenge ? 2 : 0), refill: pick(4294967296)
    };
    // Derive objectives from one reproducible winning route through the actual engine.
    const trial = createState(level);
    const solution = [];
    for (let turn = 0; turn < steps; turn++) {
      const moves = legalMoves(trial.board);
      if (!moves.length) break;
      const move = moves[pick(moves.length)];
      if(!play(trial, ...move))continue;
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
    const frostGoal = trial.thawed > 0
      ? { type: 'frost', amount: Math.max(1, Math.ceil(trial.thawed * ratio)) }
      : scoreGoal;
    level.goals = levelNumber === 7 ? [frostGoal] : [
      [scoreGoal], trial.counts[second] ? [fruitGoal(first), fruitGoal(second)] : [fruitGoal(first)],
      [crateGoal, fruitGoal(first)], trial.counts[second] ? [crateGoal, fruitGoal(second)] : [crateGoal],
      [frostGoal, fruitGoal(first)], [crateGoal, frostGoal].filter((goal, i, goals) => goals.indexOf(goal) === i)
    ][kind];
    if (trial.collected > 0) {
      const factor = daily ? Math.max(.75, ratio) : ratio;
      const nectarGoal = { type: 'nectar', amount: Math.max(1, Math.ceil(trial.collected * factor)) };
      level.goals = [nectarGoal, daily ? scoreGoal : level.goals[0]];
    }
    if (trial.counts[featured]) {
      if (levelNumber === GRAPE_LEVEL || levelNumber === MELON_LEVEL || levelNumber === PINEAPPLE_LEVEL) {
        const goal = fruitGoal(featured);
        goal.amount = Math.min(trial.counts[featured], Math.max(3, goal.amount));
        level.goals = [goal];
      } else if (!level.goals.some(goal => goal.type === 'fruit' && goal.color === featured)) {
        level.goals = [level.goals[0], fruitGoal(featured)];
      }
    }
    if (!daily && levelNumber >= 24 && levelNumber % 6 === 0) {
      const nutritionGroups = Object.keys(nutrition.groups);
      const preferredGroup = nutritionGroups[(levelNumber / 6 - 4) % nutritionGroups.length];
      const group = [preferredGroup, ...nutritionGroups].find(id => nutrition.points(trial.counts, id) > 0);
      const points = nutrition.points(trial.counts, group);
      const goal = { type: 'nutrition', group, amount: Math.max(1, Math.floor(points * ratio)) };
      level.goals = levelNumber <= 36 ? [goal] : [goal, level.goals[0]];
    }
    if (mystery && trial.collected > 0 && !level.goals.some(goal => goal.type === 'nectar')) {
      level.goals = [level.goals[0], { type: 'nectar', amount: Math.max(1, Math.floor(trial.collected * ratio)) }];
    }
    if (levelNumber === 1) level.goals[0].amount = Math.min(level.goals[0].amount, 230);
    if (!daily) level.field = buildField(level, solution, pick);
    level.solution = solution;
    return level;
  }

  function buildField(level, solution, pick) {
    const clear = createState(level);
    for (const move of solution) {
      play(clear, ...move);
      if (complete(clear)) break;
    }
    const fruits = clear.counts.flatMap((count, index) => count >= 3 ? [index] : []);
    const fruit = fruits[pick(fruits.length)];
    const trials = [
      { type: 'score', target: Math.max(10, Math.floor(clear.score * .9 / 10) * 10) },
      { type: 'moves', target: Math.max(1, clear.moves - 1) },
      ...(fruit === undefined ? [] : [{ type: 'fruit', fruit, target: Math.max(3, Math.floor(clear.counts[fruit] * .9)) }])
    ];
    const terrain = [...level.crates, ...level.frost.map(([index]) => index), ...level.nectar];
    const trial = trials[pick(trials.length)];
    const advantage = terrain.length ? { type: 'crossbeam', cell: terrain[pick(terrain.length)] } : { type: 'moves' };
    const alternatives = trials.filter(item => item.type !== trial.type);
    const mastery = { ...alternatives[pick(alternatives.length)] };
    mastery.target = trialValue(clear, mastery);
    const anchor = advantage.cell ?? terrain[0] ?? level.board.findIndex(tile => color(tile) === fruit);
    const alternate = advantage.type === 'moves'
      ? { type: 'crossbeam', cell: anchor < 0 ? 27 : anchor } : { type: 'moves' };
    return { trial, mastery, advantage, alternate };
  }

  function trialValue(state, trial) {
    if (trial.type === 'moves') return state.moves;
    if (trial.type === 'fruit') return state.counts[trial.fruit];
    return state.score;
  }

  function applyAdvantage(state, advantage) {
    if (advantage.type === 'moves') state.moves++;
    else state.board[advantage.cell] = color(state.board[advantage.cell]) | LINE;
  }

  return { WIDTH, CELLS, TOTAL, campaign, guardianBattle, markets, heights, festival, lostKinds, bringCompanion, choose, compostPower, seedPackets, VOID, LINE, BURST, PRISM, GIANT, TALENTS, MELON, MELON_LEVEL, GRAPE, GRAPE_LEVEL, PINEAPPLE, PINEAPPLE_LEVEL, isMystery, power, color, adjacent, runs, legalMoves, createState, generate, generateDaily, play, tap, replant, extend, cloneState, findHint, seedCrossbeam, seedGiant, giantChoices, fruitChoices, talentCells, talentPreview, trialValue, applyAdvantage, goalTargets, routeModes, routeLevel, routeBoard, routeModifiers, boardFingerprint, routeView, levelFruitTypes, lessons, createLesson, complete, goalValue };
})();

if (typeof module !== 'undefined') module.exports = FruitEngine;
