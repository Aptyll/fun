# Walking from one land into the next

Two lands can be joined by a stone bridge that runs into mist. The hero walks in on one side and comes out on the other, without a loading screen. Only one land is ever built, drawn and simulated; the mist covers the change. Portals stay as they are, and nothing is locked.

Joined so far: Amber Cliffs and Bellfrost.

## Adding a bridge

Both lands need one, or `tools/checks/crossing.mjs` fails.

1. **Pick the place** on the cliff edge. The way onward leaves from the north rim, the way back from the south rim, so the journey always leads up the screen. The bridge is 36 m long and 5.5 m wide: keep it clear of crags (`CRAGS`), sunken ruins (`ROADS`), hidden ledges, boss grounds and the travel platform.
2. **In the map's `plan.ts`:** `export const NORTH_ROAD: Causeway = { x, z, heading }`. The point lies on the rim, `heading` points outward (0 is south, `Math.PI` is north; a slight angle looks less mechanical). Add `deck(NORTH_ROAD)` to the layout's `ledges`, **after** any that are there, because hidden places use `LEDGES[0]`. Bring a path to it in `paths`, ending just past the rim.
3. **In the map's `index.ts`:** `roads: { bellfrost: NORTH_ROAD }`, with the id of the land it leads to. Enlarge `sunRect` until it holds the first 25 m of the bridge, or its light is cut off.
4. **Look at it:** add a `bridge` view to `tools/shots.mjs` and to `VIEWS` in `tools/look.mjs`. A new path moves loose stones and plants near it, so compare the other views too before accepting them.
5. **Check:** `npm run check -- rules:crossing,hidden,scenery` and `node tools/budget.mjs --map=<id>`.

A material of its own for the bridge comes from the land's `dress.stone` (kit `bridge` in `src/world/assets.ts`), so snow or moss appears on it by itself.

## Where the code is

| File | What it does |
| --- | --- |
| `src/world/causeway.ts` | The bridge, its ground, its light, and the mist at its end. Distances are in `MIST` |
| `src/game/crossing.ts` | Which bridges a land has; leads the hero into the mist and ashore |
| `src/ui/mist.ts` | The mist over the picture. The browser's compositor moves it, so it doesn't stop while the next land is built |
| `src/main.ts`, `jump` | Changes the land. With a crossing it uses the mist, otherwise the loading screen |

The next land's files are fetched when the hero comes within 26 m of a bridge. If they can't be loaded, the hero walks back out of the mist.

## Still to do

- Bridges for Moonwater Gardens, Golden Reach and Glasswood, and Bellfrost's way north. Free rim on Bellfrost: about (29, -15).
- The change still blocks the page while the land is built. Building it in small pieces beforehand would shorten the mist.
