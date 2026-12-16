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

  const grades = [
    { label: 'D', name: 'Seedling', levels: 0, stars: 0, giants: 0, water: 0 },
    { label: 'C', name: 'Fruit Picker', levels: 3, stars: 6, giants: 1, water: 1 },
    { label: 'B', name: 'Orchard Grower', levels: 10, stars: 24, giants: 2, water: 1 },
    { label: 'A', name: 'Harvest Champion', levels: 25, stars: 65, giants: 3, water: 2 },
    { label: 'S', name: 'Grove Master', levels: 75, stars: 205, giants: 4, water: 3 },
    { label: 'S+', name: 'Orchard Legend', levels: 250, stars: 700, giants: 6, water: 5 }
  ];
  const skillAwards = [
    { id: 'cascade-3', name: 'Cascade Starter', description: 'Land a 3× cascade in a campaign win.', stat: 'cascade', target: 3, giants: 1 },
    { id: 'cascade-5', name: 'Cascade Champion', description: 'Land a 5× cascade in a campaign win.', stat: 'cascade', target: 5, giants: 2 },
    { id: 'fusion-1', name: 'Fusion Specialist', description: 'Trigger a fusion in a campaign win.', stat: 'fusions', target: 1, giants: 1 },
    { id: 'fusion-3', name: 'Fusion Master', description: 'Trigger 3 fusions in one campaign win.', stat: 'fusions', target: 3, giants: 2 },
    { id: 'clean-1', name: 'Perfect Harvest', description: 'Earn 3 stars without boosters on a campaign level.', stat: 'clean', target: 1, giants: 1 },
    { id: 'clean-10', name: 'Pure Skill', description: 'Earn 3 stars without boosters on 10 different campaign levels.', stat: 'clean', target: 10, giants: 3 }
  ];
  const rewardIds = [...grades.slice(1).map(grade => 'grade-' + grade.label), ...skillAwards.map(award => award.id)];
  const valid = value => Number.isSafeInteger(value) && value >= 0;
  const savedIds = (values, min, max) => [...new Set((Array.isArray(values) ? values : [])
    .filter(id => Number.isInteger(id) && id >= min && id <= max))];
  const talentLimit = guide.fruits.length * 2 - 1;

  function read(raw = {}) {
    raw ||= {};
    const wins = {};
    for (const [key, points] of Object.entries(raw.scores || {})) {
      const id = Number(key);
      if (String(id) === key && Number.isInteger(id) && id >= 1 && id <= 10000 && valid(points)) wins[id] = points;
    }
    return {
      album27: (typeof module==='undefined'?Collection27:require('./collection-core.js')).read(raw.album27),
      scores: wins,
      coins: valid(raw.coins) ? raw.coins : 0,
      treasure: Object.fromEntries(['silver','bars','diamonds','smiles'].map(k =>
        [k, valid(raw.treasure?.[k]) ? Math.min(999999999,raw.treasure[k]) : 0])),
      mintGlow: ['soft','off'].includes(raw.mintGlow) ? raw.mintGlow : 'bright',
      mint: ['royal','fruit','pearl'].includes(raw.mint) ? raw.mint : 'pearl',
      shower: ['soft','off'].includes(raw.shower) ? raw.shower : 'full',
      bonusSpeed: ['fast','instant'].includes(raw.bonusSpeed) ? raw.bonusSpeed : 'normal',
      goldLog: Array.isArray(raw.goldLog) ? raw.goldLog.slice(-60).filter(row =>
        row && typeof row.label === 'string' && Number.isSafeInteger(row.change) && valid(row.balance) &&
        typeof row.when === 'string') : [],
      firstWins: savedIds(raw.firstWins, 1, 10000),
      attempts: savedIds(raw.attempts, 1, 10000),
      coinClaims: Array.isArray(raw.coinClaims) ? [...new Set(raw.coinClaims.filter(key =>
        typeof key === 'string' && /^(campaign|waterway|drops|gates|vines|fork|delivery|finale|islands|chutes|lanes|weeds|shields|shortcut|detour|bridge|sluice|switchlane|nursery|lock|dispenser|crossgate|medley|pollinate|valves|packing|tide|lantern|storm|relay|carry|ripe|lift|draftsun|draftcanopy|draftrain|trek|teamharvest|pressure|graft|weighted|shelter|compost|reservoir|scion|pulley|monsoon|mulch|flutter|glow|minerals|goldgate|honey|roots|cache|monkey|crystal|blanket|baskets|crown|guardian|cavern|press|orchid|prismfall|daily|weekly):[0-9]{1,7}$/.test(key)))] : [],
      trials: savedIds(raw.trials, 1, 10000),
      masteryTrials: savedIds(raw.masteryTrials, 1, 10000),
      talentWins: savedIds(raw.talentWins, 0, talentLimit),
      fruitBadges: savedIds(raw.fruitBadges, 0, guide.fruits.length - 1),
      talentDrills: savedIds(raw.talentDrills, 0, talentLimit),
      cascade: valid(raw.cascade) ? raw.cascade : 0,
      fusions: valid(raw.fusions) ? raw.fusions : 0,
      cleanLevels: Array.isArray(raw.cleanLevels) ? [...new Set(raw.cleanLevels.filter(id => Number.isInteger(id) && id >= 1 && id <= 10000))] : [],
      skillClaimed: Array.isArray(raw.skillClaimed) ? [...new Set(raw.skillClaimed.filter(id => rewardIds.includes(id)))] : [],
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

  function recordPerformance(journal, id, stars, review) {
    journal.cascade = Math.max(journal.cascade, review.cascade);
    journal.fusions = Math.max(journal.fusions, review.fusions);
    if (stars === 3 && !review.boosted && !journal.cleanLevels.includes(id)) journal.cleanLevels.push(id);
  }

  function skillTrack(journal, progress) {
    const totals = stats(journal, progress);
    const performance = { cascade: journal.cascade, fusions: journal.fusions, clean: journal.cleanLevels.length };
    const ladder = grades.map(grade => ({
      ...grade, id: 'grade-' + grade.label, earned: totals.cleared >= grade.levels && totals.stars >= grade.stars
    }));
    const awards = skillAwards.map(award => ({
      ...award, earned: performance[award.stat] >= award.target, value: Math.min(performance[award.stat], award.target)
    }));
    return { totals, ladder, grade: ladder.filter(grade => grade.earned).pop(), awards };
  }

  function awardSkill(supplies, progress) {
    const journal = supplies.journal;
    const track = skillTrack(journal, progress);
    const earned = [...track.ladder.slice(1), ...track.awards].filter(item => item.earned && !journal.skillClaimed.includes(item.id));
    for (const item of earned) {
      supplies.giants += item.giants;
      supplies.water += item.water || 0;
      journal.skillClaimed.push(item.id);
    }
    return earned;
  }

  function awardTrial(supplies, level) {
    if (supplies.journal.trials.includes(level)) return false;
    supplies.journal.trials.push(level);
    supplies.giants++;
    return true;
  }

  function awardMasteryTrial(supplies, level) {
    if (supplies.journal.masteryTrials.includes(level)) return false;
    supplies.journal.masteryTrials.push(level);
    supplies.replant++;
    return true;
  }

  function awardTalents(supplies, activations) {
    const earned = [...activations].filter(id => Number.isInteger(id) && id >= 0 && id <= talentLimit &&
      !supplies.journal.talentWins.includes(id));
    for (const id of earned) {
      supplies.journal.talentWins.push(id);
      supplies.giants++;
    }
    return earned;
  }

  function hasPlacement(journal, color, mode) {
    return journal.talentDrills.includes(color * 2 + mode);
  }

  function hasGoalPlacement(journal, color) {
    return hasPlacement(journal, color, 0) && hasPlacement(journal, color, 1);
  }

  const fruitBadges = [
    ['Petal Artist', 'Collect 6 Strawberries', count => count >= 6],
    ['Sun Keeper', 'Score 400 points', (_, state) => state.score >= 400],
    ['Crate Breaker', 'Open 3 crates', (_, state) => state.broken >= 3],
    ['Nectar Runner', 'Collect 3 Nectar', (_, state) => state.collected >= 3],
    ['Cascade Scout', 'Reach a 3× cascade', (_, __, review) => review.cascade >= 3],
    ['Frost Keeper', 'Thaw 3 frost tiles', (_, state) => state.thawed >= 3],
    ['Rind Sprinter', 'Finish with 6 moves left', (_, state) => state.moves >= 6],
    ['Cluster Maker', 'Trigger a fusion and collect 4 Grapes', (count, _, review) => count >= 4 && review.fusions >= 1],
    ['Crown Striker', 'Clear 12 tiles in a single burst', (_, __, review) => review.impact >= 12],
    ['Vine Weaver', 'Collect 8 Passion fruit during a 2× cascade run', (count, _, review) => count >= 8 && review.cascade >= 2],
    ['Pod Keeper', 'Collect 8 Jackfruit and score 600 points', (count, state) => count >= 8 && state.score >= 600],
    ['Crescent Keeper', 'Gather 5 bananas in a 2× cascade run', (n,s,r) => n>=5 && r.cascade>=2],
    ['Seed Sower', 'Gather 6 pawpaws and score 400', (n,s) => n>=6 && s.score>=400],
    ['Basket Guardian', 'Clear 4 avocados with 2 moves left', (n,s) => n>=4 && s.moves>=2],
    ['Citrus Star', 'Gather 5 oranges and hit 9 tiles at once', (n,s,r) => n>=5 && r.impact>=9]
  ];

  function awardFruitBadge(supplies, index) {
    if (!fruitBadges[index] || supplies.journal.fruitBadges.includes(index)) return false;
    supplies.journal.fruitBadges.push(index);
    supplies.replant++;
    return true;
  }

  function badgeMet(index, count, state, review) {
    return fruitBadges[index][2](count, state, review);
  }

  return { fruitBadges, badgeMet, awardFruitBadge, awardTalents, awardMasteryTrial, hasPlacement, hasGoalPlacement, awardTrial, recordPerformance, skillTrack, awardSkill, milestones, fruitTarget, read, dayNumber, recordDaily, recordFruit, stats, claim };
})();

if (typeof module !== 'undefined') module.exports = FruitJournal;
