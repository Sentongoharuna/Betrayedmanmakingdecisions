# Fruit Rush — Orchard Odyssey

Fruit Rush is a mobile-friendly match-three game with 10,000 seeded levels grouped into 100 orchards. The 100 orchards span ten illustrated chapters, from Sunrise Grove to Starlight Orchard. Score points, collect fruit, break crates, or clear frost to meet each level’s goals before either the countdown or the moves run out.

## Play

Open `index.html` in a current browser. The game also works from any static web server. Touch players can swipe a fruit or tap two neighbors in turn. Keyboard players can use arrow keys to move around the board and Enter or Space to select and swap.

Every campaign board has a countdown and a move budget. A valid swap spends one move, including all its cascades. Completing the goals on the last legal swap wins. Otherwise the first limit reached closes the board. The next level opens after a short Review. Tap Stay on Review to hold, or use Retry or the map to tackle an unfinished level. Level 10,000 ends at Review.

A profile saves the highest level reached separately from stars and clears. Only wins count towards completion. Standard campaign boards start with 20–28 moves and 2–3 minutes before bonuses. Time per level offers Standard, Relaxed and Sprint for new attempts. Practice stays untimed. The level map also lets you practice any level. Practice runs leave campaign progress unchanged.

Match four in a line to create a Crossbeam, make a T or L for a Sunburst, or match five in a line for a Prism. Swapping a powered fruit activates it. Blasts can trigger other powered fruit. Prism clears the color of the fruit it swaps with. Harvest removes a tile and Replant refreshes the fruit layout. Both preserve your move count, and the daily basket replenishes supplies. Practice allows booster use without spending supplies.

## Level dashboard

The top panel shows the current score, time, moves, goals and the next action. Goal progress averages the fraction of each goal finished, with each capped at its target. Tap that percentage or the win estimate for score history, cascade, fusion and pace details. The star row shows the most stars still available from the move budget. A win awards three with six moves left, two with three through five, and one otherwise. Diamonds track score milestones separately.

The estimate counts wins on 24 local copies of the current board. Twelve trials prefer goal gains and twelve try varied legal swaps. They use the same upcoming fruit and no additional boosters. The time budget starts at five seconds per swap and adapts to played moves. It describes those trials, without guaranteeing a result. Where a winning move exists or only one swap fits, the panel checks every legal pair instead. Show move points to one option without playing it. Home → Goal-aware hints controls this button.

How to play is available in Home, Brief and Play. Practise with taps or swipes on three independent sample boards. Campaign time pauses while the dashboard dialog is open. Timed challenges continue. The Adventure map and Home navigation stay above the board. Orchard progress, the daily puzzle, journal and fruit guide are below the play area.

## Verify the campaign

Run with Node.js:

```sh
node verify-levels.cjs
```

The verifier checks that each starting board is distinct, has a legal swap, and has a reproducible route to complete its objectives within the move limit. Levels are generated from their number. Each level derives its objectives from a simulated route through the same rules the browser uses.

## Nectar Season

Golden Nectar tiles unlock at Level 14 and return every seventh level. Collect them by clearing fruit on or beside the golden tile. Daily Orchard offers a separate deterministic Nectar puzzle each day with the same layout on every retry. Daily puzzles use no boosters. The first win each day earns one +3 moves booster, and consecutive wins build a local streak.

The Harvest Journal tracks campaign stars, daily wins, best streaks, and one-time milestone rewards. The +3 moves booster is usable once per campaign or practice attempt, before the campaign clock or moves reach zero. Practice does not spend boosters. Scores, stars, rewards, and streaks are stored in the browser.

Watermelon slices first appear in Level 16 and return every fourth campaign level and on grape boards. They match and make powers just like other fruit.

Golden grape clusters debut in Level 18 and return every fourth level after that.

## Fruit Guide and nutrition levels

The Fruit Guide grades the featured nutrient or water content of each fruit on a per-100-g basis using USDA raw-fruit data. These are game grades for the specific categories, with A worth 3 points, B worth 2, and C worth 1. Level 24 introduces Vitamin C points, Level 30 introduces Fiber points, and Level 36 introduces Hydration points. Every sixth campaign level from Level 24 features a rotating nutrition goal. Collect fruit from the indicated group by matching or clearing it with powers.

## Reward vault and automatic harvest · 1.26.3

Every successful swap outside practice, coaching and duels banks four rewards. A match gives two silver coins per hit plus two, one gold bar, one diamond and one smile. Matching at least four adds a bar. Activating a power adds a diamond. A fusion adds a bar and a diamond. Cascades pay each wave with up to five smiles on later waves. The four counters above the board track this round. The vault in Home shows all rounds, including rewards from unfinished attempts. Existing shop gold stays separate.

Each win adds 12 silver, four bars, three diamonds and four smiles. Every remaining move adds four silver, a bar and a smile. Every pair adds a diamond. During a full campaign celebration, a copy of the winning fruit plays those swaps before Review. The timer stops first. Skipping never costs the player any reward. The original score, stars and replay stay unchanged. Practice, coaching and duels pay nothing. Expired attempts keep the regular match rewards and advance as before.

Home → Reward vault offers a demonstration, shower density, playback speed and four booster exchanges. A Replant costs 650 silver, a Harvest costs 65 bars, a Giant Fruit costs 60 diamonds and a +3 moves booster costs 65 smiles. Reduced motion and Instant Review show totals directly. Full backups preserve the wallet and settings. Merging achievements keeps the local balances.

## Sentongo Haruna rewards · 1.26.4

Open Home → Reward vault to switch between Pearl of Uganda, Royal Mint and Fruit Jewels. Tap the large silver coin or gold card for a closer view of all five pieces. New profiles and older saves start with Pearl of Uganda. The selection is saved with the profile. All artwork loads offline.

The coin, card and stacked bars carry SENTONGO HARUNA. As the pieces turn, the milled silver edge and bevelled gold edge come into view. The smiles have faceted ruby hearts and the diamonds range from ice to deep blue. The same inscription appears beside the points earned in a match. Score effects and reduced motion settings still apply. Flying cards and bars share the same gold bar counter. Switching designs, opening the close-up and watching a demonstration never spend or award currency. The shop continues to use its existing separate gold balance.

Home → Reward vault → Money glow lets each profile keep Bright, Soft or Off. Bright is the default. A cool halo follows silver, a warm reflection follows gold and a blue glint follows each diamond. The light sits behind the metal so the lettering stays legible. Android serves both reward sheets directly from the installed game.
