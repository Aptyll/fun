"""The Thirsty Heron, Moonwater's boss: a brass watering can on legs, with water inside.

Its sign is the water gong: a brass bowl that is struck and dipped, so its note bends. Around it: sloshing, a hollow can, quill feathers.
The Padcroak has the bubbles and the Snuffer the copper, so neither is used here.
A warning grows until its blow lands, so its length is that of the move's `BLOW` in src/boss/heron/poses.ts, or SURGE in tuning.ts. src/boss/sounds.ts plays them.
"""
import numpy as np

from foes import glide, grow, quicken, shiver, swell
from kit import SR, air, bell, bend, cut, high, late, low, mix, room, skip, src, thump
from snuffer import even
from recipes import A4, A5, BIG, D5, D6, E5, FS5, sound


def bowl(note, seconds, start=0, end=0, power=1.0):
    """The water gong: rings an octave under `note` and slides between two offsets as it goes under or comes up."""
    ring = np.concatenate([bend(src('note-singing_bowl'), note - 69), np.zeros(SR)])
    return glide(ring / np.abs(ring).max(), seconds, start, end, power)


def can(k=0, seconds=.5): return mix(cut(bend(src('saucepan-hit'), -4 + k), seconds), .35 * cut(bend(src('hit-metal'), -9 + k), .2))
def slosh(seconds, seed=0, name='water-pour'): return cut(even(high(skip(src(name), .2 + .3 * seed), 220)), seconds)
def quill(k=0): return cut(high(bend(src('wings-flap'), -5 + k), 160), .4)


# ---------------------------------------------------------------- warnings
@sound('warn.heron.stab', 2, -20, spread=.02, most=1, **BIG)
def _(k):  # the neck draws back, ring over ring, then one high note hangs
    return mix(quicken(.6, 6, lambda i, f: .8 * can(4 + 9 * f + k, .1), .8), late(.3, .8 * grow(bowl(D6 + 2 * k, .56, -4, 3), .56)))


@sound('warn.heron.beat', 1, -20, most=1, **BIG)
def _(k):  # wings go up: quills fan open, feathers draw air
    return mix(quicken(.95, 12, lambda i, f: cut(bend(src('page-turn'), -4 + 8 * f), .13), .7), .7 * grow(air(1.05, 260, 1300, 501), 1.05), .4 * grow(quill(-3), .4))


@sound('warn.heron.jet', 1, -19, most=1, **BIG)
def _(k):  # pressure: water forced up a pipe, its note climbing an octave
    pipe = shiver(bowl(A4, 1.0, 0, 12, 1.4), 9, 24, .5)
    return mix(grow(pipe, 1.0), .7 * grow(glide(even(high(src('stream-brook')[:3 * SR], 300)), 1.0, -5, 9), 1.0))


@sound('warn.heron.fly', 1, -21, most=1, **BIG)
def _(k): return mix(.9 * quill(-2), late(.3, quill(0)), late(.52, .9 * quill(3)), .5 * grow(air(.75, 300, 900, 502), .75))  # it gathers itself in three beats


@sound('warn.heron.dive', 1, -19, most=1, gap=.3, **BIG)
def _(k):  # something large comes down: a falling whistle over a sinking gong
    n = SR
    turn = np.cumsum(1500 * 2 ** (-1.4 * np.linspace(0, 1, n) ** 1.5)) / SR
    whistle = np.sin(2 * np.pi * turn) + .2 * np.sin(4 * np.pi * turn)
    return mix(.5 * grow(whistle, 1.0), .7 * grow(bowl(D5, 1.0, 5, -7), 1.0), .5 * grow(air(1.0, 2400, 700, 503), 1.0))


@sound('warn.heron.pour', 1, -22, most=1, **BIG)
def _(k): return mix(late(.05, .7 * can(-3)), .8 * grow(slosh(.72, 1), .72), .4 * bowl(A4, .7, 0, -5))  # the can tips


@sound('warn.heron.surge', 1, -18, most=1, **BIG)
def _(k):  # the long one: four strokes on the gong, each higher, faster, with the whole court trembling under them
    strokes = [late(t, g * bowl(n, 2.3 - t, 0, 1.5)) for t, g, n in ((0, .5, D5), (.75, .6, E5), (1.35, .8, FS5), (1.8, 1, A5))]
    return cut(mix(*strokes, .6 * grow(shiver(even(low(src('stream-river')[:3 * SR], 2600))[:int(2.3 * SR)], 4, 17, .8), 2.3)), 2.32)


@sound('warn.heron.drink', 1, -22, most=1, **BIG)
def _(k): return mix(.7 * grow(glide(src('drain-gurgle'), .8, -6, 0), .8), .5 * grow(bowl(FS5, .8, 0, -7), .8))  # its bill goes under


# ---------------------------------------------------------------- blows
@sound('boss.heron.stab', 3, -16, spread=.04, most=2, **BIG)
def _(k): return room(mix(.35 * thump(170, 70, .14), .8 * can(5 + 2 * k, .3), .8 * high(src('splash-small'), 200), .4 * cut(src('hit-metal'), .2)), .15)


@sound('boss.heron.beat', 2, -16, spread=.03, most=1, **BIG)
def _(k): return room(mix(bend(skip(src('whoosh_big-gust'), .3), -1 - k), .9 * quill(-6), .4 * cut(high(src('cloth-flag'), 200), .5), .3 * thump(130, 60, .2)), .15)


@sound('boss.heron.jet', 2, -16, spread=.02, most=1, **BIG)
def _(k):  # as long as the sweep
    n = 1.05
    return room(mix(cut(even(high(skip(src('hose-spray'), .2 + .4 * k), 250)), n), .6 * low(cut(even(src('faucet-run')), n), 3000), .4 * bowl(A5, .9, 2, -5)), .15)


@sound('boss.heron.fly', 1, -18, most=1, **BIG)
def _(k): return mix(quill(-7), late(.28, .8 * quill(-5)), late(.56, .5 * quill(-3)), .7 * high(src('splash-small'), 200), .5 * air(.8, 500, 1500, 504))


@sound('boss.heron.dive', 2, -13, spread=.03, most=1, **BIG)
def _(k): return room(mix(.4 * thump(120, 45, .35), src('splash-big') if k else src('splash-plunge'), .6 * can(-5), .4 * bowl(D5, 1.0, 0, -6)), .2)


@sound('boss.heron.stuck', 1, -13, most=1, **BIG)
def _(k):  # brass into stone, and it quivers like a thrown knife: the good moment
    return room(mix(.4 * thump(140, 50, .3), high(cut(src('break-rock'), .5), 200), .8 * can(2, .7), late(.05, .9 * shiver(bowl(D6, 1.3, 0, -1), 26, 12, .9))), .22)


@sound('boss.heron.free', 1, -19, most=1, **BIG)
def _(k): return room(mix(.7 * can(6, .4), .6 * cut(src('cork-pop'), .3), late(.05, .5 * bowl(D5, .7, -2, 5))), .15)


@sound('boss.heron.pour', 1, -17, most=1, **BIG)
def _(k): return room(mix(slosh(2.3, 0), .5 * cut(low(even(src('stream-river')), 1800), 2.3), .5 * bowl(A4, 1.8, 2, -8)), .15)


@sound('boss.heron.surge', 1, -13, most=1, **BIG)
def _(k):  # every drop in the court is struck at once
    return room(mix(.45 * thump(115, 42, .45), .9 * src('splash-big'), .7 * bowl(D5, 2.0, 0, -4), .6 * bowl(A5, 1.6, 0, -4), late(.06, .5 * high(src('splash-small'), 300))), .3)


@sound('boss.heron.drink', 1, -19, most=1, **BIG)
def _(k): return mix(*[late(t, .9 * cut(glide(src('drain-gurgle'), .5, -7 + i, -2 + i), .5)) for i, t in enumerate((0, .8, 1.6, 2.4, 3.2))], .3 * shiver(bowl(A4, 4.0, -5, 4), 2, 2, .8))  # five gulps, the can filling up


@sound('boss.heron.choke', 1, -15, most=1, **BIG)
def _(k): return room(mix(*[late(t, g * can(p, .35)) for t, g, p in ((0, 1, 0), (.13, .7, 4), (.24, .8, -2), (.4, .5, 2))], .8 * high(src('splash-small'), 200), .6 * bowl(D5, 1.0, 6, -6)), .2)


@sound('boss.heron.cough', 2, -20, spread=.04, most=1, **BIG)
def _(k): return mix(.8 * high(src('splash-small'), 250), .6 * can(3 + 3 * k, .25), .4 * bowl(A4, .4, 5, -3))


@sound('boss.heron.wave', 2, -23, spread=.02, most=2, **BIG)
def _(k): return mix(.7 * swell(cut(high(src('waves-pebbles')[SR * (1 + k):], 200), 1.3), .3), .3 * bowl(D5, 1.2, 0, -3))


@sound('boss.step.heron', 3, -24, spread=.05, most=2, gap=.08, **BIG)
def _(k): return mix(.7 * cut(high(src('step-puddle'), 200), .2), .5 * can(8 + 2 * k, .12), .2 * thump(140, 80, .08))


@sound('boss.heron.land', 1, -15, most=1, **BIG)
def _(k): return room(mix(.35 * thump(120, 48, .3), .9 * src('splash-big'), .6 * can(-4)), .2)


# ---------------------------------------------------------------- moods
@sound('boss.heron.wake', 1, -18, most=1, **BIG)
def _(k):  # an empty can stirs, water rolls round inside, the wings come open
    return room(mix(.6 * can(-5), late(.3, .7 * slosh(1.0, 1)), late(.35, .6 * grow(bowl(D5, 1.1, -7, 0), 1.1)), late(.9, .8 * quill(-4)), late(1.2, .8 * quill(-2))), .2)


@sound('boss.heron.phase', 1, -15, most=1, **BIG)
def _(k): return room(mix(.4 * thump(120, 45, .35), .9 * src('splash-plunge'), .7 * can(-6, .8), .8 * bowl(A4, 1.6, 7, -5)), .25)


@sound('boss.heron.calm', 1, -18, most=1, **BIG)
def _(k):  # the gong comes up out of the water and at last holds its note
    return room(mix(.7 * bowl(D5, 2.4, -7, 0, .5), late(.9, .4 * slosh(1.8, 0)), *[late(1.2 + .22 * i, .35 * bell('hand_bell', n, 2.4)) for i, n in enumerate((A4, D5, FS5, A5))]), .3)


@sound('boss.heron.fount', 1, -18, most=1, **BIG)
def _(k):  # water for everyone
    return room(mix(.6 * slosh(3.0, 0), .4 * cut(even(high(src('stream-brook'), 300)), 3.4), *[late(.25 + .2 * i, .4 * bell('hand_bell', n, 2.6)) for i, n in enumerate((D5, FS5, A5, D6))]), .3)


@sound('boss.heron.rest', 1, -23, most=1, **BIG)
def _(k): return room(mix(.6 * bowl(A4, 1.6, 0, -7), late(.5, .5 * quill(-5)), late(1.0, .5 * can(-6))), .2)
