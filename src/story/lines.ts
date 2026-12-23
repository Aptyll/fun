// The story players read outside conversations and fights. docs/STORY.md explains the world and the tone.

/** The opening scene, src/scenes/opening.ts. */
export const OPENING = [
  'Every village on this road had a great lamp, to bring its people home.',
  'One by one they were put out.',
  'The last to go dark was Hearthwick, nine days ago.',
  'Light its lamp again, and its people can find their way home.',
];

/** Shown the first time the hero reaches a place, by the map's `name`. */
export const PLACES: Record<string, string> = {
  Hearthwick: 'The first village on the Lamp Road. Forty people called it home, and every one of them left a lamp in the window.',
  Bellfrost: 'The bell here used to call people home. Nobody has rung it since the mist.',
  'Moonwater Gardens': 'These gardens once fed anyone who came. Then every terrace shut its gate, to save the water.',
  'Golden Reach': 'The last ship was safely away. It turned back for the ones left behind.',
  Glasswood: 'Lamp glass grows here. It remembers every light it has ever seen.',
};

/** Shown the first time the hero finds a hidden place, by its id. */
export const HIDDEN: Record<string, string> = {
  'bellfrost/spring': 'Under all this snow the mountain keeps a little warmth. Rest here.',
  'moonwater/gate': 'Someone built a door for the moon, and hung the river over it.',
  'autumn/ledge': 'The wind never found this place. It is still summer here.',
};

/** The ending scene, src/scenes/ending.ts, after the last fight in Glasswood. The pause between the two is the hero's flame going out. */
export const ENDING = {
  given: ['All that light, locked away, and none of it lasted.', 'One small ember was left. It did not keep itself.'],
  returned: ['And far down the road, every lamp it had lit was still burning.', 'A flame loses nothing by lighting another.'],
};
