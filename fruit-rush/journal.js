'use strict';

const FruitJournal = (() => {
  const guide = typeof module === 'undefined' ? FruitGuide : require('./fruit-guide.js');
  const fruitTarget = 15;
  const milestones = [
    { id: 'first', name: 'First Harvest', label: 'Campaign levels', stat: 'cleared', target: 1, reward: 'water' },
    { id: 'five', name: 'Full Basket', label: 'Campaign levels', stat: 'cleared', target: 5, reward: 'harvest' },
    { id: 'stars', name: 'Star Picker', label: 'Campaign stars', stat: 'stars', target: 15, reward: 'replant' },
    { id: 'ten', name: 'Orchard Regular', label: 'Campaign levels', stat: 'cleared', target: 10, reward: 'water' },
    { id: 'daily', name: 'Early Riser', label: 'Daily puzzles won', stat: 'dailyWins', target: 1, reward: 'harvest' },
    { id: 'streak', name: 'Three Sunrises', label: 'Best daily streak', stat: 'bestStreak', target: 3, reward: 'water' },
    { id: 'hundred', name: 'Master Grower', label: 'Campaign levels', stat: 'cleared', target: 100, reward: 'water' },
    { id: 'trail-master', name: 'Trailblazer', label: 'Three-star levels', stat: 'perfect', target: 10, reward: 'water' },
    { id: 'grove-master', name: 'Mystery Explorer', label: 'Mystery Groves cleared', stat: 'groves', target: 3, reward: 'replant' },
    { id: 'nutrition-master', name: 'Nutrition Master', label: 'Nutrition stages cleared', stat: 'nutrition', target: 5, reward: 'harvest' },
    ...guide.fruits.map((fruit, index) => ({
      id: 'fruit-' + index, name: fruit.name + ' Collector', label: fruit.name + ' cleared',
      stat: 'fruit-' + index, target: fruitTarget, reward: 'harvest'
    }))
  ];

  const valid = value => Number.isSafeInteger(value) && value >= 0;
  function read(raw = {}) {
    raw ||= {};
    const wins = {};
    for (const [key, points] of Object.entries(raw.scores || {})) {
      const id = Number(key);
      if (String(id) === key && Number.isInteger(id) && id >= 1 && id <= 10000 && valid(points)) wins[id] = points;
    }
    return {
      scores: wins,
      fruitCleared: guide.fruits.map((_, index) => valid(raw.fruitCleared?.[index]) ? raw.fruitCleared[index] : 0),
      lastDay: valid(raw.lastDay) ? raw.lastDay : null,
      dailyScore: valid(raw.dailyScore) ? raw.dailyScore : 0,
      dailyWins: valid(raw.dailyWins) ? raw.dailyWins : 0,
      streak: valid(raw.streak) ? raw.streak : 0,
      bestStreak: valid(raw.bestStreak) ? raw.bestStreak : 0,
      claimed: Array.isArray(raw.claimed) ? raw.claimed.filter(id => milestones.some(item => item.id === id)) : []
    };
  }

  function dayNumber(date = new Date()) {
    return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  }

  function recordDaily(journal, day, score) {
    if (journal.lastDay !== null && day < journal.lastDay) return false;
    if (journal.lastDay === day) {
      journal.dailyScore = Math.max(journal.dailyScore, score);
      return false;
    }
    journal.streak = journal.lastDay === day - 1 ? journal.streak + 1 : 1;
    journal.bestStreak = Math.max(journal.bestStreak, journal.streak);
    journal.lastDay = day;
    journal.dailyScore = score;
    journal.dailyWins++;
    return true;
  }

  function stats(journal, progress) {
    const ratings = Object.values(progress);
    const ids = Object.keys(progress).map(Number);
    return {
      cleared: ratings.length, stars: ratings.reduce((sum, rating) => sum + rating, 0),
      dailyWins: journal.dailyWins, bestStreak: journal.bestStreak,
      perfect: ratings.filter(rating => rating === 3).length,
      groves: ids.filter(id => id % 12 === 0).length,
      nutrition: ids.filter(id => id >= 24 && id % 6 === 0).length,
      ...Object.fromEntries(journal.fruitCleared.map((count, index) => ['fruit-' + index, count]))
    };
  }

  function claim(journal, progress, id) {
    const item = milestones.find(entry => entry.id === id);
    if (!item || journal.claimed.includes(id) || stats(journal, progress)[item.stat] < item.target) return null;
    journal.claimed.push(id);
    return item.reward;
  }

  function recordFruit(journal, counts) {
    journal.fruitCleared.forEach((total, index) => {
      journal.fruitCleared[index] = total + (counts[index] || 0);
    });
  }

  return { milestones, fruitTarget, read, dayNumber, recordDaily, recordFruit, stats, claim };
})();

if (typeof module !== 'undefined') module.exports = FruitJournal;
