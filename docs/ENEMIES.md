# Enemy concepts

![Line-up with the hero for scale](enemy-lineup.jpg)

Each enemy is something from the ruin that the mist has taken. They share one hostile colour, hot magenta, so a threat never
reads as the hero (ember), the teleporter (blue) or the violet mist behind it.

| Enemy | Role | Size | Attack idea | What gives it away |
| --- | --- | --- | --- | --- |
| Rustling | Swarm ambusher | 1.2 m | Leaps with both claws, in packs of three to five | Eyes opening in a shrub that ignores the wind |
| Scrapjaw | Ranged machine | 2.0 m | Mortar lobs mist that lingers on the ground | Throat and barrel brighten before it fires |
| Ruinbound | Slow heavy | 3.2 m | Wide overhead slam with a pillar drum | Chest gap opens after the slam and takes extra damage |
| Lampwright | Caster, support | 2.9 m | Slow homing flames, hardens nearby enemies | Drifts away from the hero, staff lamp lit |

Behaviour is a proposal: only the look exists so far.

## Models
- `tools/blender/enemies.py` models, paints and bakes them to `art/enemies/enemy_<name>.glb`. They sit outside
  `public/` because the game does not load them yet.
- `tools/blender/concept.py` renders turnarounds, dioramas and the size line-up.
- They are single meshes in a fixed pose, 30,000 to 42,000 triangles each. Before use in play they need splitting into
  joints like the hero, and lighter versions of the Rustling because it appears in packs.
- `concept.py lineup` poses the hero from `hero.glb` and `hero.json` by joint name, so it needs updating if those names change.
