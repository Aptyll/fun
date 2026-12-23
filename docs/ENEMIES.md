# Enemies

Each enemy is made from something already in the ruin. They share one hostile colour, hot pink, so a threat never
reads as the hero (gold), the teleporter (blue) or the violet mist.

**Tone:** clean storybook adventure. No skulls, horns, undead, blood, ritual or dark magic.
Beaten enemies fall apart into leaves, gears and blocks.

| Enemy | Role | Size | Attack idea | What gives it away |
| --- | --- | --- | --- | --- |
| Rustling | Swarm ambusher | 1.2 m | Running leap, in packs of three to five | Eyes in a shrub that ignores the wind |
| Scrapjaw | Ranged machine | 2.0 m | Mortar lobs mist that lingers on the ground | Throat and barrel brighten before it fires |
| Ruinbound | Slow heavy | 3.2 m | Wide overhead slam with a pillar drum | Chest gap opens after the slam and takes extra damage |
| Lampwright | Ranged, support | 2.8 m | Tosses sparks from its lantern, shields nearby enemies in its light | Backs away from the hero |

The Lampwright is a lamp-keeping machine that has lost its way. The Rustling and the Scrapjaw are in the game; the other two exist only as looks.

## How they fight
- **Asleep:** everyone in a fight stands there from the start, a Rustling as a shrub and a Scrapjaw as a wreck. Coming close or striking one wakes its wave.
- **Rustling:** circles just out of reach, then crouches with its leaves bristling and leaps where the circle is painted. It stops following the hero
  0.6 s before it lands, which is the moment to step aside, and is off balance for 0.85 s after. Any hit interrupts it on the ground.
- **Scrapjaw:** walks backwards to keep its distance and lobs a shell that leaves mist for three seconds. Below half health, or as an elite, it fires three.
  Close up it bites in a fan, then its jaw is stuck for a second. Only heavy blows (the slam) stagger it.
- **Turns:** one attacks at a time, two once four are awake, three with eight, and never two within 0.4 s, so every warning can be read (`turn` in `src/enemies/enemies.ts`).
- **Leaving or falling:** those still standing walk home, mend and hide again. Beaten ones stay beaten. A cleared fight refills one level higher after 90 s with the hero far away.

## Adding fights and enemies
- Fights are data: `encounters` on a map, see `src/maps/autumn/encounters.ts`. Keep them out from under trees on the camera's side, where they are hard to see.
- A new enemy is a model at `public/models/enemies/<name>.glb`, a class like `src/enemies/rustling.ts` with `think` and `animate`, and a line in `KINDS` in `src/enemies/enemies.ts`.
- The model is a node tree of rigid parts, each with its origin at the joint and unrotated at rest, facing -Y in Blender with its feet at 0. Limbs are named in pairs,
  `leg_x` with `shin_x` or `arm_x` with `hand_x`, slightly bent. `src/enemies/body.ts` merges the parts into one draw call and makes limbs, planted feet and falling apart from the names.
- `node tools/fight.mjs --at=x,z` photographs a fight; with `--stats` it only plays it and prints who won and what hurt. 

## Models
- `tools/blender/enemies.py` models, paints and bakes them to `art/enemies/enemy_<name>.glb`, in full detail and a fixed pose.
- `tools/blender/enemies.py --play` builds the game versions of the Rustling (8,700 triangles) and Scrapjaw (15,800), lighter and divided at the joints listed in `RIG`.
- `tools/blender/concept.py` renders turnarounds, dioramas and the size line-up.
- The size line-up needs the current hero: run `node tools/pose.mjs` with the dev server up, then `concept.py OUT lineup`.
- Keep their paint light: the level has deep shade, and the game camera sees small figures. Load them with
  `patch(material, { hero: true })`, the same option that keeps the hero readable out of the sun.
