# HUD

**One display along the bottom, and the world for everything else.** Noah asked for a proper one on 2026-12-22, with abilities, experience, health and
energy; before that only a slim health bar was on screen. "Less is more" still decides about anything new: it earns a place only if the player acts on it
within seconds and the world cannot show it.

![](hud.jpg)

- **Health**, the red glass on the left, and **energy**, the blue one on the right. The liquid takes up as much of the glass as is left. What a blow or an
  ability cost stays pale for a moment. Exact numbers appear when the mouse rests on it, and so do the words for everything else.
- **Abilities**, in the order of their keys, the dodge apart at the end. Dark with a number: seconds until it is ready. Blue: not enough energy.
  "Level 3": what comes with that level. A small number in the corner: uses left, for an ability mastered to be used twice. The plate shows the player's own key, or the button of the controller in use.
- **Experience**, the golden bar, and the level in its middle. Every level adds health and damage and also brings
  a spark or an ability (`LEARNED` in `src/game/levels.ts`, and `docs/ABILITIES.md`). Resting the mouse on it shows the time played. At level 30 the bar is full and stays so.

Energy lives in `src/hero/energy.ts`: what each ability costs, how fast it returns, and what a plain attack that lands brings back. The dodge is always free.
The display shows the abilities of the class being played, and energy costs go by an ability's role, so both fit every class. The frame is modelled in `tools/blender/hud.py` and the ability pictures are
painted by `tools/textures/make_abilities.py`. Look at it with `node tools/hud.mjs`.

| When | What | Why |
| --- | --- | --- |
| Always, faint in a fight | The next step of the main quest and who it is for, two short lines at the upper right (`src/ui/tracker.ts`). Can be switched off | Noah was lost on a first play: what to do next, and why, must never be a question |
| Below 30% health | Red screen edges | The player watches the hero, not the bar |
| After an enemy is hurt | A thin bar over that enemy, gone when it dies or recovers | Shows whether to press on or back off |
| After a big enemy, an elite or a boss is hit | A thin gold line under its health, filling with each blow | Shows how close it is to standing open: stay and finish the chain, or step away |
| Always | Health, energy, abilities, experience and level, along the bottom | What every decision in a fight depends on |
| When an elite first turns on the hero | Its name over its head for a few seconds | The first word says which power it has, so what to do |
| During a boss fight | Its name and one slim bar at the top, with a notch where the fight changes; its few spoken lines | Shows how far the fight has come and when to expect something new |
| Until the player has done it once | One control: to walk, to attack when hunted, to dodge at a warning once attacking was taught (`src/ui/helpline.ts`) | Teaches at the moment it helps, and never again |
| While someone travels with the player | Their face, level, name and health down the left side, above the chat ([PARTY.md](PARTY.md)) | Shows who needs help, and that someone fell |
| When an adventurer wants to join | A small card on the right with yes and no, gone after 20 seconds | A choice that nothing in the world can show; play goes on meanwhile |
| When loot drops | A light beam in the rarity colour, and its name on approach | Loot is the reward, so the world announces it |
| At the start, and on first reaching a place | One short story line, low on the screen, once ever | Says why the journey matters without stopping play |
| Near someone friendly | A bubble over their head with their name; a conversation opens a window in place of this display (`DIALOGUE.md`) | Remarks never stop the hero, and a story gets the whole attention |
| When someone has something to say | A small flame over their head | Tells from afar whom it is worth walking to |
| From learning an ability until its first use | One line above the display with its name and key | Teaches at the moment it helps, and never again |
| While a spark is waiting to be placed | One line above the display with the key to press | A choice the player has earned and can make now |
| Near other adventurers | Their name and level over their head, with a small lantern: the game plays them | Says who is who, and that nobody here is mistaken for a real person |
| When someone speaks nearby | A bubble over their head, and the line at the lower left, at most five, each gone after nine seconds | Company is the point; what was missed can be read back by opening the chat |

**The gear screen** (I) opens over the right side with the hero in view, so a new blade or cloak is seen at once. The fight waits meanwhile.
It answers one question: is this better for me? One line says so, and below it are only the hero's numbers that would change, and the power gained or lost.
The hero tries on whatever is looked at. A green mark in the bag means better than what is worn. "Clear out" picks the plain items nobody would miss and
melts them after a second press; rare and legendary items always ask once more.

**Left out:** health numbers that are always on, damage numbers, minimap, a list of quests. The tracker names one step and never more.
A quest shows the way with one small ember that flies ahead of the hero, and shows progress by changing the world, such as lamps that burn.
Exact figures belong on the character screen, which opens on demand.

**When a player asks for more:** Settings, Comfort can enlarge text and bars, and can mark enemies, danger and loot with plain white shapes (`src/world/marks.ts`).
Off by default. Anything new that only a colour explains needs a shape there too.

Before adding anything, ask what it lets the player decide. If the answer is unclear, leave it out.
