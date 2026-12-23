# Visual plan

**Target:** warm rust foliage against cold violet mist, chunky chiselled stone, worn red machinery, one blue light source that pulls the eye.
All models and textures are original.

**The loop:** render the fixed viewpoints (`npm run shots`), compare with the reference, fix the weakest thing, commit.

## Done
- [x] World: cliff outline, paving, ruins, machinery, trees, grass, shrubs, fallen leaves
- [x] Light: amber sun in hand-placed pools (`src/world/light.ts`), deep violet shade, soft shadows, bright hero edge, teleporter and lamp light
- [x] Air: contact shading, layered mist, glow, sun shafts, colour grade
- [x] Life: wind, falling leaves, teleporter energy, walking hero with cape
- [x] Health bar, and rules for a minimal HUD in `docs/HUD.md`
- [x] Hero: hooded ember spirit with a dark face, gold eyes and drifting embers; one bending body, layered armour, cloth cape and coat, full move set
- [x] Trees: small painted leaves on spray cards, clumped crowns around an open middle, dark creases, visible boughs
- [x] Surfaces: worn and cracked flagstones, grass in the joints, chisel marks, flaked paint, seams and stencils
- [x] Golden Reach (`?map=reach`): dunes with worked-out ripples, layered sandstone arches, a broken sky-ship with a camp in its lee, an oasis. Sand and rock bands are shader-made (`src/maps/reach/sand.ts`), so they need no textures

- [x] Glasswood (`src/maps/glasswood/`): crystal cave lit from below. `crystal.ts` grows every crystal in code and fakes glass without transparency, `deep.ts` is the
  rising light with ripples, `tools/blender/glasswood.py` models mushrooms, dripstone and geodes

## Next
- [ ] Tune for real graphics cards (built and checked with software rendering only)
- [x] Colour separation between ground, stone and foliage
- [x] Canyon walls and misty trees across the drop
- [x] Hit effects, sword trail and loot beams by rarity (`?fx` previews them on practice targets)
- [x] Canyon scale: full-size crags near the rim, half-size ruins, causeways and trees 35 to 60 m down, mist that thickens with depth
- [ ] Enemies in the same style, using those effects; item models under the beams
