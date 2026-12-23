// Who lives in the simulated world and what each village makes. Names and people of the story come from docs/STORY.md; everyone else is made up here.

/** What villages make and need. Each one, when it runs out, is missed in its own way: see village.ts. */
export const GOODS = ['bread', 'iron', 'medicine', 'cloth', 'glass'] as const;
export const BREAD = 0, IRON = 1, MEDICINE = 2, CLOTH = 3, GLASS = 4;

/** The lands in the order of the Lamp Road. Wild n is crossed on the way from village n - 1 to village n, so village n has wild n before it and n + 1 behind. */
export const LANDS = [
  { village: 'Hearthwick', wild: 'the Amber Cliffs', guardian: 'the Gatewarden' },
  { village: 'Drift End', wild: 'Bellfrost', guardian: 'the Bellwether' },
  { village: 'Lilybank', wild: 'the Moonwater Gardens', guardian: 'the Thirsty Heron' },
  { village: 'Sailrest', wild: 'the Golden Reach', guardian: 'the Harbourmaster' },
  { village: 'Kindledeep', wild: 'Glasswood', guardian: 'the Great Snuffer' },
] as const;
export const N = LANDS.length;

export type Trade = 'maker' | 'guard' | 'trader' | 'healer' | 'keeper' | 'hand' | 'elder' | 'child';
/** What someone is like. It decides what they do when things go wrong. */
export type Trait = 'brave' | 'timid' | 'giving' | 'proud' | 'restless' | 'steady';
export const TRAITS: Trait[] = ['brave', 'timid', 'giving', 'proud', 'restless', 'steady'];

/** People the main story needs: they can be hurt, or lost and found again, but they never die and never move away. */
export const DEAR: { name: string; animal: string; village: number; trade: Trade; trait: Trait; kin?: string }[] = [
  { name: 'Nell', animal: 'badger', village: 0, trade: 'maker', trait: 'steady', kin: 'Oswin' },
  { name: 'Oswin', animal: 'badger', village: 0, trade: 'trader', trait: 'giving', kin: 'Nell' },
  { name: 'Corin', animal: 'fox', village: 0, trade: 'keeper', trait: 'timid', kin: 'Posy' },
  { name: 'Posy', animal: 'fox', village: 0, trade: 'child', trait: 'brave', kin: 'Corin' },
  { name: 'Linden', animal: 'hare', village: 0, trade: 'hand', trait: 'timid' },
  { name: 'Barnaby', animal: 'tortoise', village: 0, trade: 'elder', trait: 'giving' },
  { name: 'Ansel', animal: 'goat', village: 1, trade: 'keeper', trait: 'timid', kin: 'Isolde' },
  { name: 'Isolde', animal: 'goat', village: 1, trade: 'healer', trait: 'brave', kin: 'Ansel' },
  { name: 'Hester', animal: 'otter', village: 2, trade: 'keeper', trait: 'proud' },
  { name: 'Tamsin', animal: 'gull', village: 3, trade: 'keeper', trait: 'restless' },
  { name: 'Umber', animal: 'mole', village: 4, trade: 'keeper', trait: 'steady' },
];

/** Everyone else in a village on the day its lamp is first lit. */
export const FOLK: Trade[] = ['maker', 'maker', 'maker', 'maker', 'trader', 'trader', 'guard', 'guard', 'healer', 'hand', 'hand', 'elder', 'child'];

const HERS = `Ada Alba Anwen Bea Blythe Calla Celia Cora Dara Della Edda Elsie Enid Esme Faye Fern Flora Gwen Hattie Ida Imogen Iris Joan Josie June Kerra Lettie Lorna Mabel
Maeve Marigold May Mina Myrtle Neve Nora Olive Orla Pearl Petra Poppy Rhoda Ruth Sorrel Tabitha Tamar Thea Tilda Una Ursa Vera Willa Winnie`.split(/\s+/);
const HIS = `Abel Arlo Asa Basil Bryn Cedar Clem Dale Dov Edmund Elias Emrys Ezra Flint Hale Heath Hollis Ike Ivo Jasper Jem Jonah Jory Judd Leif Lowen Lucan Martin Merle
Moss Noll Odell Orin Otto Perrin Piers Quill Reed Rowan Saul Selby Silas Teal Thorne Tom Wade Wilf Zeb`.split(/\s+/);
const ANIMALS = ['badger', 'hare', 'otter', 'mole', 'squirrel', 'hedgehog', 'goat', 'fox', 'beaver', 'stoat', 'dormouse', 'heron', 'owl', 'ram', 'marten', 'frog'];

/** A name nobody in this world has, until the list runs out; then they come round again as "the Younger". Every second one is a woman's. */
export const nameOf = (n: number, shift: number) => {
  const list = n % 2 ? HIS : HERS, k = n >> 1, again = Math.floor(k / list.length);
  return list[(k + shift) % list.length] + (again ? (again === 1 ? ' the Younger' : ` the ${again + 1}th`) : '');
};
export const animalOf = (roll: number) => ANIMALS[Math.floor(roll * ANIMALS.length)];

/** Adventurers: emberfolk like the hero, with goals of their own. Names and tempers from the thread that builds them. `likes` weighs what each would rather do. */
export type Temper = 'hurried' | 'careful' | 'competitive' | 'kind' | 'curious' | 'wise' | 'new' | 'solitary' | 'sociable' | 'daring' | 'gentle' | 'steady';
export const BOTS: [string, Temper][] = [['Wren', 'hurried'], ['Tobin', 'careful'], ['Hazel', 'competitive'], ['Bram', 'kind'], ['Juniper', 'curious'], ['Alder', 'wise'],
  ['Pip', 'new'], ['Marlow', 'solitary'], ['Clover', 'sociable'], ['Rook', 'daring'], ['Linnet', 'gentle'], ['Fen', 'steady']];
export const LIKES: Record<Temper, { hunt: number; guard: number; seek: number; stand: number; walk: number }> = {
  hurried: { hunt: 2, guard: 1, seek: 1, stand: 1, walk: 3 }, careful: { hunt: 1, guard: 3, seek: 2, stand: 2, walk: 1 }, competitive: { hunt: 5, guard: 1, seek: 1, stand: 3, walk: 1 },
  kind: { hunt: 1, guard: 3, seek: 5, stand: 4, walk: 1 }, curious: { hunt: 1, guard: 1, seek: 3, stand: 1, walk: 5 }, wise: { hunt: 1, guard: 2, seek: 3, stand: 5, walk: 2 },
  new: { hunt: 2, guard: 3, seek: 1, stand: 2, walk: 2 }, solitary: { hunt: 4, guard: 0, seek: 2, stand: 1, walk: 4 }, sociable: { hunt: 1, guard: 5, seek: 2, stand: 3, walk: 2 },
  daring: { hunt: 6, guard: 1, seek: 2, stand: 4, walk: 1 }, gentle: { hunt: 0, guard: 2, seek: 6, stand: 2, walk: 3 }, steady: { hunt: 2, guard: 4, seek: 2, stand: 5, walk: 1 },
};

/** What the leader of a hunting pack is called once people have a reason to name it. The reason is the first thing it did to them. */
export const LEADER = {
  bread: ['Crumbtooth', 'Old Hollow'], iron: ['Ironjaw', 'the Nailbiter'], medicine: ['Bittermouth', 'the Herb Thief'], cloth: ['Ragtail', 'Tatters'],
  glass: ['Glasseater', 'the Lantern Thief'], raid: ['Gatebreaker', 'Longshadow'], you: ['the One That Ran', 'Limper'],
} as const;
