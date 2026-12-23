# HUD

**The world is the interface.** A thing earns screen space only if the player acts on it within seconds and the world cannot show it.

| When | What | Why |
| --- | --- | --- |
| Always | Hero's health, one slim bar at the bottom centre | The one number that ends a run |
| Below 30% health | Red screen edges | The player watches the hero, not the bar |
| After an enemy is hurt | A thin bar over that enemy, gone when it dies or recovers | Shows whether to press on or back off |
| When an elite first turns on the hero | Its name over its head for a few seconds | The first word says which power it has, so what to do |
| During a boss fight | Its name and one slim bar at the top, with a notch where the fight changes; its few spoken lines | Shows how far the fight has come and when to expect something new |
| Until the player has done it once | One control: to walk, to attack when hunted, to dodge at a warning once attacking was taught (`src/ui/helpline.ts`) | Teaches at the moment it helps, and never again |
| When loot drops | A light beam in the rarity colour, and its name on approach | Loot is the reward, so the world announces it |
| At the start, and on first reaching a place | One short story line, low on the screen, once ever | Says why the journey matters without stopping play |
| Near someone friendly | A speech bubble over their head, with their name | Talk happens in the world; nothing stops, and walking away ends it |
| Always | The abilities learned so far beside the health bar, three at first and five in the end, filling as they become ready | When to use one is a choice made every few seconds |
| From learning an ability until its first use | One line above the health bar with its name and key | Teaches at the moment it helps, and never again |
| While an ability form is waiting to be chosen | One line above the health bar with the key to press | A choice the player has earned and can make now |
| Near other adventurers | Their name and level over their head, with a small lantern: the game plays them | Says who is who, and that nobody here is mistaken for a real person |
| When someone speaks nearby | A bubble over their head, and the line at the lower left, at most five, each gone after nine seconds | Company is the point; what was missed can be read back by opening the chat |

**The gear screen** (I) opens over the right side with the hero in view, so a new blade or cloak is seen at once. The fight waits meanwhile.
It answers one question: is this better for me? One line says so, and below it are only the hero's numbers that would change, and the power gained or lost.
The hero tries on whatever is looked at. A green mark in the bag means better than what is worn. "Clear out" picks the plain items nobody would miss and
melts them after a second press; rare and legendary items always ask once more.

**Left out:** health numbers, icons and labels, ornate frames, shaking, damage numbers, minimap, quest list, experience bar.
A quest shows the way with one small ember that flies ahead of the hero, and shows progress by changing the world, such as lamps that burn.
Exact figures belong on the character screen, which opens on demand.

**When a player asks for more:** Settings, Comfort can enlarge text and bars, and can mark enemies, danger and loot with plain white shapes (`src/world/marks.ts`).
Off by default. Anything new that only a colour explains needs a shape there too.

Before adding anything, ask what it lets the player decide. If the answer is unclear, leave it out.
