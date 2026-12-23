// Everything the player can find and read, one entry a page of the book (src/ui/book.ts). docs/LORE.md says what the pieces add up to and how to write one.
// Never rename an id: saves remember which pages were found.

export interface Page {
  /** The map it lies on. */ map: string;
  title: string;
  /** Shown in the book while it is still out there: where to look, without giving it away. */ hint: string;
  /** Paragraphs. One that starts with '*' is what the finder sees, set apart from what is written. */ text: string[];
  /** Added once the people of the land's village are home again. */ later?: string[];
  /** Drawn beside the words: a name from src/lore/pictures.ts. */ picture?: 'hill';
}

export const PAGES = {
  'autumn/diary': {
    map: 'autumn', title: 'The keeper’s diary',
    hint: 'Someone kept watch by the lamp where you woke.',
    text: [
      'Nobody on the road tonight. Nobody last night either.',
      'He came himself to ask for the light. He had his good coat on and would not sit down. I gave him every lamp but this one, and told him its wick was spoiled. He looked at that flame for a long time. Then he let me have my lie.',
      'Found somebody in the grass this morning, nearly burnt out. There is enough here for two.',
    ],
  },
  'autumn/drawing': {
    map: 'autumn', title: 'A child’s drawing',
    hint: 'A house stands south of the pillars, with supper on the table.',
    picture: 'hill',
    text: [
      '*Crayon on brown paper, soft from folding, and a good deal older than its frame.',
      '*A black hill, with a yellow square in every house on it. High on the path, very small, somebody is coming down.',
      '*On the back, in a neat hand:',
      'He wants it where he can see it from bed.',
    ],
    later: ['*Someone has stood a new candle in the window beside it.'],
  },
  'autumn/letter': {
    map: 'autumn', title: 'A letter under a stone',
    hint: 'People waited in a line before the great gate in the west.',
    text: [
      'Corin,',
      'Posy is with us. She would not go without you, so her duck is staying here to wait.',
      'We knocked. The big one at the gate would not hear us. It only kept saying numbers. Now we are going back along the road, all of us holding one rope.',
      'Come after us. Somebody always leaves a light on.',
    ],
    later: ['*The bundles are gone, and so is the duck. On the stone where it stood, in chalk, in a large hand and a very small one: FOUND.'],
  },
  'autumn/stone': {
    map: 'autumn', title: 'The first stone',
    hint: 'The north path ends at a view, and at something older than the road.',
    text: [
      '*Cut deep, by someone who meant it to last:',
      'The Lamp Road begins here, where it was darkest.',
      '*Lower down are two letters side by side, an M and a T. Under them, scratched much later and not so straight:',
      'Is there enough?',
    ],
    later: ['*Somebody has answered in chalk: There was for us.'],
  },
  'autumn/heights': {
    map: 'autumn', title: 'Marks on a board',
    hint: 'Two children came back every summer to a place the wind never found.',
    text: [
      '*Two columns of knife cuts in an old doorpost, one cut for each summer. The M begins high. The T begins very low.',
      '*One summer is missing from both.',
      '*After it the T goes on, and beside every new cut somebody has scratched a tiny candle. By the last one he is taller than she is.',
    ],
  },
} satisfies Record<string, Page>;

export type PageId = keyof typeof PAGES;
export const PAGE: Record<PageId, Page> = PAGES;
export const isPage = (id: unknown): id is PageId => typeof id === 'string' && Object.hasOwn(PAGES, id);
