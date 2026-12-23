# The homes of Hearthwick

A home here is called a **hold**: two hoods of straw rope on either side of an open way, like two hands cupped around a flame.

## Why they look like this

People live in a land where mist rises every evening and only light keeps it off. What they fear most is not finding their own door.

- **The way** between the hands points at the great lamp, so its light passes straight through every home.
- **The homemark** stands where the wrists meet: a slice of a great maple, the family's sign cut through it and filled with amber. The lamp throws the sign, many times larger, onto the mist behind the house. You walk towards yours.
- **The rope** is golden grass. Everybody twists one length each evening while they talk, and work is counted in evenings. New straw is pale gold; rain turns it grey-brown on top, and it stays golden underneath.
- **The warm hand** is the larger one, open to the way: hearth, table, work. **The quiet hand** is lower: beds, one round-headed door.
- Straw without a fire rots, so a house is mended the day its people come home. A new house begins with a length of rope cut from the parents' house.

What belongs to everybody uses the same hands. The chapel is two hands together. The storehouse is a closed hand. The smithy is one open hand, and because sparks and straw don't mix its fingers are plates from the old machines. The inn is many hands.

Each home belongs to its people: the shape first (the inn wide and low, the hare's narrow and tall as ears), then one cool colour on door and cord, then what stands about it.

## How one is built

1. The board on its two posts. Before there is a wall there is light to come home to.
2. A foot of dry stone, and ribs of steamed maple.
3. The ropes climb, sewn one to the next with an arm-long maple needle. A ring from an old machine keeps each the same thickness.
4. Plastered inside, amber in the windows, the hearth lit.
5. The lip is plaited, and everybody eats there.

The unfinished house shows steps 1 to 3 side by side. Nobody in the village says who it is for.

## Making them

`tools/blender/holds.py` builds the homes, `tools/blender/holdkit.py` holds what they are made of, `tools/textures/make_rope.py` paints the straw.

    python3 tools/blender/holds.py loaf --draft               about a minute, half the texture
    python3 tools/blender/holds.py loaf --preview=game:lamp   a picture in /tmp/w, nothing exported
    python3 tools/blender/holds.py loaf                       the finished bake, several minutes

- Every home is one kit, `hold_<name>`: a baked mesh, its door and its straw. The straw has no picture of its own; it wears the kit `rope`, with colour and shade kept per corner.
- The script also writes `src/maps/town/holds.json`: where nobody can walk, where the door hangs, where Nell's sill is.
- The signs are in `src/maps/town/marks.json`. Boards and thrown pictures are cut from the same file. Keep every gap at least 8 of 100 wide, or it closes up in the mist.
- Smooth, yellow, tapered ropes look like bananas from the game's camera. What keeps them rope: the coarse twist, blunt tips bound in dark cord, weathered tops, and ropes that lie pressed together until their last third. The twist is faint at a home's back (`calm`, kept in a second UV map), so that the eye can rest; not on the unfinished house, whose few loose ropes need all of it. After changing `make_rope.py`, put the picture's new middle colour into `STRAW_ROPE` in `src/maps/town/index.ts`.
- Work in progress needs disorder. `hood(..., ends=)` gives each loose rope of an unfinished house its own length, or lets it hang to the ground; ropes that all end in one tidy fan look like fruit again. Tools that are taken down later are of pale, `fresh` wood.
- Never two equal lights side by side on a round wall: from the game's camera that is a face, and an almond with a bar is a narrowed eye. Each hand has one `window()`, off the middle, with panes, a sill and an open shutter (`panes=` in `Hand`). Its light on the ground comes from `panes` in `holds.json`, through `ROOM_LIGHT` in `plan.ts`.
- Relief and roughness are saved at half size, since nobody can tell from this far. The whole game has a size limit (`tools/check.mjs`).
- Firelight inside is worked out while baking and kept in the glow map, so it costs no lamp and wakes with the village.
- Front is -Y in Blender and +Z in the game, and faces the great lamp. The origin is on the ground in the middle of the way.
- For homes south of the lamp the quiet hand is on the camera's side. They are seen from behind, so their backs have to tell about the people too.

## A new home

Write a function that sets up two `Hand`s, calls `set_up`, adds the life around them and returns the parts, the doors, the fires and the hands. Add it to `HOMES`, its colour to `CLOTH`, its sign to `marks.json`, its place to `HOLDS` in `src/maps/town/plan.ts`, and `hold_<name>` to the kits in `src/maps/town/index.ts`. Then look at it from the game's camera, by day, by night and asleep, before adding anything.
