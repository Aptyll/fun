/**
 * What the game remembers about villages. Whoever keeps the story's progress fills these in; the village only asks.
 * A lit lamp and the people who are home are separate things: in some lands people come before the light, or long after it.
 */
export const record = {
  /** Whether the great lamp of a map burns. Works for every map, not only the one being played. */
  lit: (_map: string): boolean => false,
  /** Whether somebody who was missing has been found. */
  home: (_person: string): boolean => false,
};
