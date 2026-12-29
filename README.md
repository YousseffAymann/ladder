# Ladder

A tennis rivalry tracker. Players send scores, rivals confirm them, and everyone climbs or slides on one ladder. Whoever is No. 1 turns the whole app the color of their court.

Live at https://ladder-wheat.vercel.app. Pushing to `main` deploys it.

## How it works

- Every rating, reign, streak, record and medal is calculated from confirmed sessions in `src/lib/engine.js`. Nothing is counted twice or stored as a running total the app depends on.
- A session doesn't count until the opponent confirms it.
- Reigns are measured in sessions the leader played, not days. A tie never takes No. 1 off anyone.

## Points

| Set score | Points |
| --- | --- |
| 6-0, 6-1 | 25 |
| 6-2, 6-3 | 18 |
| 6-4 | 12 |
| 7-5, 7-6 | 8 |

Winning more sets than your rival adds 10. A cup is worth a flat 50. The loser drops what the winner gains.

## Working on it

```
npm install
npm run dev
npm test
npm run lint
```

`src/lib` holds rules and helpers, `src/data` talks to Firebase, `src/pages` and `src/components` are the screens.
