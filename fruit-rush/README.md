# Fruit Rush — Orchard Odyssey

Fruit Rush is a mobile-friendly match-three game with 10,000 seeded levels grouped into 100 orchards. The 100 orchards span ten illustrated chapters, from Sunrise Grove to Starlight Orchard. Score points, collect fruit, break crates, or clear frost to meet each level’s goals within its move limit. Every tenth level gives you two fewer spare moves.

## Play

Open `index.html` in a current browser. The game also works from any static web server. Touch players can swipe a fruit or tap two neighbors in turn. Keyboard players can use arrow keys to move around the board and Enter or Space to select and swap.

Clearing a campaign level unlocks the next one and records up to three stars in browser storage. The level map also lets you practice any level. Practice runs leave campaign progress unchanged.

Match four in a line to create a Crossbeam, make a T or L for a Sunburst, or match five in a line for a Prism. Swapping a powered fruit activates it. Blasts can trigger other powered fruit. Prism clears the color of the fruit it swaps with. Harvest removes a tile and Replant refreshes the fruit layout. Both preserve your move count, and the daily basket replenishes supplies. Practice allows booster use without spending supplies.

## Verify the campaign

Run with Node.js:

```sh
node verify-levels.cjs
```

The verifier checks that each starting board is distinct, has a legal swap, and has a reproducible route to complete its objectives within the move limit. Levels are generated from their number. Each level derives its objectives from a simulated route through the same rules the browser uses.
