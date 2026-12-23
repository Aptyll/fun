# Hearthwick

The first village on the Lamp Road, and the town everybody comes back to. Code in `src/maps/town/`, every position in `plan.ts`.

**Not open to players yet.** `?map=hearthwick` starts in it, `?hearthwick` puts it on the road after the Amber Cliffs. It opens once its real homes stand there; the straw hoods, smithy, storehouse and chapel are stand-ins.

- **A ring round the lamp.** Each home (`HOLDS`) is two hoods with an open way between them that points at the great lamp. The light goes through and throws the family's picture on the ground behind, so `PICTURE` metres there stay free of trees, lamps and stones.
- **Free views.** Nothing taller than a person within 3 m of the south road or 6 m south of the lamp: scenes are filmed there.
- **Supper for forty** (`tools/blender/supper.py`). Laid on the night the lamp went out. Leaves lie on it while the village sleeps, food once people are home.
- **Drawing cost.** Things that stand here only once are welded into one mesh per half of the map (`Dresser.build([kits])`), so a new bench or barrel costs no extra draw.
- **Places to sit, stand and talk** are in `HAUNTS`, for everyone who lives or visits here. See [SOCIAL.md](SOCIAL.md).

## Shops

`src/quests/shops.ts` holds the shopkeepers and their words; they come home with everyone else. A shop is the last answer of a conversation, whose `run` opens a screen:

```ts
shop.forge();        // the gear screen, to strengthen and rework
shop.market('Pim');  // six things for embers, shown before they are bought; new ones after 40 beaten foes
shop.store();        // 48 places that keep gear safe
loot.counter.sell({ title, says, goods, price }); // anybody else with something to sell
```

`homes.glb` and `town.glb` hold only the models in use. `tools/blender/town.py` still makes the first half-timbered houses as well.
