'use strict';

const OrchardForge = (() => {
  const engine = typeof module === 'undefined' ? FruitEngine : require('./engine.js');
  const fruitCount = (typeof module === 'undefined' ? FruitGuide : require('./fruit-guide.js')).fruits.length;
  const recipes = {
    crossbeam: { title: 'Crossbeam · four in a line', power: engine.LINE, to: 26, from: 34, marks: [24, 25, 27] },
    sunburst: { title: 'Sunburst · intersecting lines', power: engine.BURST, to: 27, from: 35, marks: [26, 28, 19, 11] },
    prism: { title: 'Prism · five in a line', power: engine.PRISM, to: 26, from: 34, marks: [24, 25, 27, 28] }
  };

  function recipeBoard(fruit, kind, variation = 0) {
    const recipe = recipes[kind];
    if (!recipe || !Number.isInteger(fruit) || fruit < 0 || fruit >= fruitCount) return null;
    for (let seed = 0; seed < 120; seed++) {
      const level = engine.generate(22 + 20 * ((seed + variation) % 400));
      const demo = { ...level, colors: Math.max(level.colors, fruit + 1), board: level.board.slice(), goals: [], crates: [], nectar: [], frost: [] };
      const { from, to, marks, power } = recipe;
      for (const index of [from, ...marks]) demo.board[index] = fruit;
      demo.board[to] = (fruit + 1 + seed % 8) % 9;
      if (engine.runs(demo.board).length) continue;
      const test = engine.createState(demo);
      if (engine.play(test, from, to) && test.board.some(tile => engine.power(tile) === power)) return demo;
    }
    return null;
  }

  function outcome(state, a, b) {
    const copy = engine.cloneState(state);
    const move = engine.play(copy, a, b);
    if (!move) return null;
    return {
      score: copy.score - state.score, cascade: move.combo, moves: copy.moves, won: engine.complete(copy),
      goals: state.goals.map(goal => Math.max(0, goal.amount - engine.goalValue(copy, goal)))
    };
  }

  function reviewStrategies(level) {
    const verdict = [];
    for (const bias of ['first', 'wide', 'goal']) {
      let state = engine.createState(level);
      while (state.moves && !engine.complete(state)) {
        const options = engine.legalMoves(state.board);
        if (!options.length) break;
        if (bias === 'first') { engine.play(state, ...options[0]); continue; }
        let best;
        for (let i = 0; i < options.length; i += Math.max(1, Math.ceil(options.length / 4))) {
          const probe = engine.cloneState(state);
          engine.play(probe, ...options[i]);
          const gains = state.goals.reduce((total, goal) => total +
            Math.min(goal.amount, engine.goalValue(probe, goal)) / goal.amount, 0);
          const rank = bias === 'goal' ? gains * 100000 + probe.score : probe.score + gains * 10;
          if (!best || rank > best.rank) best = { state: probe, rank };
        }
        state = best.state;
      }
      verdict.push({ bias, won: engine.complete(state), remaining: state.moves,
        unmet: state.goals.filter(goal => engine.goalValue(state, goal) < goal.amount).map(goal => goal.type) });
    }
    return verdict;
  }

  function multiply(left, right) {
    let a = left, b = right, result = 0;
    while (b) {
      if (b & 1) result ^= a;
      a <<= 1;
      if (a & 256) a ^= 285;
      b >>>= 1;
    }
    return result;
  }

  // Version 2-L fits the game's ASCII challenge codes. The mask is fixed for repeatable cards.
  function qr(value) {
    if (!/^[\x20-\x7e]{1,32}$/.test(value)) return null;
    const size = 25;
    const matrix = Array.from({ length: size }, () => Array(size).fill(null));
    const set = (x, y, value) => { if (x >= 0 && x < size && y >= 0 && y < size) matrix[y][x] = Number(value); };
    for (const [cx, cy] of [[3, 3], [21, 3], [3, 21]]) {
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
        const d = Math.max(Math.abs(x), Math.abs(y));
        set(cx + x, cy + y, d !== 2 && d !== 4);
      }
    }
    for (let i = 8; i < 17; i++) {
      set(i, 6, i % 2 === 0);
      set(6, i, i % 2 === 0);
    }
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
      set(18 + x, 18 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
    }
    const format = 0x77c4;
    for (let i = 0; i < 15; i++) {
      const bit = (format >>> i) & 1;
      if (i < 6) set(8, i, bit);
      else if (i < 8) set(8, i + 1, bit);
      else if (i === 8) set(7, 8, bit);
      else set(14 - i, 8, bit);
      if (i < 8) set(24 - i, 8, bit);
      else set(8, 10 + i, bit);
    }
    set(8, 17, 1);

    const bits = [];
    function push(n, count) {
      for (let k = count - 1; k >= 0; k--) bits.push((n >>> k) & 1);
    }
    push(4, 4);
    push(value.length, 8);
    for (const char of value) push(char.charCodeAt(0), 8);
    push(0, Math.min(4, 272 - bits.length));
    while (bits.length % 8) bits.push(0);
    for (let p = 0; bits.length < 272; p++) push(p % 2 ? 17 : 236, 8);
    const words = [];
    for (let i = 0; i < bits.length; i += 8) words.push(bits.slice(i, i + 8).reduce((a, b) => a * 2 + b, 0));
    let generator = [1];
    let root = 1;
    for (let i = 0; i < 10; i++) {
      const next = Array(generator.length + 1).fill(0);
      generator.forEach((word, j) => { next[j] ^= word; next[j + 1] ^= multiply(word, root); });
      generator = next;
      root = multiply(root, 2);
    }
    const remainder = words.concat(Array(10).fill(0));
    for (let i = 0; i < words.length; i++) {
      const coefficient = remainder[i];
      generator.forEach((word, j) => { remainder[i + j] ^= multiply(coefficient, word); });
    }
    for (const byte of remainder.slice(-10)) push(byte, 8);
    let cursor = 0;
    for (let right = 24; right > 0; right -= 2) {
      if (right === 6) right--;
      const up = ((right + 1) & 2) === 0;
      for (let offset = 0; offset < size; offset++) {
        const y = up ? 24 - offset : offset;
        for (let side = 0; side < 2; side++) {
          const x = right - side;
          if (matrix[y][x] === null) set(x, y, (bits[cursor++] || 0) ^ Number((x + y) % 2 === 0));
        }
      }
    }
    return matrix;
  }

  function gif(frames, width, height, palette, delay = 22) {
    const output = [];
    const byte = (...values) => { output.push(...values); };
    const word = value => byte(value & 255, value >>> 8);
    const phrase = value => byte(...Array.from(value, char => char.charCodeAt(0)));
    phrase('GIF89a');
    word(width); word(height);
    byte(0xf3, 0, 0);
    for (let i = 0; i < 16; i++) byte(...(palette[i] ?? [0, 0, 0]));
    byte(0x21, 0xff, 11); phrase('NETSCAPE2.0'); byte(3, 1, 0, 0, 0);
    for (const indexed of frames) {
      byte(0x21, 0xf9, 4, 4); word(delay); byte(0, 0);
      byte(0x2c); word(0); word(0); word(width); word(height); byte(0, 4);
      const compressed = [];
      let buffer = 0, pending = 0;
      const code = value => {
        buffer |= value << pending;
        pending += 5;
        if (pending >= 8) {
          compressed.push(buffer & 255);
          buffer >>= 8;
          pending -= 8;
        }
      };
      for (let i = 0; i < indexed.length; i++) {
        if (i % 12 === 0) code(16);
        code(indexed[i] & 15);
      }
      code(17);
      if (pending) compressed.push(buffer);
      for (let i = 0; i < compressed.length; i += 255) {
        const block = compressed.slice(i, i + 255);
        byte(block.length, ...block);
      }
      byte(0);
    }
    byte(0x3b);
    return Uint8Array.from(output);
  }

  return { recipes, recipeBoard, outcome, reviewStrategies, qr, gif };
})();

if (typeof module !== 'undefined') module.exports = OrchardForge;
