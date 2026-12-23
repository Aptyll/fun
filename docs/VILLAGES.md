# Villages

A village sleeps in blue dusk until its one great lamp burns. Then its light spreads, colour comes back, windows light up and people come home. It stays that way.

Code: `src/village/`. A map opts in with `village` on its `MapDef`. Maps without one run exactly the shaders they had before.

## Giving a map a village

```ts
village: {
  lamp: [0, 4.6, 0],              // the flame: x, height above the ground, z
  near: 2.4,                      // how close the hero stands to light it
  first: 'bakery',                // the one window that lights first
  homes: [{ id: 'bakery', x: 3, z: -11, r: 4, door: { x: 3, z: -8, heading: 0 }, chimney: [4.6, 5.8, -11] }],
}
```

- Put what glows in the village (windows, lanterns, open doors) in a kit or material with the option `hearth: true`. It is dark until the light comes. Everything else needs nothing: sun, sky, colour and mist follow the light for each spot by themselves.
- `map.lamps` and `map.lanterns` follow too, both the real lights and the baked ones.
- `asleep` changes the dusk. Keep it clear and blue, never black.
- `waits: 'oswin'` on a home keeps its windows dark until that person is found (at most four at a time).
- `mark: { shape }` gives a home its own sign, which the lamp throws onto the mist behind it. `shape` is an SVG path in a square of 100 by 100. Keep it bold: gaps thinner than 8 disappear. It stands 2.5 m behind the house, seen from the lamp, or at `at`. Leave 7 m of open ground there. A home that waits for somebody shows none.
- The lamp's shadows need nothing. Whatever is solid and casts or takes a shadow when the map is built throws one, leaves excepted. Things that move later do not.

## The moment itself

`world.village`:

| | |
|---|---|
| `relight()` | starts it, and it plays by itself |
| `at(seconds)` | shows any moment, in any order. For a scene, which then moves the time |
| `settle()` | jumps to the end: a skipped scene, or a later visit |
| `on('lit' or 'awake', run)` | tells once, or at once if it has already happened |
| `wokenAt(x, z)` | 0 asleep to 1 awake, for awnings, animals and the like |
| `doorAt(x, z)` | 0 shut to 1 open |

All times are in `src/village/cues.ts`. Nothing keeps a clock of its own, so change them there.

`stepOf(homecomer, seconds)` in `walk.ts` says where somebody on the way home is at any moment.

## What is remembered

Nothing here is saved. `src/village/record.ts` asks two separate questions: does the lamp of a map burn, and is a person home. Whoever keeps the story's progress answers them.

## Cost

No real light: the great lamp is a few sums and two texture reads for each pixel. Its shadows are worked out once, when the map is built (`lamplight.ts`). Embers, smoke and signs take one draw call each.
