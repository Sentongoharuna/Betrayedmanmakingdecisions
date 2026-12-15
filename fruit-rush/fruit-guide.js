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
    { name: 'Pineapple', group: 'vitamin', amount: 47.8 }
  ].map(fruit => {
    const thresholds = groups[fruit.group];
    const grade = fruit.amount >= thresholds.A ? 'A' : fruit.amount >= thresholds.B ? 'B' : 'C';
    return { ...fruit, grade, points: { A: 3, B: 2, C: 1 }[grade] };
  });

  function points(counts, group) {
    return fruits.reduce((sum, fruit, index) =>
      fruit.group === group ? sum + (counts[index] || 0) * fruit.points : sum, 0);
  }

  return { groups, fruits, points };
})();

if (typeof module !== 'undefined') module.exports = FruitGuide;
