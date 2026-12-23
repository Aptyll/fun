# Walking from one land into the next

Two lands can be joined by a stone bridge that runs into mist. The hero walks in on one side and comes out on the other, without a loading screen. Only one land is ever built, drawn and simulated; the mist covers the change. Portals stay as they are, and nothing is locked.

Joined so far: Amber Cliffs and Bellfrost. Hearthwick lies between them, and until it is finished only addresses with `?hearthwick` have the ways there:

- The Gatewarden's freed gate leads into the village. The hero comes out of the mist on its south bridge, and that bridge leads back to the gate. While the gate is still shut it leads to the Amber Cliffs' teleporter.
- The village's north bridge leads to Bellfrost and arrives on a second bridge there. The Amber Cliffs' own bridge passes the village by: the story says forty people stood before the gate and couldn't get home, so there must be no other way in from the cliffs.

`HEARTHWICK` in `src/maps/soon.ts` holds these back. Opening the village means removing that file and keeping what it guards; Bellfrost's kept pictures then change, because the new path moves plants near it.

## Adding a bridge

Both lands need one, or `tools/checks/crossing.mjs` fails.

1. **Pick the place** on the cliff edge. The way onward leaves from the north rim, the way back from the south rim, so the journey always leads up the screen. The bridge is 36 m long and 5.5 m wide: keep it clear of crags (`CRAGS`), sunken ruins (`ROADS`), hidden ledges, boss grounds and the travel platform.
2. **In the map's `plan.ts`:** `export const NORTH_ROAD: Causeway = { x, z, heading }`. The point lies on the rim, `heading` points outward (0 is south, `Math.PI` is north; a slight angle looks less mechanical). Add `deck(NORTH_ROAD)` to the layout's `ledges`, **after** any that are there, because hidden places use `LEDGES[0]`. Bring a path to it in `paths`, ending just past the rim.
3. **In the map's `index.ts`:** `roads: { bellfrost: NORTH_ROAD }`, with the id of the land it leads to. Enlarge `sunRect` until it holds the first 25 m of the bridge, or its light is cut off.
4. **Look at it:** add a `bridge` view to `tools/shots.mjs` and to `VIEWS` in `tools/look.mjs`. A new path moves loose stones and plants near it, so compare the other views too before accepting them.
5. **Check:** `npm run check -- rules:crossing,hidden,scenery` and `node tools/budget.mjs --map=<id>`.

The bridge's stone comes from the land's `dress.stone` (kit `bridge` in `src/world/assets.ts`), so snow or moss appears on it by itself. Near a sleeping village it is grey and wakes with the lamp.

## Going through a gate

A map's `gate` stands where its boss leaves a doorway. With `to: '<land>'` it leads into that land on foot; without it, it opens the travel map like every portal. The land behind needs a bridge back, under this map's id in its `roads`.

## Where the code is

| File | What it does |
| --- | --- |
| `src/world/causeway.ts` | The bridge, its ground, its light, and the mist at its end. Distances are in `MIST` |
| `src/game/crossing.ts` | Which bridges a land has; leads the hero into the mist and ashore |
| `src/ui/mist.ts` | The mist over the picture. The browser's compositor moves it, so it doesn't stop while the next land is built |
| `src/game/portals.ts` | `cross` changes the land, behind the mist instead of the loading screen. `pass` leads through a gate |

The next land's files are fetched when the hero comes within 26 m of a bridge. If they can't be loaded, the hero walks back out of the mist.

## Still to do

- Bridges for Moonwater Gardens, Golden Reach and Glasswood, and Bellfrost's way north. Free rim on Bellfrost: about (29, -15).
- The change still blocks the page while the land is built. Building it in small pieces beforehand would shorten the mist.
