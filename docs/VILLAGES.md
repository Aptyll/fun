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
- `hour` is the time of day over a sleeping village, `dusk` if left out. Time stands still there until the lamp is lit and then runs on from it, so every village wakes into an evening and the night follows.
- In the evening and at night the ground turns blue from about 5 m away from the lamp (`uEvening` in `material.ts`), so that lamp, windows and beams have something to be warm against. Walls keep their colour.
- `asleep` changes the dusk. Keep it clear and blue, never black.
- `waits: 'oswin'` on a home keeps its windows dark until that person is found (at most four at a time).
- `mark: { shape }` gives a home its own sign, which the lamp throws onto the mist behind it. `shape` is an SVG path in a square of 100 by 100. Keep it bold: gaps thinner than 8 disappear. It stands 2.5 m behind the house, seen from the lamp, or at `at`. Leave 7 m of open ground there. Where it would fall between the house and the camera it lies on the ground instead, as light on the leaves. By day there are no signs; they come with dusk. A home that waits for somebody shows none. `signs` in the cues gives some their own second, so they can open one after another; `power` makes one fainter, `pale` turns it to moonlight, for a house where nobody lives yet. The beam from the lamp needs the straight way to the sign open: 5.5 m high at the lamp, 2.6 m at the back of the house.
- The lamp's shadows need nothing. Whatever is solid and casts or takes a shadow when the map is built throws one, leaves excepted. Things that move later do not.

## The moment itself

`world.village`:

| | |
|---|---|
| `relight()` | starts it, and it plays by itself |
| `at(seconds)` | shows any moment, in any order. For a scene, which then moves the time |
| `free()` | after a scene: time runs on from there by itself |
| `settle()` | jumps to the end: a skipped scene, or a later visit |
| `on('lit' or 'awake', run)` | tells once, or at once if it has already happened |
| `wokenAt(x, z)` | 0 asleep to 1 awake, for awnings, animals and the like |
| `doorAt(x, z)` | 0 shut to 1 open |

All times are in `src/village/cues.ts`. Nothing keeps a clock of its own, so change them there.

`stepOf(homecomer, seconds)` in `walk.ts` says where somebody on the way home is at any moment.

## What is heard

`sound.ts` follows the same times: the flame in the hand, a second of silence, the lamp, one warm note for each home the light reaches, and a sound for each sign. The recipes are in `tools/sounds/village.py`; a home with a sign gets its own by adding `wake.village.<home>` there, and stays silent without one. All of it stays under the music. `node tools/mix.mjs --watch=wake. waking` records it with the music and measures that.

## What is remembered

Nothing here is saved. `src/quests/villages.ts` keeps two separate things with the quests: whether the lamp of a map burns, and whether a person is home. When the story lights the lamp of the village one stands in, the waking starts by itself, unless a scene is leading it. Whoever comes back later finds the village awake.

## Cost

No real light: the great lamp is a few sums and two texture reads for each pixel. Its shadows are worked out once, when the map is built (`lamplight.ts`). Embers, smoke and signs take one draw call each.

## Sky for low cameras

The usual view never sees the sky, but a scene that looks along the ground does. `horizon.ts` puts a painted ring 172 m around the lamp: three rows of far cliffs, a band of last light and the sky above. It takes its colours from the hour, and keeps a thin warm edge while the village sleeps. Keep such cameras within about 35 m of the lamp and their pitch above -10 degrees, or they look past its top or beyond what the camera draws.
