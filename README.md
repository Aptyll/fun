# Fun

An isometric loot action RPG. Right now it is a visual foundation: one explorable autumn cliff ruin with a walking hero.
Combat, loot and upgrades come next.

```sh
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check and build to dist/
```

Click or hold to walk, or use WASD. Scroll zooms. H takes a hit and J heals, until enemies do. F shows frame rate and resolution.

## How it is put together

| Where | What |
| --- | --- |
| `src/render/pipeline.ts` | HDR frame: world, contact shading, layered mist, glow effects, bloom, colour grade |
| `src/render/material.ts` | Shared material additions: wind, drifting shade, rim light, foliage that thins in front of the hero |
| `src/world/layout.ts` | The map as data: cliff outline, paths, heights |
| `src/world/light.ts` | Where sun pools fall: edit the list to move or add light |
| `src/world/*` | Terrain, foliage, props and effects built from that layout |
| `src/game/hero.ts` | Movement, collision and code-driven animation |
| `src/game/health.ts` | Hit points, for the hero and later for enemies |
| `src/ui/healthbar.ts` | The hero's health bar; `docs/HUD.md` says what belongs on screen |
| `tools/blender/` | Python scripts that model, paint and bake every model into `public/models` |
| `tools/textures/` | Script that paints the ground and noise textures |
| `tools/shots.mjs` | Renders fixed viewpoints for before and after comparison |

Rebuild models with Python 3.13 and `pip install bpy==5.3.1`, then `tools/blender/build_all.sh [kit ...]`.
`node tools/serve.mjs` serves `dist/` under a strict content policy, matching hosted pages.
