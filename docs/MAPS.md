# Adding a map

Copy the shape of `src/maps/bellfrost/` and add the map to the list in `src/maps/index.ts`. `src/maps/map.ts` explains every field. The useful ones:

- `layout`: cliff outline, paths, plazas, teleporter, and `relief` to reshape the ground (lakes, drifts, dunes).
- `mood`: sun, sky, mist, colour grade and lamp colours.
- `skin.groundFiles` swaps the ground textures (set `soilMean` to their average linear brightness), `skin.dress` adds options to the shared model kits
  (for example `snow`) and to the ground, `skin.own` loads kits only this map uses, `skin.textures` loads its data textures.
- `build`: scenery. `air`: glow drawn after the mist. `live`: runs every frame.
- `pools`: places without a sun pool are in deep shade. `fires`, `lanterns` and `glowPools` add warm or coloured light. Add viewpoints for the map in `tools/shots.mjs`.
- `way`: a second portal at the far end, always open, so nobody has to walk back. Keep it easy to see from the road and out of any boss's reach. Only the last map leaves it out.
- The journey there needs the land as seen from afar: one landmark, its colours and what drifts through its air, in `VISTAS` in `src/ui/vista.ts`. Look at it with `node tools/between.mjs views`.
- The travel map needs an island: add the place to `VIEWS` in `tools/atlas/render.mjs`, `ISLANDS` in `tools/atlas/paint.py` and `FEET` in `src/ui/atlas.ts`.
