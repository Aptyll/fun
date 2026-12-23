# Enemy concepts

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

The Lampwright is a lamp-keeping machine that has lost its way. Behaviour is a proposal: only the look exists so far.

## Models
- `tools/blender/enemies.py` models, paints and bakes them to `art/enemies/enemy_<name>.glb`. They sit outside
  `public/` because the game does not load them yet.
- `tools/blender/concept.py` renders turnarounds, dioramas and the size line-up.
- They are single meshes in a fixed pose, 30,000 to 42,000 triangles each. Before use in play they need splitting into
  joints like the hero, and lighter versions of the Rustling because it appears in packs.
- The size line-up needs the current hero: run `node tools/pose.mjs` with the dev server up, then `concept.py OUT lineup`.
- Keep their paint light: the level has deep shade, and the game camera sees small figures. Load them with
  `patch(material, { hero: true })`, the same option that keeps the hero readable out of the sun.
