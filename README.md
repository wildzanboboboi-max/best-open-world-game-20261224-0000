# best-open-world-game-20261224-0000

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/wildzanboboboi-max/best-open-world-game-20261224-0000/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/wildzanboboboi-max/best-open-world-game-20261224-0000/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Tembaga Roads — Courier of the Nine Wells.** One whole vale, 3200×2400 paces, and a round to finish before the third dusk. Old Sari at the Copper Depot hands you the first parcel; from there the chain runs Kincir Windmill → the Listening Arch → Telescope Hill → the Shrine of the Ninth Well → Pasar Tembaga Market → home, each keeper with their own line and the next parcel already wrapped. Cross the world on foot (sprint on stamina, herbs and wells refill it) or ride the copper scooter — three times faster on the copper road, hopeless in the river. The road itself is a place: lamp posts, coin trails, bridges over the river, a pine footpath shortcut, wheat fields, orchards, a salt flat, three villages with wandering neighbours, and nine wells to stamp on your card off the beaten track. A compass strip and gold route dashes point at your parcel, the minimap tracks you, and M opens the full labelled map of the vale with every landmark, village, well and your route. Days turn: dawn, noon, sunset band, lamps at dusk, a lantern halo at night, rain showers drifting through. Deliver all six for the win screen and a time bonus; let the third dusk fall and the round is unfinished. Original names, art and synthesised sounds; canvas 2D, keyboard + mouse (click sets a waypoint), no network, no libraries.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Move with WASD or arrows, sprint with Shift, deliver and mount/dismount the scooter with E, open the map with M, pause with P, restart with R, mute with N.

Hand in / verify the dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html`, `game/style.css` — the page shell
- `game/src/world.js` — the vale: six landmarks, the copper road and pine path, river, bridges, lake, regions, villages, nine wells, seeded decor scatter, ground speeds
- `game/src/main.js` — quest chain, foot/scooter movement, day-night clock, pickups, villagers, rendering (landmarks, courier, scooter, weather), HUD, compass, minimap, full map, title/win/lose screens, screenshot poses
- `game/src/audio.js` — synthesised coin, herb, well, delivery bell, engine and fanfare
- `main.ts` — copies `game/` and `screenshots/` to the output and writes the dossier
- `screenshots/` — four real renders: title over the depot, riding to the arch, the vale map, a dusk market delivery
