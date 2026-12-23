// What adventurers say. Written by hand: no service writes any of it, and nothing here claims to be a real person.
// Clean and friendly, short enough to read in passing. `{word}` is filled from the facts given to social.tell(); a line whose word is missing is never picked.

export const TOPICS = ['greet', 'bye', 'idle', 'fight', 'won', 'elite', 'boss', 'loot', 'hurt', 'fell', 'helped', 'level', 'town', 'trade', 'weather', 'join', 'yes', 'no', 'leave', 'thanked', 'askedHow', 'askedWay', 'askedReal', 'unsure', 'waved'] as const;
export type Topic = (typeof TOPICS)[number];
export type Lines = Partial<Record<string, string[]>>;

/** Anyone may say these. A key such as `no:busy` is for that reason, and comes before the plain topic. */
export const COMMON: Lines = {
  greet: ['Hello there!', 'Good to see you.', 'Oh, a friendly face.', 'Well met.', 'Hey! Safe roads so far?', 'Hello again, little flame.', 'There you are. I wondered who made those footprints.', 'Good day to you.', 'Ah, company. I was starting to talk to the trees.', 'You look like you have seen some road.'],
  waved: ['Hello!', 'Hi, hi!', 'Hello to you too.', 'Good to see you!', 'Hey there!'],
  bye: ['Safe roads.', 'See you around.', 'Off I go. Take care of yourself.', 'Until next time.', 'I will be about.', 'Mind the edges out there.', 'Keep your flame up.', 'Right, the road won\'t walk itself.'],
  idle: ['Just resting my feet.', 'I should mend this strap.', 'What a view.', 'Did you hear that? No? Good.', 'One more minute, then I go.', 'My boots have opinions about this road.', 'I had a sandwich here somewhere.', 'Someone built all this once. Imagine that.', 'It is nice to stand still for a bit.', 'I keep humming the same tune. Sorry in advance.', 'I packed three lanterns and no socks.', 'The leaves never seem to run out.', 'I drew a map. It is mostly smudges.', 'Next time I bring a cushion.'],
  fight: ['Here they come!', 'Watch the sides!', 'I have this one.', 'Stay on your toes!', 'Mind the swing!', 'Not today!', 'Keep moving!', 'Over here, you rustbucket!', 'Two of them. Fine.', 'Step in, step out!'],
  won: ['Phew. All clear.', 'And stay down.', 'Good. Nobody got hurt.', 'That went better than I expected.', 'Everyone still has both arms? Good.', 'That was close. Let us never speak of it.', 'They felt lighter once the glare went out of them.', 'Quiet again. I like quiet.', 'Nicely done, me.'],
  elite: ['That one is different. Careful!', 'Oh, that is a big one.', 'See the glow? Give it room.', 'A tough one! Watch how it moves first.', 'I would not stand right in front of that.'],
  boss: ['Is the ground meant to shake like that?', 'I saw {boss} up ahead. I walked the other way.', 'They say {boss} can be freed, not just beaten.', 'Take your time with {boss}. Watch first, then strike.', 'Whoever faces {boss} has my respect.'],
  loot: ['Ooh, what is this?', 'Finders keepers. Well, finder.', 'Look at this! {item}!', '{item}. That will do nicely.', 'Shiny. Very shiny.', 'This was worth the walk.', 'I have no room for this and I am taking it anyway.', 'Would you look at that stitching.'],
  hurt: ['Ow. That will bruise.', 'I need a moment.', 'I am fine. Mostly.', 'Backing off for a bit!', 'That one had some weight behind it.', 'Somebody remind me to dodge.'],
  fell: ['I think I will lie here a while.', 'Down, but not done.', 'The sky looks nice from here.', 'A hand, please?', 'That did not go as planned.'],
  helped: ['Thank you. I mean it.', 'You came back for me. Thank you.', 'I owe you one.', 'I won\'t forget that.', 'Up again, thanks to you.', 'That was kind. Not everyone stops.'],
  thanked: ['Any time.', 'Happy to.', 'You would have done the same.', 'Of course!', 'Think nothing of it.', 'We look out for each other out here.'],
  level: ['I feel stronger. Level {level}!', 'Level {level}. My mother would be proud.', 'Something clicked just now. Level {level}.', 'Level {level}! And only a few new bruises.'],
  town: ['It is good to be back.', 'Is that soup I smell?', 'First a warm drink, then everything else.', 'I missed the noise.', 'My feet know the way to that bench.', 'I need the smith, a nap and a meal. Not in that order.', 'Every road is easier when it ends here.', 'Look at all these lights.', 'I always buy bread before I leave. You should too.', 'Somebody is baking. I can tell.', 'Listen to that. People! Everywhere!'],
  trade: ['Want to see what I found?', 'I have one or two things to spare.', 'Fair prices, I promise.', 'Take a look. No hurry.', 'If it suits you, it is yours for a few embers.'],
  weather: ['Smells like rain.', 'Fine weather for walking.', 'I felt a drop. Did you feel a drop?', 'The wind is turning.', 'What a sky.', 'Cold morning. Good boots help.', 'Fog again. Keep to the lamps.', 'You can hear the whole valley on a day like this.'],
  join: ['Mind if I walk with you for a while?', 'We fight well together. Shall we team up?', 'Room for one more in your party?', 'I was going that way too. Together?', 'Two lanterns are better than one. May I join you?'],
  yes: ['Yes! Lead the way.', 'I would like that.', 'Gladly. After you.', 'Let us go!', 'You had me at hello.', 'Good. I will watch your back.'],
  'yes:alone': ['Yes, please. It was getting lonely out here.', 'I was hoping somebody would ask.', 'Company! Yes. Absolutely yes.'],
  no: ['Not right now, but thank you for asking.', 'Another time, I promise.', 'I will pass this once. Safe roads!'],
  'no:busy': ['I have something to finish first. Ask me later?', 'Can\'t just now, I am in the middle of something.', 'I promised somebody I would be elsewhere. Sorry!'],
  'no:level': ['Our roads are too far apart just yet. Soon!', 'I would only slow one of us down. Ask me again in a while.', 'You and I are not ready for the same fights yet.'],
  'no:tired': ['I need to rest first. That last one hurt.', 'My legs say no. Give them a little while.', 'Let me catch my breath, then ask again.'],
  'no:mood': ['I feel like walking alone today. Nothing personal.', 'Today is a quiet day for me. Thank you, though.', 'I would rather wander a bit. Another day!'],
  'no:full': ['Your party looks full already. Next time!', 'You have plenty of company. I will wait my turn.'],
  leave: ['This is where I turn off. Thank you for the company.', 'I enjoyed this. See you on the road.', 'I should get going. Come find me again.'],
  'leave:busy': ['I have an errand waiting. It was a good walk!', 'Duty calls. Well, it whispers. Bye for now!'],
  'leave:tired': ['I am worn out. You go on, I will rest a while.', 'That is enough adventure for me today. Take care!'],
  'leave:mood': ['I will wander on my own for a bit. Thank you for this.', 'Time for a quiet stretch. See you soon!'],
  'leave:dismissed': ['Of course. It was a pleasure!', 'No hard feelings. Call me any time.', 'Off I go, then. That was fun!'],
  askedHow: ['Can\'t complain. My pack is heavy and the sun is out.', 'Better now that somebody asked. You?', 'Tired, happy, slightly singed.', 'Good! I haven\'t fallen off anything all day.', 'Well enough. The road was kind this morning.'],
  askedWay: ['Follow the road. It has not lied to me yet.', 'The portals always work, if you would rather not walk.', 'Keep the lamps on your side and you can\'t get lost.', 'Straight on, and mind the edge.'],
  askedReal: ['Me? The game plays me. No person at a keyboard here, but I am glad you stopped by.', 'I am one of the game\'s own adventurers. See the little lantern by my name? That is how you can tell.', 'No real person here, just me. The lantern by my name says so.'],
  unsure: ['Ha, maybe so.', 'I will have to think about that.', 'If you say so!', 'Hm. You might be right.', 'I only caught half of that, sorry. This hood.', 'That is a new one to me.', 'I am better with short words. Long day.'],
};

/** What each adventurer says in their own way. These come up about as often as the common ones. */
export const OWN: Record<string, Lines> = {
  wren: {
    greet: ['Hi! Can\'t stop long! Well, a bit!', 'Oh, hello! I am on chest number {chests}!', 'Quick hello! Quick wave! Quick everything!'], idle: ['Seven chests since breakfast. Or eight. I should write it down.', 'Was that lid always open?', 'Standing still makes my ears itch.'],
    loot: ['Another one! That is a good chest. All chests are good chests.', 'Click, creak, ta-da!'], bye: ['Off to the next lid!', 'Bye! Bye! Bye!'], 'no:busy': ['There is a chest over that hill. I can feel it. Later!'], town: ['In, soup, out. That is the plan.'], yes: ['Yes! But I walk fast!'],
  },
  tobin: {
    greet: ['Hello. Did you check behind you? I did.', 'Oh, good. It is only you.', 'Safe here. I looked twice.'], idle: ['One exit there, one there. Good.', 'I will just look round that corner again.', 'Nothing. Which is exactly what worries me.'],
    hurt: ['Time to go. I said it first.', 'Retreating! Proudly!'], won: ['Is it over? Count to ten first.'], elite: ['No. No, thank you. Behind me. Or I behind you.'], town: ['Walls. I do love walls.'], 'yes:mood': ['All right. I will take the back, and look at everything.'], fell: ['I knew it. I said so. Nobody listens.'],
  },
  hazel: {
    greet: ['There you are! What is your count today?', 'I am ahead of you, by the way. I think.', 'Ready to lose? In a friendly way?'], won: ['{count} today. Beat that.', 'That one counts double. I decided.', 'Mine! Well, mostly mine.'], idle: ['I should be out there. Someone is catching up.', 'I practised that swing all morning.'],
    thanked: ['I would have been faster, but you are welcome.'], fell: ['All right. Point to them.', 'Good fight. I lost that one fair and square.'], join: ['Team up? We can count together. I still want my own number.'], yes: ['Yes. And we keep score.'],
  },
  bram: {
    greet: ['Hello, small friend.', 'Good day. Are you hurt? No? Good.', 'Ah. Hello. Take a seat, if you like.'], idle: ['No hurry. The road will still be there.', 'I carried somebody\'s cart up the hill today. Good hill.', 'I like it when it is quiet.'], helped: ['Thank you. You are strong for your size.'],
    thanked: ['It was nothing. Really. Nothing at all.'], fight: ['Get behind me.', 'Leave the little ones alone.'], won: ['Is everyone all right?', 'Sit down a moment. Breathe.'], yes: ['Yes. I will carry the heavy things.'], town: ['I promised to fix a bench. Which bench was it?'],
  },
  juniper: {
    greet: ['Oh, that cloak! Turn round. Lovely.', 'Hello! Is that the deep red? It is!', 'You and I need to talk about those boots.'], loot: ['The colour on this!', 'It does not match anything I own. I love it.', '{item}! In this shade! Do you know how rare that is?'], idle: ['If I fold it this way, two more fit.', 'Teal and copper. Always teal and copper.', 'I have a cloak for every kind of weather, and one for no weather.'],
    trade: ['I only sell what I have two of. Or three.', 'This one would suit you. Trust me.'], town: ['The stalls! Hold my pack. No, don\'t, it is full.'],
  },
  alder: {
    greet: ['You again. The road is getting crowded.', 'Morning. Or evening. I stopped keeping track.', 'Hello. Mind the third stone, it is loose. It has been loose for years.'], idle: ['I have walked this road nine times. It was longer when I was young.', 'They called this a short cut. They are still walking it.', 'My knee says rain. My knee is usually lying.'],
    boss: ['{boss}? I have met worse. I have met my cousin.'], won: ['Hm. In my day they hit harder.'], town: ['Same bench. Same soup. Perfect.'], askedWay: ['Left, right, then ask somebody younger.', 'Every road goes somewhere. Most go up.'], level: ['Level {level}. Took me long enough.'],
  },
  pip: {
    greet: ['Hi! I am new! Are you new?', 'Wow, hello! Is that a real greatsword?', 'You look like you know things. Do you know things?'], idle: ['What does this lever do? Is it a lever?', 'I didn\'t know leaves came in this colour!', 'Can you eat those? I will not eat those.', 'This is the best day. Yesterday was also the best day.'],
    fight: ['Wait, what do I press? I mean, swing! What do I swing?', 'I am doing it! I am fighting!'], won: ['Did you see that? Did anybody see that?'], loot: ['For me? Really?'], town: ['There are so many windows!', 'Can I live here? Do I need to ask somebody?'], level: ['Level {level}! Is that a lot? It feels like a lot!'], elite: ['That one is SO big. Is that one normal?'], join: ['Can I come with you? I can carry things! Small things!'], fell: ['So that is what the ground looks like.'],
  },
  marlow: {
    greet: ['Hello.', 'Hm. Hello.', 'You walk quietly. Good.'], idle: ['...', 'Quiet spot.', 'Good light today.'], bye: ['Well. Goodbye.'], 'no:mood': ['I walk alone. But thank you. Truly.', 'No. It was good of you to ask.'], yes: ['All right.'], won: ['Done.'], town: ['Loud. But the soup is good.'], thanked: ['Mm. Welcome.'], askedHow: ['Fine.'], weather: ['Rain soon.'],
  },
  clover: {
    greet: ['Sit, sit! Tell me everything!', 'Oh, I hoped it would be you!', 'Hello, hello! Have you tried the new bench? It is by the fountain!'], idle: ['This is my third favourite bench.', 'I have been here since breakfast and I regret nothing.', 'You would not believe who walked by just now. Everyone! Everyone walked by!'], town: ['Home! Well, not home. But home!', 'I could name every cobble. I have named some.', 'The baker waved at me. We are practically family.'], bye: ['Come back and tell me how it went!'], weather: ['Perfect weather for sitting outside. It always is.'],
  },
  rook: {
    greet: ['Ha! You look like trouble. I like it.', 'I am about to do something silly. Watch!', 'Hello! What is the biggest thing you have seen today? Which way?'], fight: ['Only four? Come on, then!', 'Watch this!', 'Bigger! Send a bigger one!'], fell: ['Ha! Worth it.', 'Again! In a minute.', 'I nearly had it. I nearly had all of them.'], hurt: ['Is that all?', 'Ha, that tickled. No, it didn\'t.'], elite: ['Mine! That one is mine!'], boss: ['{boss}? I will be there by supper. Save me a seat.'], idle: ['I bet I could jump that gap. I have bet that before.'], yes: ['Yes! Somewhere dangerous, please.'], helped: ['Ha! My hero. Right, where did it go?'],
  },
  linnet: {
    greet: ['Hello. Softly, there is a deer behind you.', 'Good day. The birds told me someone was coming.', 'Hello, you. Look, the light is just right.'], idle: ['Three finches in that tree. Four, now.', 'If you wait, they come closer.', 'The moss is thicker on this side. It likes the shade.'], weather: ['The swallows are flying low. Rain before evening.', 'Listen. The wind has changed its mind.', 'What a soft sky today.'], won: ['Poor thing. It is free now.', 'The birds will come back in a moment.'], town: ['There is a nest above the inn. Please walk softly.'], 'no:mood': ['I promised a family of ducks I would stay. Another day?'],
  },
  fen: {
    greet: ['Hello! I have eleven minutes. Walk with me?', 'Good timing. I had you down for later.', 'Hello. Next stop, {next}.'], idle: ['Water, bread, rope, spare rope. Good.', 'If I leave now, I am there before dark.', 'The plan had a plan. Now it has a hole.'], town: ['Bread, whetstone, bed, gone by morning.', 'Two stops, then the east gate.'], 'no:busy': ['It is not in the plan. I can put you in for tomorrow?'], bye: ['Right on time. Goodbye!'], 'yes:mood': ['I have moved everything. Let us go.'], fell: ['This was not in the plan.'], askedWay: ['East road, second bend, then straight. I have a drawing.'],
  },
};

/** What a typed line is about. The first that fits decides. */
const HEARD: [RegExp, Topic][] = [
  [/\b(bots?|a\.?i\.?|robots?|npcs?|real|humans?|fake|computer)\b/i, 'askedReal'],
  [/\b(thanks?|thank you|thx|ty|cheers)\b/i, 'thanked'],
  [/\b(how are|how's it|how is it|hows it|you ok|you good|what's up|whats up|sup)\b/i, 'askedHow'],
  [/\b(where|which way|how do i get|lost|map|portal)\b/i, 'askedWay'],
  [/\b(bye|goodbye|later|see you|cya|good night|gn)\b/i, 'bye'],
  [/\b(hi|hello|hey|hiya|yo|good (morning|day|evening)|greetings|howdy)\b/i, 'greet'],
  [/\b(trade|sell|buy|shop)\b/i, 'trade'],
  [/\b(rain|weather|snow|fog|wind|sun|sunny|storm)\b/i, 'weather'],
  [/\b(boss|warden|heron|snuffer|harbourmaster|bellwether)\b/i, 'askedWay'],
  [/\b(loot|legendary|rare|drop|gear)\b/i, 'loot'],
];
export const about = (text: string): Topic => HEARD.find(([r]) => r.test(text))?.[1] ?? 'unsure';

export type Facts = Record<string, string | number | undefined>;
const words = (line: string) => [...line.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
const fill = (line: string, f: Facts) => line.replace(/\{(\w+)\}/g, (_, w: string) => String(f[w])).replace(/^./, (c) => c.toUpperCase());

/** Picks lines and remembers what was said lately, so that nobody sounds like a machine that repeats itself. */
export class Writer {
  private said: string[] = [];
  constructor(private random: () => number = Math.random) {}

  chance() { return this.random(); }

  /** What `id` says about a topic, or null when nobody wrote anything that fits. */
  line(id: string, topic: Topic, facts: Facts = {}): string | null {
    const fits = (l?: string[]) => (l ?? []).filter((s) => words(s).every((w) => facts[w] !== undefined && facts[w] !== ''));
    const own = OWN[id] ?? {}, reason = facts.reason ? `${topic}:${facts.reason}` : '';
    // the reason matters most: a "no" must be one the player can understand
    const mine = [...fits(own[reason])], any = fits(COMMON[reason]);
    const a = mine.length || any.length ? mine : fits(own[topic]), b = mine.length || any.length ? any : fits(COMMON[topic]);
    const [first, second] = this.random() < 0.6 ? [a, b] : [b, a], fresh = (l: string[]) => l.filter((s) => !this.said.includes(s));
    const from = [fresh(first), fresh(second)].find((l) => l.length) ?? [...a, ...b].sort((x, y) => this.said.lastIndexOf(x) - this.said.lastIndexOf(y)).slice(0, 1);
    if (!from.length) return null;
    const pick = from[Math.floor(this.random() * from.length)];
    this.said.push(pick);
    if (this.said.length > 70) this.said.shift();
    return fill(pick, facts);
  }
}
