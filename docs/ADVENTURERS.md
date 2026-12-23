# Adventurers

The game's own characters who walk the lands as other players would: they follow the roads, rest, wave, talk, fight, fall and get up. They run in the browser with written behaviour. No online service is involved, and the game never passes them off as real people: a small lantern stands by the name, and the first meeting says it in words.

Try them with `?folk`, which treats the great lamp as lit.

## Who comes when

- **Before the lamp of Hearthwick is lit** there is exactly one, Tobin. He sits where he can just see the gate and holds his flame. Fights pass him by. He has no name above him until you speak to him. The road is meant to feel lonely.
- **After it** Tobin gets up, and Wren, Bram and Pip walk in 10, 11.5 and 13 minutes later. The villagers get those first minutes for themselves. The times are `COMING` in `index.ts`.

Twelve people are described in `cast.ts`. Four are used. More of them is not better: each should be someone you recognise.

## Rules

- They never follow you, unless they are in your party.
- They ask to come along only after two fights won beside you, in a quiet moment, and nobody asks again for ten minutes.
- As companions they fight a boss with you. On their own they leave it alone.
- They step out of marked ground, but see some marks too late.
- They take no loot, open no chest, do no quest step and stay out of a boss's yard.
- One blow does nine tenths of what a hero of their level does with the first sword.
- A fallen one gets up once no enemy near is awake.
- At most four have a body. No lights, and far ones are posed every second frame.

The numbers are `RULES` in `rules.ts`.

## Where things are

| File in `src/adventurers/` | What it does |
| --- | --- |
| `index.ts` | Who is in this land, when they come, what is saved |
| `adventurer.ts` | One of them: goals, meeting you, fighting, following in a party |
| `walker.ts`, `figure.ts`, `model.ts` | Steps and poses, the body, the hero's model as one lighter mesh in other colours |
| `roads.ts`, `places.ts` | Finding a way, and the places worth going to |

Names above heads and speech come from [SOCIAL.md](SOCIAL.md), invitations and frames from [PARTY.md](PARTY.md).

**A new land:** add its places to `LANDS` in `places.ts`. A place must be reachable on foot; the check `they walk the roads without getting stuck` tells you.

**A new person:** add a line to `CAST`, their words in `src/social/`, and make their picture with `python3 tools/blender/party.py --people`.

## Testing

`npm run check -- rules:adventurers` plays the rules above. `node tools/adventurers.mjs line tobin walk fight road` takes pictures (needs `npm run dev`).
