'use strict';

const FruitGuide = (() => {
  const groups = {
    vitamin: { name: 'Vitamin C', unit: 'mg', icon: '✦', A: 30, B: 10, benefit: 'Vitamin C helps the body make collagen.' },
    fiber: { name: 'Fiber', unit: 'g', icon: '❋', A: 4, B: 2, benefit: 'Dietary fiber helps support regular digestion.' },
    water: { name: 'Hydration', unit: 'g water', icon: '◈', A: 90, B: 85, benefit: 'Water in fruit contributes to fluid intake.' }
  };

  // USDA values for 100 g of edible raw fruit. The browser and game engine share this order.
  const fruits = [
    { name: 'Strawberry', group: 'vitamin', amount: 58.8 },
    { name: 'Mango', group: 'vitamin', amount: 36.4 },
    { name: 'Guava', group: 'fiber', amount: 5.4 },
    { name: 'Plum', group: 'water', amount: 87.23 },
    { name: 'Blueberry', group: 'fiber', amount: 2.4 },
    { name: 'Peach', group: 'fiber', amount: 1.5 },
    { name: 'Watermelon', group: 'water', amount: 91.45 },
    { name: 'Grapes', group: 'water', amount: 80.54 },
    { name: 'Pineapple', group: 'vitamin', amount: 47.8 },
    { name: 'Passion fruit', group: 'fiber', amount: 10.4 },
    { name: 'Jackfruit', group: 'vitamin', amount: 13.7 },
    { name: 'Banana', group: 'fiber', amount: 2.6 },
    { name: 'Pawpaw', group: 'vitamin', amount: 60.9 },
    { name: 'Avocado', group: 'fiber', amount: 6.7 },
    { name: 'Orange', group: 'vitamin', amount: 53.2 }
  ].map(fruit => {
    const thresholds = groups[fruit.group];
    const grade = fruit.amount >= thresholds.A ? 'A' : fruit.amount >= thresholds.B ? 'B' : 'C';
    return { ...fruit, grade, points: { A: 3, B: 2, C: 1 }[grade] };
  });

  // USDA FoodData Central SR Legacy. Values are in mg per 100 g of edible raw fruit.
  // Order matches the individual source records linked in Compare fruit.
  const minerals = {
    potassium: [153,168,417,157,77,190,112,191,109,348,448,358,182,485,181],
    magnesium: [13,10,22,7,6,9,10,7,12,29,29,27,21,29,10]
  };
  function mineralTotal(counts, mineral) {
    // Each tile in the mineral challenge represents a 10 g portion.
    return Math.round(minerals[mineral].reduce((sum, mg, i) => sum + (counts[i] || 0) * mg, 0) / 10);
  }

  const talents = [
    ['✿', ['Petal Cross', 'Clear the full row and column', (x, y) => x === 0 || y === 0],
      ['Petal Ring', 'Clear a ring two tiles from the fruit', (x, y) => Math.max(x, y) === 2]],
    ['◒', ['Sun Columns', 'Clear three adjacent columns', x => x <= 1],
      ['Sun Rays', 'Clear both diagonals across the board', (x, y) => x === y]],
    ['⬡', ['Guava Grove', 'Clear a 5 × 5 area', (x, y) => x <= 2 && y <= 2],
      ['Guava Roots', 'Clear a diamond reaching three tiles', (x, y) => x + y <= 3]],
    ['◐', ['Plum Tide', 'Clear two outer rows and the centre row', (_, y) => y === 0 || y === 2],
      ['Plum Banks', 'Clear two outer columns and the centre column', x => x === 0 || x === 2]],
    ['✦', ['Berry Stars', 'Clear every blueberry and the landing tile', (x, y, same) => same || x + y === 0],
      ['Berry Orbit', 'Clear eight spokes within two tiles', (x, y) => Math.max(x, y) <= 2 && (x === y || x === 0 || y === 0)]],
    ['♥', ['Peach Grove', 'Clear a wide 7 × 3 patch', (x, y) => x <= 3 && y <= 1],
      ['Peach Rise', 'Clear a tall 3 × 7 patch', (x, y) => x <= 1 && y <= 3]],
    ['▲', ['Melon Wave', 'Clear three adjacent rows', (_, y) => y <= 1],
      ['Melon Rind', 'Clear the outside edge of a 7 × 7 area', (x, y) => Math.max(x, y) === 3]],
    ['✤', ['Grape Clusters', 'Clear grapes and the tiles beside each grape', (_, __, same, nearby) => same || nearby],
      ['Grape Trellis', 'Clear alternate tiles in a 5 × 5 area', (x, y) => x <= 2 && y <= 2 && (x + y) % 2 === 0]],
    ['♛', ['Crown Points', 'Clear the centre and four 2 × 2 corner patches nearby', (x, y) => x + y === 0 || x >= 1 && x <= 2 && y >= 1 && y <= 2],
      ['Crown Sweep', 'Clear an upright and both diagonals across the board', (x, y) => x === 0 || x === y]],
    ['⊙', ['Passion Seeds', 'Clear the centre and curved bands around it', (x, y) => x + y === 0 || x * x + y * y >= 5 && x * x + y * y <= 10],
      ['Vine Ladder', 'Clear three short upright strips', (x, y) => x % 2 === 0 && y <= 2]],
    ['⬢', ['Jackfruit Pods', 'Clear alternating patches next to the landing tile', (x, y) => x + y <= 3 && (x + y) % 2 === 0],
      ['Jackfruit Rind', 'Clear a wide hollow rectangle', (x, y) => x <= 3 && y <= 2 && (x === 3 || y === 2)]],
    ['☽', ['Banana Bends', 'Sweep twin curves across the board', (x,y) => y === Math.round(x*x/7)],
      ['Golden Arch', 'Sweep a tall arch above and below the fruit', (x,y) => x === Math.round(y*y/6)]],
    ['⁙', ['Seed Shower', 'Scatter seeds on alternating diagonals and fire any powers there', (x,y) => x+y<=4 && (x+y)%2===0],
      ['Seed Relay', 'Hit every pawpaw and its neighbours to chain bursts', (x,y,same,near) => same || near]],
    ['◈', ['Pit Guard', 'Clear a protective ring and shield a market basket', (x,y) => x+y===2],
      ['Deep Shield', 'Clear a double rim and shield a market basket', (x,y) => Math.max(x,y)<=3 && (x===3 || y===3)]],
    ['☀', ['Orange Ripple', 'Expand in a round wave across nearby tiles', (x,y) => x*x+y*y<=10],
      ['Citrus Echo', 'Clear two expanding circles', (x,y) => x*x+y*y<=2 || (x*x+y*y>=13 && x*x+y*y<=18)]]
  ].map(([symbol, first, second], index) => ({
    symbol, haptic: [[12 + index * 2, 25, 17 + index], [22 + index, 15 + index, 12 + index * 2, 12, 14]],
    modes: [first, second].map(([name, help, hit]) => ({ name, help, hit })) }));

  function points(counts, group) {
    return fruits.reduce((sum, fruit, index) =>
      fruit.group === group ? sum + (counts[index] || 0) * fruit.points : sum, 0);
  }

  return { groups, fruits, talents, points, minerals, mineralTotal };
})();

if (typeof module !== 'undefined') module.exports = FruitGuide;
