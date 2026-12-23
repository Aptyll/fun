"""The sound of every ordinary enemy. Each is made of one material, so it can be known with closed eyes:

  Rustling    dry leaves and twigs         Nightbloom  plucked strings and petals
  Scrapjaw    tin, lids and a hollow pipe  Prismsnail  a wet finger on glass
  Drumlin     hand drums                   Geodling    knocking stones, crystal inside
  Floeguard   creaking ice                 Dunedelver  sand and a shaker
  Padcroak    bubbles and a wooden frog    Galewing    clockwork and canvas
  Ruinbound   millstones and kettledrums   Lampwright  matches, lamp gas and a hand bell

None of them has a voice. Footsteps are enemy.step.<name>, because the mix treats them apart (src/audio/mix.ts). A warning (warn.*) grows until the moment the blow lands: its length is that of the attack's warning in
src/enemies, so change both together. src/audio/foes.ts says when each one plays.
"""
import numpy as np

from kit import SR, air, band, bell, bend, crackle, cut, fade, high, late, low, mix, room, skip, src, thump, tilt
from kit import swell as _swell
from recipes import A4, A5, A6, B5, D5, D6, D7, E5, E6, FS5, FS6, sound


# ---------------------------------------------------------------- tools
def swell(x, peak=.85):
    """Like kit.swell, but audible from the start: the player should hear at once that something has begun."""
    return .3 * x * np.minimum(1, 6 * np.linspace(1, 0, len(x))) + .7 * _swell(x, peak)


def quicken(seconds, n, grain, power=.6, rise=1.2):
    """`n` grains that come faster and louder until `seconds`. grain(i, k): k runs from 0 to 1."""
    return mix(*[late(seconds * (i / n) ** power, (.42 + .58 * (i / n) ** rise) * grain(i, i / n)) for i in range(n)])


def slow(seconds, n, grain, power=1.7):
    """The other way round: grains that come ever slower and softer."""
    return mix(*[late(seconds * (i / n) ** power, (1 - .7 * i / n) * grain(i, i / n)) for i in range(n)])


def glide(x, seconds, start, end, power=1.0):
    """Plays `x` for `seconds` while its pitch slides between two semitone offsets."""
    n = int(seconds * SR)
    at = np.cumsum(2 ** ((start + (end - start) * np.linspace(0, 1, n) ** power) / 12))
    y = np.interp(at, np.arange(len(x)), x, right=0)
    y[-960:] *= fade(960)
    return y


def held(inst, note, seconds):
    """The steady middle of a ringing note, levelled, so it can be held."""
    x = bell(inst, note, seconds + .4)[int(.08 * SR):]
    e = np.sqrt(np.convolve(x ** 2, np.ones(4800) / 4800, 'same')) + 1e-4
    y = (x / e)[:int(seconds * SR)].copy()
    y[:2400] *= np.linspace(0, 1, 2400)
    y[-1440:] *= fade(1440)
    return y / np.abs(y).max()


def shiver(x, start, end, depth=.7):
    """Makes a sound tremble, from `start` to `end` times a second."""
    t = np.linspace(0, 1, len(x))
    turn = np.cumsum(start + (end - start) * t) / SR
    return x * (1 - depth * .5 * (1 + np.cos(2 * np.pi * turn)))


def grow(x, seconds): return swell(cut(np.pad(x, (0, max(0, int(seconds * SR) - len(x)))), seconds), .93)


# ---------------------------------------------------------------- Rustling: dry leaves and twigs, light and quick
def leaves(k, seconds, pitch=0): return cut(bend(skip(src('step-leaves'), .04 + .07 * (k % 5)), pitch), seconds)
def twig(k): return cut(bend(skip(src('step-twigs'), [.0, .38, .0, .38][k % 4]), [0, 3, 5, -2][k % 4]), .09)


@sound('enemy.rustling.wake', 2, -24, spread=.08, most=2, gap=.08)
def _(k): return mix(shiver(leaves(k, .5, 2), 16, 26), *[late(t, .8 * twig(i + k)) for i, t in enumerate((.02, .13, .2))])


@sound('warn.rustling.leap', 2, -20, spread=.03, most=2)
def _(k): return mix(quicken(.6, 15, lambda i, f: low(leaves(i + k, .09, 3 * f - 4), 9000)), quicken(.6, 7, lambda i, f: 1.1 * bend(twig(i + k), -5 + 4 * f)), .2 * grow(air(.62, 900, 3200, 201 + k), .62))


@sound('enemy.rustling.leap', 2, -24, spread=.07, most=2)
def _(k): return mix(.7 * bend(src(['swish-blade', 'swipe-cloth'][k]), 2), .7 * leaves(k + 2, .3, 4), .4 * air(.34, 900, 2600, 203 + k))


@sound('enemy.rustling.land', 2, -24, spread=.08, most=2)
def _(k): return mix(.8 * leaves(k, .22, -3), .3 * thump(190, 90, .06), .5 * twig(k + 1))


@sound('enemy.rustling.hit', 3, -26, spread=.1, most=2, gap=.08)
def _(k): return mix(twig(k), late(.035, .8 * twig(k + 1)), late(.02, .5 * leaves(k + 1, .16, 3)))


@sound('enemy.rustling.end', 2, -23, spread=.06, most=2, gap=.08)
def _(k):  # a last gust, then the leaves come down one by one
    return mix(.7 * air(.5, 700, 2200, 205 + k), .8 * leaves(k, .6), late(.25, slow(.8, 11, lambda i, f: .6 * leaves(i + k, .06, -4 * f))))


@sound('enemy.step.rustling', 3, -39, spread=.1, most=1, gap=.19)
def _(k): return leaves(k + 1, .07, 3)


# ---------------------------------------------------------------- Scrapjaw: tin and lids, with a pipe for a throat
def tin(k, seconds=.3): return cut(bend(skip(src(['pot-clang', 'can-drop', 'bin-lid'][k % 3]), [.05, 0, .0][k % 3]), [2, -5, 3][k % 3]), seconds)


@sound('enemy.scrapjaw.wake', 1, -22, spread=.04, most=2)
def _(k):  # lids settle, then the boiler catches: chuff, chuff, chuff
    chuff = lambda i: low(high(cut(bend(src('blow-puff'), -7 + i), .16), 200), 2600)
    return room(mix(.8 * tin(2, .5), late(.17, .5 * tin(1)), *[late(.42 + .13 * i, (.6 + .2 * i) * chuff(i)) for i in range(4)], late(.8, .5 * tin(0, .3))), .1)


@sound('warn.scrapjaw.bite', 2, -20, spread=.02, most=2)
def _(k):  # a rusty hinge, cranked open tooth by tooth
    tooth = lambda i, f: cut(bend(src('can-drop'), 1 + 7 * f), .05)
    return mix(quicken(.6, 10, tooth, .75), .55 * grow(glide(skip(src('door-creak'), .2 + .1 * k), .62, -2, 6), .62))


@sound('enemy.scrapjaw.bite', 2, -19, spread=.05, most=2)
def _(k): return room(mix(tin(2, .4), .7 * cut(bend(skip(src('trap-snap'), .17), -4 - k), .3), .6 * tin(k, .25), .25 * thump(150, 60, .12)), .1)


@sound('warn.scrapjaw.mortar', 2, -17, spread=.02, most=2)
def _(k):  # a pipe filling up: the note climbs as the space runs out, and the lid starts to dance
    n = int(.95 * SR)
    t = np.linspace(0, 1, n)
    turn = np.cumsum(260 * 2 ** (1.5 * t ** 1.4)) / SR
    pipe = sum(np.sin(2 * np.pi * turn * h) / h ** .9 for h in (1, 3, 5, 7)) * (.75 + .25 * np.sin(2 * np.pi * 13 * t * (1 + t)))
    lid = quicken(.92, 13, lambda i, f: cut(bend(src('pot_lid-set'), 4 + (i + k) % 3), .05), .55)
    return mix(.6 * swell(pipe / 1.8, .96), .30 * swell(air(.95, 500, 1500, 211 + k), .96), .6 * lid)


@sound('enemy.scrapjaw.fire', 2, -18, spread=.04, most=2, gap=.05)
def _(k):  # thoonk
    return room(mix(1.0 * bend(src('pop-mouth'), -10 - k), .7 * thump(260, 85, .13), .5 * low(high(cut(bend(src('blow-puff'), -4), .3), 250), 3000), .25 * tin(k, .2)), .16)


@sound('enemy.scrapjaw.shell', 2, -21, spread=.06, most=3, gap=.06)
def _(k):  # the shell bursts into mist: a wet pop and a long breath
    return room(mix(.8 * bend(src('water-plop'), -3 + k), .6 * bend(src('pop-bubble'), -7), .5 * low(late(.03, air(.8, 1700, 500, 213 + k)), 4200), .4 * thump(170, 80, .09)), .1)


@sound('enemy.scrapjaw.hit', 3, -26, spread=.06, most=2, gap=.08)
def _(k): return mix(cut(tilt(tin(k), 3), .2), late(.05, .4 * tin(k + 1, .1)))


@sound('enemy.scrapjaw.end', 1, -20, spread=.04, most=2, gap=.1)
def _(k):  # everything falls off at once, and one lid spins to rest
    spin = quicken(.75, 20, lambda i, f: (1.25 - f) * cut(bend(src('pot_lid-set'), 3 + 2 * f), .05), .62, 0)
    return room(mix(tin(0, .7), late(.08, .8 * tin(2, .5)), late(.19, .7 * tin(1, .4)), late(.31, .6 * tin(0, .4)), late(.45, .8 * spin)), .12)


@sound('enemy.step.scrapjaw', 3, -31, spread=.06, most=2, gap=.16)
def _(k): return mix(.7 * low(tin(k, .16), 2600), .4 * thump(120, 65, .06))


# ---------------------------------------------------------------- Ruinbound: millstones grinding, with a kettledrum in its chest
def grind(seconds, start, end, seed):
    """One millstone turning on another: a low rasp that catches once in every turn."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    rasp = low(high(np.random.default_rng(seed).normal(size=n), 90), 1500) * (.4 + .6 * np.repeat(np.random.default_rng(seed + 1).uniform(0, 1, int(seconds * 70) + 1), SR // 70 + 1)[:n])
    turn = np.cumsum(np.linspace(start, end, n)) / SR
    y = rasp * (.35 + .65 * np.abs(np.sin(np.pi * turn)) ** 1.5)
    y[:480] *= np.linspace(0, 1, 480)
    return y / np.abs(y).max()


def kettle(pitch=0, seconds=.6): return cut(high(bend(src('timpani-hit'), pitch), 55), seconds)
def slab(k, pitch=0, seconds=.4): return cut(high(bend(src('break-rock'), pitch - k), 90), seconds)


@sound('enemy.ruinbound.wake', 1, -20, spread=.03, most=1)
def _(k):  # a heap of stone stands up, block by block
    return room(mix(.7 * swell(grind(1.3, 3, 7, 401), .6), *[late(t, g * slab(i % 3, -6 + 2 * i, .35)) for i, (t, g) in enumerate(((.1, .5), (.45, .6), (.75, .8), (1.05, 1)))], late(1.1, .8 * kettle(-3))), .16)


@sound('warn.ruinbound.slam', 1, -18, spread=.01, most=2)
def _(k):  # stone hauled upward over a drum roll: slow at first, then all at once
    return room(mix(.75 * swell(grind(1.25, 5, 17, 403), .96), quicken(1.23, 15, lambda i, f: .8 * kettle(-6 + 11 * f, .2), .6)), .08)


@sound('warn.ruinbound.sweep', 1, -18, spread=.01, most=2)
def _(k):  # dragged round in one long scrape, without a drum
    return mix(.9 * swell(bend(grind(1.4, 9, 26, 405), 7)[:int(.95 * SR)], .96), .5 * swell(air(.95, 200, 900, 406), .97))


@sound('warn.ruinbound.ridge', 1, -18, spread=.01, most=2)
def _(k):  # rubble shaken loose, and three calls of the drum
    return room(mix(*[late(t, g * kettle(p, .4)) for t, g, p in ((0, .8, -5), (.42, .9, -2), (.8, 1, 2))], .8 * swell(crackle(1.15, 90, 400, 2200, 407)[:int(1.15 * SR)][::-1], .97)), .1)


@sound('enemy.ruinbound.slam', 2, -13.5, spread=.03, most=2)
def _(k):  # the blow, then its chest falls open and the drum inside keeps ringing: strike now
    return room(mix(.4 * thump(115, 38, .34), 1.3 * slab(k, -7, .8), .9 * kettle(-7 - k, .9), .4 * crackle(.9, 50, 400, 2600, 409 + k), late(.32, .5 * kettle(4, .5)), late(.62, .35 * kettle(4, .5))), .2)


@sound('enemy.ruinbound.sweep', 1, -18, spread=.04, most=2)
def _(k): return mix(.9 * bend(skip(src('whoosh_big-thump'), .02), -2), .6 * cut(grind(.5, 14, 6, 411), .45))


@sound('enemy.ruinbound.open', 1, -15, spread=.02, most=1)
def _(k):  # knocked off balance: a tumble, and a drum that wobbles
    return room(mix(slab(0, -4, .6), late(.14, .8 * slab(1, 0, .4)), late(.26, .6 * slab(2, 3, .3)), late(.1, .8 * glide(src('timpani-hit'), .9, 3, -5))), .16)


@sound('enemy.ruinbound.hit', 3, -24, spread=.05, most=2, gap=.08)
def _(k): return mix(.8 * slab(k, -3 + 2 * k, .14), .5 * kettle(-2 + k, .14))


@sound('enemy.ruinbound.end', 1, -16, spread=.02, most=1, gap=.1)
def _(k):  # it comes apart, and the last block rolls to a stop
    return room(mix(*[late(.12 * i ** 1.15, (1 - .1 * i) * slab(i % 3, -7 + i, .5)) for i in range(7)], .8 * kettle(-9, 1.0), late(.5, .7 * slow(1.1, 9, lambda i, f: kettle(-1 - 5 * f, .12)))), .2)


@sound('enemy.step.ruinbound', 3, -28, spread=.05, most=2, gap=.2)
def _(k): return mix(.6 * low(slab(k, -8, .22), 1400), .7 * kettle(-9 + k, .18), .2 * cut(grind(.2, 6, 4, 413 + k), .18))


# ---------------------------------------------------------------- Lampwright: matches, lamp gas and a small hand bell
def scratch(k, pitch=0, seconds=.16): return cut(bend(src(['match-strike', 'match-light'][k % 2]), pitch), seconds)
def ting(note, seconds=.5): return bell('hand_bell', note, seconds)


@sound('enemy.lampwright.wake', 1, -23, spread=.02, most=2)
def _(k):  # tick, tick, and the gas catches
    return room(mix(.8 * scratch(0, 2, .14), late(.24, .8 * scratch(0, 3, .14)), late(.48, .9 * cut(bend(src('gas_stove-ignite'), 1), .6)), late(.55, .4 * ting(D6, .7)), late(.68, .3 * ting(A6, .6))), .14)


@sound('warn.lampwright.toss', 1, -18, spread=.01, most=2)
def _(k):  # a bell shaken faster and faster over a rising flame
    return mix(quicken(.69, 9, lambda i, f: .7 * ting(int(A5 + 7 * f), .16), .72), .55 * swell(air(.7, 700, 3200, 421), .97), .4 * scratch(0, 4, .3))


@sound('enemy.lampwright.toss', 3, -22, spread=.03, most=3, gap=.05)
def _(k): return mix(.7 * cut(bend(src('fire-whoosh'), 7 + k), .3), .5 * ting([D6, E6, FS6][k], .3), .4 * scratch(1, 5, .1))


@sound('enemy.lampwright.spark', 3, -22, spread=.05, most=3, gap=.05)
def _(k): return room(mix(.7 * scratch(1, 3 - k, .25), .5 * ting([A5, B5, D6][k], .35), .35 * thump(210, 100, .06), .4 * crackle(.35, 22, 2200, 7000, 423 + k)), .1)


@sound('warn.lampwright.flash', 1, -18, spread=.01, most=2)
def _(k):  # the gas is turned right up: a hiss that climbs to a whistle, no bell
    n = int(.8 * SR)
    turn = np.cumsum(420 * 2 ** (1.9 * np.linspace(0, 1, n) ** 1.6)) / SR
    return mix(.85 * swell(high(air(.8, 900, 5200, 427), 500), .97), .32 * swell(np.sin(2 * np.pi * turn) + .3 * np.sin(6 * np.pi * turn), .97), .4 * cut(bend(src('gas_stove-ignite'), 4), .3))


@sound('enemy.lampwright.flash', 1, -17, spread=.03, most=2)
def _(k): return room(mix(.9 * bend(src('fire-whoosh'), 1), .3 * thump(180, 70, .14), .5 * ting(D6, .8), late(.03, .4 * ting(A6, .7))), .2)


@sound('enemy.lampwright.dark', 2, -18, spread=.02, most=1)
def _(k):  # its light goes out: a puff, and the bell drops. The others can be hurt now.
    return room(mix(.9 * cut(high(src('blow-puff'), 200), .3), .6 * ting(A5, .4), late(.12, .6 * ting([D5, E5][k], .7)), .3 * cut(src('water-sizzle'), .4)), .14)


@sound('enemy.lampwright.hit', 3, -25, spread=.05, most=2, gap=.08)
def _(k): return mix(.5 * ting([B5, D6, A5][k], .18), .6 * cut(bend(src('tick-metal'), -3 + k), .06), .4 * canvas_(k))


@sound('enemy.lampwright.end', 1, -20, spread=.02, most=2, gap=.1)
def _(k):  # a lantern set down for good, and one last clear note
    return room(mix(.8 * cut(high(src('blow-puff'), 200), .35), slow(.6, 7, lambda i, f: .5 * ting(int(A6 - 12 * f), .2)), late(.55, .6 * ting(D6, 1.1)), late(.1, .5 * canvas_(1))), .2)


@sound('enemy.step.lampwright', 3, -34, spread=.06, most=2, gap=.16)
def _(k): return mix(.6 * cut(bend(src('tap-knuckle'), -2 + k), .06), .25 * ting([D6, E6, D6][k], .08))


def canvas_(k): return cut(bend(src('cloth-rustle'), 1 + k), .16)


# ---------------------------------------------------------------- Drumlin: a creature made of drums
DRUMS = ['conga-open', 'bongo-low', 'bongo-high', 'darbuka-hit']


def drum(i, pitch=0, seconds=.25): return cut(bend(high(src(DRUMS[i]), 90), pitch), seconds)


@sound('enemy.drumlin.wake', 1, -23, spread=.04, most=2)
def _(k): return room(mix(*[late(t, g * drum(d, p, .35)) for t, d, p, g in ((0, 1, 0, .7), (.13, 1, 0, .5), (.26, 2, 0, .8), (.52, 3, 0, 1))]), .1)


@sound('warn.drumlin.roll', 1, -19, spread=.02, most=2)
def _(k):  # a drum roll, climbing
    return room(quicken(.84, 19, lambda i, f: drum(1 + i % 2, -3 + 7 * f, .12), .68), .08)


@sound('enemy.drumlin.roll', 1, -21, spread=.03, most=2)
def _(k):  # rolling over the ground: round and hollow, about nine turns a second
    beat = mix(*[late(i / 18, (1 if i % 2 else .6) * drum(0 if i % 2 else 1, -4 + (i % 4), .12)) for i in range(18)])
    return mix(beat, .35 * cut(low(skip(src('skateboard-roll'), 1.2), 1600), 1.05))


@sound('enemy.drumlin.crash', 1, -17, spread=.04, most=2)
def _(k):  # stopped short, then three dizzy taps
    return room(mix(1.0 * cut(high(src('frame_drum-deep'), 70), .5), .6 * drum(3, -5), .2 * thump(130, 60, .14), *[late(.5 + .3 * i, (.5 - .1 * i) * glide(high(src('bongo-high'), 90), .3, 2 - 2 * i, -3 - 2 * i)) for i in range(3)]), .12)


@sound('enemy.drumlin.hit', 3, -25, spread=.06, most=2, gap=.08)
def _(k): return mix(drum([3, 2, 1][k], [-2, 2, 4][k], .18), late(.06, .4 * drum(2, 5, .1)))


@sound('enemy.drumlin.end', 1, -20, spread=.04, most=2, gap=.1)
def _(k):  # the whole set tumbles down the stairs
    return room(mix(*[late(.09 * i ** 1.12, (1 - .07 * i) * drum(d, p, .3)) for i, (d, p) in enumerate(((3, 0), (2, 3), (2, 0), (1, 2), (1, -1), (0, 5), (0, 2), (0, -2)))]), .14)


@sound('enemy.step.drumlin', 3, -36, spread=.08, most=2, gap=.2)
def _(k): return drum(2, 4 + k, .06)


# ---------------------------------------------------------------- Floeguard: a slow shelf of ice
def ice(k, seconds, pitch=0): return cut(bend(skip(src('ice-crack'), [.05, .3, .0][k % 3]), pitch), seconds)


def groan(seconds, start, end, seed):
    """Deep ice under load: a low glassy note that slips in small jerks."""
    jerk = np.repeat(np.random.default_rng(seed).uniform(.55, 1, int(seconds * 24) + 1), SR // 24)[:int(seconds * SR)]
    return glide(np.tile(held('wine_glass', 57, 1.6), 2), seconds, start, end) * low(jerk, 60)


@sound('enemy.floeguard.wake', 1, -22, spread=.03, most=2)
def _(k): return room(mix(.7 * swell(groan(.9, -9, -5, 221), .5), .7 * ice(0, .4, -5), late(.55, .6 * ice(1, .4, -3))), .16)


@sound('warn.floeguard.smash', 1, -19, spread=.02, most=2)
def _(k):  # a long, slow creak, with cracks running ahead of it
    return room(mix(.8 * swell(groan(1.04, -8, 4, 222), .96), quicken(1.0, 9, lambda i, f: .7 * ice(i, .09, -4 + 6 * f), .6)), .08)


@sound('warn.floeguard.shove', 1, -20, spread=.02, most=2)
def _(k):  # the shield scrapes forward
    return mix(.9 * grow(band(glide(skip(src('ice_skate-glide'), 1.9), .55, 2, 9), 500, 7000), .55), .4 * swell(groan(.55, 4, 9, 223), .95))


@sound('enemy.floeguard.smash', 1, -15, spread=.03, most=2)
def _(k): return room(mix(.35 * thump(125, 42, .26), 1.3 * ice(0, .5, -6), .8 * ice(1, .5, -2), .6 * cut(high(src('break-glass'), 700), .5), .3 * crackle(.6, 30, 1800, 6000, 224)), .18)


@sound('enemy.floeguard.shove', 1, -19, spread=.04, most=2)
def _(k): return mix(.7 * bend(skip(src('whoosh_fast-heavy'), .045), -2), .7 * cut(high(bend(src('ice-cubes'), -4), 300), .3), .25 * thump(150, 70, .1))


@sound('enemy.floeguard.block', 3, -18, spread=.04, most=2, gap=.05)
def _(k):  # turned aside: a hard bright ring that no other blow makes
    return room(mix(.8 * bend(src('tick-glass'), [7, 9, 5][k]), .6 * bend(skip(src('glass-tap'), .1), [5, 3, 7][k]), .35 * cut(bend(src('ice-cubes'), 4), .2)), .2)


@sound('enemy.floeguard.open', 1, -18, spread=.03, most=1)
def _(k): return room(mix(.8 * cut(high(src('break-glass'), 500), .8), ice(0, .6), late(.2, .5 * bend(src('ice-cubes'), -3)), .5 * thump(180, 80, .1)), .16)


@sound('enemy.floeguard.hit', 3, -25, spread=.06, most=2, gap=.08)
def _(k): return mix(ice(k, .16, [0, 3, -2][k]), .6 * cut(bend(src('ice-cubes'), k), .15))


@sound('enemy.floeguard.end', 1, -20, spread=.03, most=2, gap=.1)
def _(k): return room(mix(ice(0, .7, -4), .8 * cut(high(src('break-glass'), 400), .9), *[late(.18 + .14 * i, (.7 - .1 * i) * bend(src('ice-cubes'), -4 + 2 * i)) for i in range(5)]), .2)


@sound('enemy.step.floeguard', 3, -30, spread=.05, most=2, gap=.16)
def _(k): return mix(.8 * bend(src('step-snow'), -5 - k), .4 * ice(k, .1, -4), .4 * thump(110, 60, .07))


# ---------------------------------------------------------------- Padcroak: bubbles, and the ridged wooden frog of a percussion box
def croak(seconds, start, end, rate=34):
    """A stick drawn over a hollow wooden frog's back."""
    n = int(seconds * rate)
    return mix(*[late(seconds * (i / n) ** .9, np.sin(np.pi * (i + 1) / (n + 1)) ** .5 * cut(bend(src('note-wood_block'), start + (end - start) * i / n), .05)) for i in range(n)])


def bubble(k, pitch=0): return bend(src(['drip-bloop', 'drip-bubble', 'drip-plink', 'water-drop'][k % 4]), pitch)


@sound('enemy.padcroak.wake', 2, -23, spread=.05, most=2)
def _(k): return mix(.8 * croak(.16, -14, -10), late(.24, croak(.24, -13, -7)), late(.5, .6 * bubble(k)))


@sound('warn.padcroak.tongue', 1, -19, spread=.02, most=2)
def _(k):  # the pouch fills: gulp after gulp, higher and faster
    return mix(quicken(.94, 13, lambda i, f: bubble(i % 3, -7 + 15 * f), .66), .25 * grow(low(glide(src('straw-bubbles'), .95, -2, 8), 2500), .95))


@sound('enemy.padcroak.tongue', 1, -21, spread=.05, most=2)
def _(k): return mix(.8 * skip(bend(src('whip-swish'), 2), .08), .7 * glide(src('jump-spring'), .3, 3, 14), .4 * bubble(0, 5))


@sound('enemy.padcroak.catch', 1, -18, spread=.03, most=1)
def _(k): return mix(bend(src('pop-mouth'), -3), .7 * cut(src('step-mud'), .25), late(.07, .6 * bubble(0, -5)))


@sound('enemy.padcroak.stuck', 1, -24, spread=.03, most=1)
def _(k):  # stretched out and embarrassed: a slack spring
    return mix(*[late(.36 * i, (.9 - .2 * i) * glide(src('jump-spring'), .4, 2 - i, -3 - i)) for i in range(4)])


@sound('warn.padcroak.flop', 1, -19, spread=.02, most=2)
def _(k): return mix(quicken(.7, 26, lambda i, f: cut(bend(src('note-wood_block'), -16 + 9 * f), .05), .8), .3 * grow(air(.72, 400, 1300, 231), .72))


@sound('enemy.padcroak.flop', 1, -16, spread=.04, most=2)
def _(k): return room(mix(.7 * high(src('splash-big'), 120), .8 * src('hit-slap'), .3 * thump(140, 52, .2), late(.16, .4 * bubble(0, -4))), .1)


@sound('enemy.padcroak.hit', 3, -25, spread=.07, most=2, gap=.08)
def _(k): return mix(bubble(k, [-3, 2, -4][k]), .6 * cut(high(src('step-puddle'), 300), .12), .4 * croak(.07, -8, -5))


@sound('enemy.padcroak.end', 1, -20, spread=.04, most=2, gap=.1)
def _(k): return room(mix(.9 * src('splash-plunge'), .6 * high(src('splash-small'), 150), late(.3, slow(.8, 8, lambda i, f: .8 * bubble(i, 4 - 12 * f)))), .1)


@sound('enemy.step.padcroak', 3, -33, spread=.08, most=2, gap=.16)
def _(k): return mix(.6 * cut(src('step-puddle'), .12), .7 * bubble(k, -6))


# ---------------------------------------------------------------- Nightbloom: a small string box wrapped in petals
def pluck(note, seconds=.4): return mix(.8 * bell('pizzicato', note, seconds), .4 * bell('harp', note, seconds))
def petals(k, seconds=.2): return cut(high(bend(skip(src('cloth-rustle'), .1 + .12 * k), 2), 900), seconds)


@sound('enemy.nightbloom.wake', 1, -24, spread=.02, most=2)
def _(k): return room(mix(*[late(.12 * i, pluck(n)) for i, n in enumerate((D5, B5, A5))], .4 * petals(0)), .2)


@sound('warn.nightbloom.open', 1, -20, spread=.01, most=2)
def _(k):  # petals part one after another up a hurried run
    run = (D5, E5, FS5, A5, B5, D6, E6, FS6, A6, B5 + 12)
    return room(mix(quicken(.83, 10, lambda i, f: pluck(run[i], .3), .72), quicken(.83, 6, lambda i, f: .4 * petals(i % 3, .12))), .1)


@sound('warn.nightbloom.ring', 1, -21, spread=.01, most=2)
def _(k):  # sparks gather: two notes trembling against each other
    return mix(quicken(.59, 13, lambda i, f: .8 * bell('music_box', (E6, FS6)[i % 2], .16), .85), .3 * grow(air(.6, 2500, 7000, 241), .6))


@sound('enemy.nightbloom.ring', 2, -21, spread=.02, most=3)
def _(k): return room(mix(.6 * air(.7, 1600, 600, 242 + k), .5 * bell('harp', (A4, D5)[k], .9), .35 * bell('music_box', (A5, D6)[k], .8)), .22)


@sound('warn.nightbloom.snap', 1, -20, spread=.01, most=2)
def _(k):  # the same run coming back down, tighter and tighter
    run = (A6, FS6, E6, D6, B5, A5, FS5, E5, D5, B5 - 12, A4)
    return mix(quicken(.83, 11, lambda i, f: bell('pizzicato', run[i], .2), .62), .4 * grow(shiver(petals(0, .5), 14, 14), .84))


@sound('enemy.nightbloom.snap', 1, -18, spread=.03, most=2)
def _(k): return room(mix(.7 * src('book-shut'), .6 * cut(bend(src('cloth-flag'), 3)[int(.2 * SR):], .3), .5 * bell('pizzicato', A4 - 12, .4), .4 * thump(170, 80, .09)), .1)


@sound('enemy.nightbloom.shut', 3, -23, spread=.05, most=2, gap=.05)
def _(k): return mix(.8 * low(bend(src('punch-body'), 2 + k), 1500), .6 * petals(k, .12), .3 * bell('pizzicato', D5 - 12, .12))


@sound('enemy.nightbloom.hit', 3, -25, spread=.03, most=2, gap=.08)
def _(k): return mix(.8 * bell('pizzicato', (FS6, D6, B5)[k], .25), .6 * petals(k, .15))


@sound('enemy.nightbloom.end', 1, -21, spread=.02, most=2, gap=.1)
def _(k): return room(mix(slow(.95, 9, lambda i, f: pluck((A6, FS6, D6, B5, A5, FS5, D5, A4, D5 - 12)[i], .7), 1.5), .5 * shiver(cut(high(bend(src('cloth-rustle'), -2), 700), .7), 18, 8)), .28)


# ---------------------------------------------------------------- Prismsnail: a wet finger round the rim of a glass
def rim(note, seconds): return held('wine_glass', note, seconds)


@sound('enemy.prismsnail.wake', 1, -24, spread=.01, most=2)
def _(k): return room(mix(.5 * swell(rim(D5, .9), .5), late(.3, .4 * swell(rim(A5, .7), .4)), .4 * src('glass-set')), .22)


@sound('warn.prismsnail.beam', 1, -20, spread=.01, most=2)
def _(k):  # the rim sings higher and higher as it takes aim
    return mix(.8 * swell(shiver(glide(np.tile(rim(D5, 1.8), 3), 1.24, -5, 12, 1.3), 7, 16, .5), .97), .3 * swell(glide(np.tile(rim(A5, 1.8), 3), 1.24, -5, 12, 1.3), .97), .5 * src('glass-tap'))


@sound('enemy.prismsnail.beam', 1, -21, spread=.01, most=1)
def _(k):  # held for as long as the light turns
    chord = mix(.6 * rim(D6, 2.2), .5 * shiver(rim(A5, 2.2), 9, 9, .5), .25 * shiver(rim(FS6, 2.2), 5, 5, .8), .25 * air(2.4, 4200, 3000, 251)[:int(2.2 * SR)])
    return mix(chord, .6 * cut(bell('crotales', D7, .5), .5))


@sound('warn.prismsnail.flash', 1, -20, spread=.01, most=2)
def _(k): return mix(quicken(.83, 16, lambda i, f: .8 * bend(src('tock-glass'), 12 * f - 4), .72), .5 * swell(glide(np.tile(rim(A5, 1.4), 2), .84, 0, 7), .96))


@sound('enemy.prismsnail.flash', 1, -17, spread=.02, most=2)
def _(k): return room(mix(.6 * cut(high(src('break-glass'), 600), .7), *[late(.02 * i, .4 * bell('crotales', n, .7)) for i, n in enumerate((D7, A6, FS6))], .5 * thump(220, 90, .12), .4 * air(.4, 2500, 700, 252)), .24)


@sound('enemy.prismsnail.tired', 1, -25, spread=.01, most=2)
def _(k): return mix(.7 * glide(np.tile(rim(D5, 1.6), 2), 1.1, 5, -9) * np.linspace(1, .3, int(1.1 * SR)), late(.85, .5 * bubble(1, -3)))


@sound('enemy.prismsnail.hit', 3, -26, spread=.03, most=2, gap=.08)
def _(k): return mix(.8 * cut(bend(src('tick-glass'), [-5, -2, -7][k]), .35), .4 * bubble(k, 2))


@sound('enemy.prismsnail.end', 1, -21, spread=.02, most=2, gap=.1)
def _(k): return room(mix(.6 * cut(high(src('break-glass'), 500), .9), slow(.9, 9, lambda i, f: .7 * bend(src('tick-glass'), 6 - 12 * f)), .4 * glide(rim(D5, 1.4), .8, 0, -7)), .26)


# ---------------------------------------------------------------- Geodling: knocking stones, with crystal inside
def stone(k, pitch=0, seconds=.14): return cut(bend(src(['land-concrete', 'step-stone', 'step-pebbles'][k % 3]), pitch), seconds)
def crystal(note, seconds=.5): return mix(.6 * bell('celesta', note, seconds), .4 * bell('crotales', note + 12, seconds))


@sound('enemy.geodling.wake', 1, -22, spread=.04, most=2)
def _(k): return room(mix(stone(0, -4), late(.16, stone(1, -2)), late(.29, stone(0, 0)), .5 * cut(high(src('break-rock'), 300), .3), late(.4, .25 * crystal(A5))), .12)


@sound('warn.geodling.stomp', 1, -19, spread=.02, most=2)
def _(k):  # tok, tok, tok-tok-toktok: two stones knocked together, with the light between them ringing louder
    return room(mix(quicken(.79, 11, lambda i, f: stone(i % 2, -3 + 4 * f, .11), .68), quicken(.79, 5, lambda i, f: .5 * bell('celesta', (D5, A5)[i % 2] + 12, .3), .7)), .08)


@sound('enemy.geodling.stomp', 2, -15, spread=.04, most=2)
def _(k): return room(mix(.38 * thump(135, 46, .24), 2 * cut(high(bend(src('break-rock'), -k), 170), .6), .8 * stone(0, -6), .5 * crackle(.6, 34, 700, 3400, 261 + k)), .16)


@sound('enemy.geodling.split', 1, -17, spread=.03, most=2)
def _(k):  # it opens like an egg, and the inside sings
    return room(mix(2 * cut(high(bend(src('break-rock'), 3), 250), .5), .8 * stone(0, 3), *[late(.06 + .05 * i, .45 * crystal(n, .8)) for i, n in enumerate((D6, FS6, A6))], late(.35, .7 * stone(1, 2)), late(.44, .7 * stone(1, 4))), .22)


@sound('warn.geodling.lunge', 1, -17, spread=.03, most=2)
def _(k): return mix(quicken(.54, 11, lambda i, f: stone(1, 4 + 5 * f, .06), .8), .3 * grow(crackle(.55, 40, 1500, 5000, 262)[::-1], .54))


@sound('enemy.geodling.lunge', 2, -24, spread=.06, most=2)
def _(k): return mix(.6 * bend(src('swish-soft'), -4 - k), .7 * cut(skip(src('step-gravel'), .02 * k), .2), .4 * stone(1, 2))


@sound('enemy.geodling.seek', 1, -26, spread=.01, most=2, gap=.3)
def _(k): return room(mix(*[late(.13 * i, .5 * crystal(n, .5)) for i, n in enumerate((A5, D6, A5, D6))]), .25)


@sound('enemy.geodling.close', 1, -17, spread=.02, most=1)
def _(k): return room(mix(stone(0, 0), .8 * bend(src('hit-wood'), 5), .5 * thump(210, 90, .09), late(.03, .5 * crystal(D6, 1.0)), late(.03, .35 * crystal(A5, 1.0))), .2)


@sound('enemy.geodling.hit', 3, -25, spread=.05, most=2, gap=.08)
def _(k): return mix(stone(k, [2, 4, 0][k], .1), .25 * bell('celesta', (D6, A5, FS5)[k], .2))


@sound('enemy.geodling.end', 1, -21, spread=.03, most=2, gap=.1)
def _(k): return room(mix(slow(.7, 9, lambda i, f: stone(i, 3 - 6 * f, .12)), late(.05, .4 * crystal(A5, .8)), late(.15, .4 * crystal(D5, 1.0)), .5 * crackle(.6, 30, 900, 4000, 263)), .18)


@sound('enemy.step.geodling', 3, -33, spread=.07, most=2, gap=.2)
def _(k): return stone(k, -2, .09)


# ---------------------------------------------------------------- Dunedelver: sand that runs, and the shaker inside it
def sand(seconds, lo, hi, seed):
    """Dry grains running: noise that is never quite even."""
    r = np.random.default_rng(seed)
    n = int(seconds * SR)
    rough = np.abs(low(r.normal(size=n), 45))
    return (lambda y: y / np.abs(y).max())(band(r.normal(size=n), lo, hi) * (.3 + rough / rough.max()))


def shake(k, pitch=0): return cut(bend(src(['shaker-tick', 'cabasa-hit'][k % 2]), pitch), .12)


@sound('enemy.dunedelver.wake', 1, -23, spread=.04, most=2)
def _(k): return mix(.8 * swell(sand(.8, 600, 4500, 271), .3), *[late(.1 + .1 * i, .6 * shake(i)) for i in range(4)], .3 * thump(110, 55, .2))


@sound('enemy.dunedelver.tunnel', 4, -23, spread=.06, most=4, gap=.1, near=11)
def _(k):  # one stroke of digging; the game repeats it where the mound is
    return mix(.9 * swell(sand(.42, 350, 2600, 272 + k), .4), .2 * thump(105, 60, .1), .3 * late(.1, shake(1, -7)))


@sound('warn.dunedelver.burst', 1, -19, spread=.02, most=2)
def _(k):  # the mound stops and trembles: a rattle straight up to the leap
    return mix(quicken(.74, 22, lambda i, f: shake(i, -4 + 9 * f), .75), .5 * swell(sand(.75, 900, 6500, 277), .97), .35 * swell(shiver(thump(95, 80, .75)[:int(.75 * SR)], 14, 24), .97))


@sound('enemy.dunedelver.burst', 1, -16, spread=.03, most=2)
def _(k): return mix(.32 * thump(140, 48, .24), .9 * cut(sand(.9, 300, 6000, 278), .7), .5 * bend(skip(src('whoosh_fast-heavy'), .045), -3), .5 * shake(1, -5))


@sound('enemy.dunedelver.shake', 1, -25, spread=.03, most=2)
def _(k): return mix(*[late(.13 * i, (1 - .07 * i) * mix(shake(i % 2, 2), .4 * sand(.1, 1800, 8000, 280 + i))) for i in range(10)])


@sound('enemy.dunedelver.dive', 1, -22, spread=.04, most=2)
def _(k): return mix(.9 * glide(sand(1.2, 500, 5000, 291), .5, 7, -12), .4 * late(.2, thump(150, 60, .12)))


@sound('enemy.dunedelver.hit', 3, -25, spread=.07, most=2, gap=.08)
def _(k): return mix(shake(k, -2 + 2 * k), .6 * cut(sand(.2, 700, 5000, 292 + k), .15))


@sound('enemy.dunedelver.end', 1, -21, spread=.03, most=2, gap=.1)
def _(k):  # it runs out like an hourglass
    y = sand(1.3, 700, 5500, 295)
    return mix(.9 * y * fade(len(y), 1.2), slow(1.0, 10, lambda i, f: .8 * shake(i, 2 - 8 * f)), .3 * thump(130, 60, .14))


# ---------------------------------------------------------------- Galewing: a wound-up toy with canvas wings
def cog(k, pitch=0): return cut(bend(src(['clock-tick', 'tick-metal', 'tick-switch'][k % 3]), pitch), .05)
def canvas(pitch=0, seconds=.3): return cut(bend(skip(src('cloth-flag'), .23), pitch), seconds)


@sound('enemy.galewing.wake', 1, -23, spread=.03, most=2)
def _(k): return mix(*[late(.07 * i, .7 * cog(i % 2, 3)) for i in range(7)], late(.5, canvas(2)), late(.72, .8 * canvas(4)))


@sound('warn.galewing.gust', 1, -17, spread=.01, most=2)
def _(k):  # the key is wound: click by click, tighter and higher, while the canvas fills
    return mix(quicken(.84, 20, lambda i, f: mix(cog(1, 7 * f - 3), .7 * bell('music_box', int(D6 + 12 * f), .06)), .7), .45 * swell(air(.85, 350, 1100, 301), .97), late(.02, .4 * canvas(0)))


@sound('enemy.galewing.gust', 1, -18, spread=.03, most=2)
def _(k): return mix(.7 * canvas(-4, .5), .8 * air(.9, 1100, 350, 302), .6 * bend(skip(src('whoosh_big-gust'), .42), -1))


@sound('warn.galewing.swoop', 1, -16.5, spread=.01, most=2)
def _(k):  # a falling whistle with fast wingbeats: it is coming down, not blowing
    n = int(.9 * SR)
    turn = np.cumsum(1500 * 2 ** (-1.5 * np.linspace(0, 1, n) ** 1.3)) / SR
    pipe = np.sin(2 * np.pi * turn) + .2 * np.sin(4 * np.pi * turn)
    return mix(.35 * swell(pipe, .96), .3 * swell(air(.92, 2600, 900, 303), .97), quicken(.88, 9, lambda i, f: .8 * canvas(3 + 3 * f, .1), .8))


@sound('enemy.galewing.swoop', 1, -19, spread=.04, most=2)
def _(k): return mix(.8 * bend(skip(src('whoosh_fast-heavy'), .045), 1), .7 * canvas(-2, .4), .5 * air(.55, 1500, 500, 304))


@sound('enemy.galewing.down', 1, -21, spread=.01, most=2)
def _(k):  # the spring runs out: every tick later and lower. This is the moment to strike.
    return mix(slow(1.8, 19, lambda i, f: mix(cog(1, 5 - 12 * f), .6 * bell('music_box', int(A5 - 12 * f), .12)), 1.75), .4 * canvas(-5, .4))


@sound('enemy.galewing.hit', 3, -25, spread=.05, most=2, gap=.08)
def _(k): return mix(.8 * cog(1, 2 * k), late(.03, .6 * cog(2, k)), .7 * canvas(5 + k, .12))


@sound('enemy.galewing.end', 1, -20, spread=.02, most=2, gap=.1)
def _(k):  # twang goes the mainspring, and cogs roll away
    return room(mix(.6 * glide(src('jump-spring'), .6, 9, -4), .7 * canvas(-3, .5), late(.1, slow(.9, 14, lambda i, f: cog(i, 8 - 6 * f))), late(.12, .35 * bell('music_box', D6, .6))), .12)


@sound('enemy.step.galewing', 3, -32, spread=.06, most=2, gap=.12)
def _(k): return low(canvas(-2 + k, .2), 3500)
