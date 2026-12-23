# Mist one can walk through

One mist for the whole game, in `src/render/mist.ts`. It hides by being light, never by being dark. The open lands by day have none.

| Where | What brings it | How it lies |
|---|---|---|
| A village whose lamp is dark | `asleep.murk` in its `village` (sets `uMurk`) | up to the eaves, opens 6.5 m around the hero, rolls back from the lamp's light |
| Caves | `veil: 0.75` on the `MapDef` | up to the knees and chest, opens 9.5 m |
| Dawns, dusks and nights with fog | the weather's `fog` | the same, thickest at night |

Its colour is `fog` in the map's mood, or `pale` without one.

## How it is drawn

1. **Shape**: a small picture from above holds, for each spot, how high the mist stands, how thick it is, how golden, and where it begins. Everything that shapes mist belongs here, because it is worked out once per spot. Over a sleeping village it lies lowest on paving, so the road leads to the lamp. When the lamp catches, homes shade the mist behind them (`uLampMap`, from `src/village/lamplight.ts`).
2. **Walk**: at half size, each line of sight takes 14 steps through that shape (7 on low).
3. **Join**: the last pass in `pipeline.ts` lays it over the picture, edge by edge. Things that glow, such as windows, crystals and eyes, show through.

With no mist all three are skipped.

## Rules for a fair fight

- An enemy that hunts the hero opens the mist 3 m around itself, and all the way to the hero for the four nearest, until it falls or gives up.
- Warnings, shots, hit effects, outlines and health bars are drawn after the mist, so it never covers them. Keep it that way: anything a player must react to belongs in the glow layer.
- While a boss fights, the mist of caves and nights draws away.
- Mist changes what is seen, never how far an enemy notices or shoots.

`pipe.mist.part(x, z, radius, dt)` opens it for anything else that passes through. It closes again in about six seconds.

## Looking at it

`node tools/mist.mjs` draws a sleeping and waking village, `--wild` the cave and a foggy night, `--low` the same on the low level.

## The map of a land

`src/ui/chart.ts`, on the map key (Tab or M) and in the pause menu. It is no drawing but the land itself from high above, lit as it is right now, under this mist wherever the hero has not been.

- `src/game/explored.ts` remembers where the hero has been: cells of 2 m, one bit each, in the saved section `explored`. Land counts as seen 11 m around the hero.
- What was discovered since the map was last open clears while one watches, spreading from the hero.
- The land is drawn once when the map opens. After that only the mist and the air are drawn again (`pipe.render(..., true)`), so an open map costs less than play.
- Marks show only on ground the hero has seen, except the hero and a village's great lamp. Enemies are left out: a map does not tell where they wait.
- A new map needs nothing. Look at it with `node tools/chart.mjs <map>`. `--quest` begins the quest.
- The next step of the quest is marked in gold, also in the mist, from `quests.mark`. A place is dropped as soon as its step is done.
