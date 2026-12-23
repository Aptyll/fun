# Keeping the game smooth

This is a desktop game: levels and limits are set for desktop and laptop computers, not phones. Friends play in their own browsers, on machines we have never seen. Frame rate on real graphics cards has **not been measured by us**: development
happens on machines without one. The counts below are exact. The limits are judgement, set a little above today's heaviest view, until people send speed test results.

## Budget

Checked by `node tools/budget.mjs --map=<id>` (needs `npm run dev`), standing still on the high setting.

| What | Limit | Amber Cliffs, heaviest view | Bellfrost, heaviest view |
| --- | --- | --- | --- |
| Triangles in a frame | 2.4 M | 2.2 M | 0.9 M |
| Draw calls in a frame | 500 | 409 | 311 |
| Real lamps (`PointLight`) on a map | 6 | 5 | 6 |
| Moving things that cast shadows, near one view | 250 k triangles | 78 k | 78 k |

The hero alone is about 59 k. Aim for 15 k triangles or fewer for an enemy that comes in groups, and 50 k for a boss.

## Rules that keep it cheap

- **Place still scenery with `instanced()`.** Its shadow is drawn once and kept. Anything else that casts a shadow is redrawn into the sun map every frame.
  Changing the count, visibility or matrices of still scenery is noticed, but costs one full redraw, so do not do it every frame.
- **Lamps:** a lamp costs work only for pixels in its reach, so keep `distance` short. For more lights use `lanterns` in the map plan (baked, nearly free) or a glow sprite.
- **Changing the number of lights** rebuilds every shader and freezes the picture. Keep a light in the scene and set its intensity to 0 instead.
- **Give `instanced()` an `order`** when the thing lies flat under others: 1 grass and litter, 2 paving, 3 ground, 4 far below. What is hidden then costs almost nothing.
- **Add effects to the scene when the map loads**, hidden, so their shaders are ready before the first hit.
- Large see-through sheets are the dearest effect there is. Prefer several small ones.
- **Reflections:** `src/maps/moonwater/mirror.ts` is a true mirror for still water. It draws copies of only what stands close enough to show, and only on water pixels. It costs Moonwater up to about 0.5 M triangles and 85 draws, and is switched off on the low level (`pipe.lean`).

## Quality levels

`src/render/governor.ts` holds the table. The player picks one in the settings, and `auto` is the default.

| | High | Medium | Low |
| --- | --- | --- | --- |
| Largest picture | 8.3 M pixels (4K) | 2.1 M (1080p) | 1.0 M |
| Edge smoothing | 4 samples | 4 | 2 |
| Sun shadow map | 4096 | 2048 | 2048 |
| Grass | all | 75%, simpler blades | 50%, simpler blades |

Auto starts at high with at most 5.2 M pixels. After about two seconds below 50 frames a second it steps down, sharpness first, never below 0.85 M pixels:
Noah asked that the look never slips, and under that everything is a blur. Hitches while full textures arrive do not count. If no step helps, as when a
browser holds pages to 30 or the processor is the limit, it goes back and stays. After 20 smooth seconds it tries the next step up, and a step that failed is
tried again after two minutes, then four, and so on. The next visit starts one step better than the last one ended. `node tools/governor.mjs`
plays it against made-up machines.

## Measuring on a real machine

Add `?bench` to the address, leave the tab in front, then press Copy result. The numbers are milliseconds a frame at up to four places: 16.7 is 60 frames a second.
"high, tiny" draws the same world in a very small picture. If it is nearly as slow as "high", shapes or the processor are the limit, otherwise pixels are.
F3 in the game shows frame rate, picture size, level and, in browsers that tell, the graphics card's own time.
