"""The sound of every ordinary enemy. Each has an instrument of its own, so it can be known with closed eyes:

  Rustling    marimba and twigs            Nightbloom  harp and plucked strings
  Scrapjaw    steel drum and tin lids      Prismsnail  a wet finger on glass
  Drumlin     hand drums                   Geodling    knocking stones and a celesta
  Floeguard   deep glass and creaking ice  Dunedelver  a double bass under the sand
  Padcroak    bubbles and a wooden frog    Galewing    a music box and canvas wings
  Ruinbound   timpani and wood blocks      Lampwright  felt piano and a low hand bell

None of them has a voice. Noah on the first version: "it sounds like static and very sharp". It was made of leaves, sand and showers of clicks, so:
the instrument carries the sound and noise only colours it, a warning is a few notes and a held tone, never a rattle, and `soft` keeps every take dark
and its beginning round. Small enemies walk silently.

Heavy footsteps are enemy.step.<name>, because the mix treats them apart (src/audio/mix.ts). A warning (warn.*) grows until the moment the blow lands: its
length is that of the attack's warning in src/enemies, so change both together. src/audio/foes.ts says when each one plays.
"""
import numpy as np

from kit import SR, air, band, bell, bend, cut, fade, high, late, low, mix, room, skip, src, thump
from kit import swell as _swell
from recipes import A4, A5, B5, D5, D6, E5, E6, FS5, FS6
from recipes import sound as _sound

A3, B3, D4, E4, FS4, G4, B4 = 57, 59, 62, 64, 66, 67, 71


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


def grow(x, seconds):
    """Grows until just before `seconds`. (Not with `cut`, which begins to fade halfway.)"""
    n = int(seconds * SR)
    return swell(np.pad(x, (0, max(0, n - len(x))))[:n], .93)


def loud(x):
    """A-weighted energy of `x` and its frequencies: what the ear makes of it."""
    f = np.fft.rfftfreq(len(x), 1 / SR)
    a = 12194 ** 2 * f ** 4 / ((f ** 2 + 20.6 ** 2) * np.sqrt((f ** 2 + 107.7 ** 2) * (f ** 2 + 737.9 ** 2)) * (f ** 2 + 12194 ** 2))
    return np.abs(np.fft.rfft(x) * a) ** 2, f


def soft(x, most=.11, top=.015, onset=.005):
    """Takes the edge off: nothing begins with a click, and only a small share of what is heard may lie above 3 kHz (`most`) and 6 kHz (`top`)."""
    y = np.asarray(x, float).copy()
    n = int(onset * SR)
    y[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    hz = 7000
    while hz > 700:
        z = low(y, hz)
        e, f = loud(z)
        if e[f > 3000].sum() <= most * e.sum() and e[f > 6000].sum() <= top * e.sum():
            return z
        hz *= .88
    return z


def sound(name, takes=1, level=-20, **play):
    """Like recipes.sound, but every take is softened."""
    return lambda fn: _sound(name, takes, level, **play)(lambda k: soft(fn(k)))


def tone(seconds, start, end, power=1.0, wave=(1, .32, .12, .05)):
    """A round, held tone that slides between two MIDI notes, with a little life in it. It carries a warning from its first moment."""
    n = int(seconds * SR)
    t = np.linspace(0, 1, n)
    note = start + (end - start) * t ** power + .12 * np.sin(2 * np.pi * 5.2 * t * seconds)
    turn = np.cumsum(440 * 2 ** ((note - 69) / 12)) / SR
    y = sum(a * np.sin(2 * np.pi * (h + 1) * turn) for h, a in enumerate(wave))
    y[:1200] *= np.linspace(0, 1, 1200)
    y[-1440:] *= fade(1440)
    return y / np.abs(y).max()


def steps(seconds, notes, inst, ring=.45, power=.75):
    """A few notes of one instrument that come faster and louder until `seconds`: the figure a warning is known by."""
    return quicken(seconds, len(notes), lambda i, f: bell(inst, notes[i], ring), power)


def hush(seconds, start, end, seed): return low(air(seconds, start, end, seed), 1500)


# ---------------------------------------------------------------- Rustling: marimba and twigs, light and quick
def twig(k): return low(cut(bend(skip(src('step-twigs'), [.0, .38][k % 2]), -3 + 2 * (k % 3)), .09), 3600)
def leaves(k, seconds, pitch=0): return low(high(cut(bend(skip(src('step-leaves'), .04 + .07 * (k % 5)), -7 + pitch), seconds), 200), 2000)
def bar(note, seconds=.4): return bell('marimba', note, seconds)


@sound('enemy.rustling.wake', 2, -25, spread=.03, most=2, gap=.08)
def _(k): return mix(bar(A4), late(.11, .8 * bar((D5, E5)[k])), .4 * twig(k), .4 * leaves(k, .3))


@sound('warn.rustling.leap', 2, -20, spread=.01, most=2)
def _(k): return mix(steps(.6, (A4, D5, E5, A5), 'marimba', .35), .3 * grow(tone(.6, 57, 69), .6), .25 * grow(hush(.6, 350, 900, 201 + k), .6))


@sound('enemy.rustling.leap', 2, -26, spread=.05, most=2)
def _(k): return mix(.6 * low(bend(src('swipe-cloth'), -4 - k), 1800), .5 * bar(D5 + 2 * k, .2), .3 * hush(.3, 400, 1000, 203 + k))


@sound('enemy.rustling.land', 2, -26, spread=.05, most=2)
def _(k): return mix(.5 * thump(170, 90, .07), .5 * leaves(k, .2), .5 * bar(A3, .2))


@sound('enemy.rustling.hit', 3, -27, spread=.04, most=2, gap=.9)
def _(k): return mix(bar((E5, D5, B4)[k], .2), .5 * twig(k))


@sound('enemy.rustling.end', 2, -23, spread=.02, most=2, gap=.1)
def _(k):  # three notes down, like the last leaves
    return room(mix(*[late(.13 * i, (1 - .2 * i) * bar(n, .5)) for i, n in enumerate(((A5, E5, D5, A4), (A5, FS5, D5, A4))[k])], .3 * hush(.7, 900, 350, 205 + k), .4 * twig(k)), .15)


# ---------------------------------------------------------------- Scrapjaw: a steel drum with a tin lid
def tin(k, seconds=.3): return low(cut(bend(skip(src(['pot-clang', 'can-drop', 'bin-lid'][k % 3]), [.05, 0, .0][k % 3]), [-3, -7, -3][k % 3]), seconds), 4000)
def pan(note, seconds=.4): return bell('steel_drum', note, seconds)


@sound('enemy.scrapjaw.wake', 1, -23, spread=.02, most=2)
def _(k):  # lids settle, then the boiler catches: chuff, chuff, chuff
    chuff = lambda i: low(high(cut(bend(src('blow-puff'), -9 + i), .16), 150), 1200)
    return room(mix(.7 * tin(2, .5), .5 * pan(D4), *[late(.32 + .15 * i, .6 * chuff(i)) for i in range(3)], late(.8, .6 * pan(A4))), .1)


@sound('warn.scrapjaw.bite', 2, -20, spread=.01, most=2)
def _(k):  # the jaw is cranked open: a creak under four rising notes
    return mix(steps(.6, (D4, FS4, A4, D5), 'steel_drum', .3), .45 * grow(low(glide(skip(src('door-creak'), .2 + .1 * k), .62, -10, -3), 1500), .62), .3 * grow(tone(.6, 50, 62), .6))


@sound('enemy.scrapjaw.bite', 2, -20, spread=.03, most=2)
def _(k): return room(mix(.5 * tin(2, .35), .5 * low(cut(bend(src('cupboard-shut'), -3 - k), .25), 1800), .8 * pan(D4, .35), .25 * thump(150, 60, .12)), .1)


@sound('warn.scrapjaw.mortar', 2, -19, spread=.01, most=2)
def _(k):  # a pipe filling up: the note climbs as the space runs out, and the lid begins to dance
    return mix(.8 * grow(tone(.95, 52, 71, 1.4, (1, 0, .3, 0, .1)), .95), quicken(.92, 5, lambda i, f: .6 * tin(0, .15), .6))


@sound('enemy.scrapjaw.fire', 2, -20, spread=.03, most=2, gap=.05)
def _(k):  # thoonk
    return room(mix(low(bend(src('pop-mouth'), -10 - k), 2000), .6 * thump(240, 85, .13), .25 * pan(A3, .3)), .14)


@sound('enemy.scrapjaw.shell', 2, -23, spread=.04, most=3, gap=.06)
def _(k):  # the shell bursts into mist: a wet pop and a long breath
    return room(mix(.8 * bend(src('water-plop'), -5 + k), .5 * bend(src('pop-bubble'), -9), .15 * late(.03, hush(.7, 900, 350, 213 + k)), .4 * pan((A4, FS4)[k], .3), .3 * thump(170, 80, .09)), .1)


@sound('enemy.scrapjaw.hit', 3, -27, spread=.04, most=2, gap=.9)
def _(k): return mix(.6 * tin(k, .2), .7 * pan((D5, A4, B4)[k], .25))


@sound('enemy.scrapjaw.end', 1, -21, spread=.02, most=2, gap=.1)
def _(k):  # everything falls off, piece by piece, and the last lid lies down
    return room(mix(.6 * tin(0, .7), *[late(t, g * mix(.7 * tin(j, .4), .9 * pan(n))) for t, g, j, n in ((.12, .8, 2, A4), (.3, .7, 1, FS4), (.52, .6, 2, D4))]), .12)


@sound('enemy.step.scrapjaw', 3, -34, spread=.05, most=2, gap=.6)
def _(k): return mix(.6 * low(tin(k, .14), 1200), .4 * thump(120, 65, .06))


# ---------------------------------------------------------------- Drumlin: a creature made of drums
DRUMS = ['conga-open', 'bongo-low', 'bongo-high', 'darbuka-hit']


def drum(i, pitch=0, seconds=.25): return low(cut(bend(high(src(DRUMS[i]), 80), pitch - 1), seconds), 4500)


@sound('enemy.drumlin.wake', 1, -24, spread=.03, most=2)
def _(k): return room(mix(*[late(t, g * drum(d, p, .35)) for t, d, p, g in ((0, 1, 0, .7), (.16, 1, 0, .5), (.32, 2, 0, .8))]), .1)


@sound('warn.drumlin.roll', 1, -20, spread=.01, most=2)
def _(k):  # a slow drum roll that gathers itself, over a hum
    return room(mix(quicken(.84, 8, lambda i, f: drum(i % 2, -3 + 7 * f, .2), .72), .35 * grow(tone(.84, 45, 57), .84)), .08)


@sound('enemy.drumlin.roll', 1, -23, spread=.02, most=2)
def _(k):  # rolling over the ground: round and hollow
    beat = mix(*[late(i / 9, (1 if i % 2 else .6) * drum(i % 2, -4 + (i % 4), .16)) for i in range(9)])
    return mix(beat, .3 * cut(low(skip(src('skateboard-roll'), 1.2), 500), 1.05))


@sound('enemy.drumlin.crash', 1, -19, spread=.03, most=2)
def _(k):  # stopped short, then three dizzy taps
    return room(mix(1.0 * cut(high(src('frame_drum-deep'), 70), .5), .5 * drum(3, -5), *[late(.5 + .3 * i, (.5 - .1 * i) * low(glide(high(src('bongo-high'), 90), .3, -2 * i, -5 - 2 * i), 2000)) for i in range(3)]), .12)


@sound('enemy.drumlin.hit', 3, -27, spread=.04, most=2, gap=.9)
def _(k): return drum([3, 2, 1][k], [-3, 0, 2][k], .2)


@sound('enemy.drumlin.end', 1, -21, spread=.03, most=2, gap=.1)
def _(k):  # the set tumbles down the stairs
    return room(mix(*[late(.13 * i ** 1.12, (1 - .1 * i) * drum(d, p, .3)) for i, (d, p) in enumerate(((2, 3), (2, 0), (1, 1), (0, 4), (0, 0)))]), .14)


# ---------------------------------------------------------------- Floeguard: a slow shelf of ice, deep glass that creaks
def ice(k, seconds, pitch=0): return low(cut(bend(skip(src('ice-crack'), [.05, .3, .0][k % 3]), pitch - 10), seconds), 2600)
def chime(note, seconds=1.0): return bell('vibraphone', note, seconds)


def groan(seconds, start, end):
    """Deep ice under load: a low glassy note."""
    return glide(np.tile(held('wine_glass', 57, 1.6), 3), seconds, start, end)


@sound('enemy.floeguard.wake', 1, -23, spread=.02, most=2)
def _(k): return room(mix(.7 * swell(groan(.9, -9, -5), .5), .7 * ice(0, .4), late(.5, .5 * chime(A3))), .16)


@sound('warn.floeguard.smash', 1, -20, spread=.01, most=2)
def _(k):  # a long, slow creak that rises, with three heavy cracks on the way
    return room(mix(.8 * grow(groan(1.04, -8, 4), 1.04), quicken(1.0, 4, lambda i, f: .7 * mix(ice(i, .3, 3 * f), .6 * chime((D4, E4, A4, B4)[i], .4)), .8)), .08)


@sound('warn.floeguard.shove', 1, -21, spread=.01, most=2)
def _(k):  # the shield slides forward: short, low, two notes
    return mix(.7 * grow(tone(.55, 50, 57, 1, (1, .5, .2)), .55), .5 * grow(groan(.55, 2, 7), .55), chime(D4, .4), late(.27, chime(A4, .3)))


@sound('enemy.floeguard.smash', 1, -17, spread=.02, most=2)
def _(k): return room(mix(.45 * thump(125, 45, .26), 1.0 * ice(0, .5), .5 * chime(D4 - 12, 1.0), .4 * chime(A3, .8)), .18)


@sound('enemy.floeguard.shove', 1, -21, spread=.03, most=2)
def _(k): return mix(.6 * low(bend(skip(src('whoosh_fast-heavy'), .045), -6), 1200), .5 * ice(1, .3), .3 * thump(150, 70, .1), .3 * chime(D4, .4))


@sound('enemy.floeguard.block', 3, -22, spread=.02, most=2, gap=.08)
def _(k):  # turned aside: a round chime that no other blow makes
    return room(mix(chime((A4, B4, FS4)[k], .7), .5 * chime((D5, E5, B4)[k], .6), .4 * thump(260, 150, .05)), .16)


@sound('enemy.floeguard.open', 1, -20, spread=.02, most=1)
def _(k): return room(mix(ice(0, .6, 3), *[late(.09 * i, .6 * chime(n, .9)) for i, n in enumerate((A4, FS4, D4))], .4 * thump(180, 80, .1)), .16)


@sound('enemy.floeguard.hit', 3, -26, spread=.04, most=2, gap=.9)
def _(k): return mix(.9 * ice(k, .2, [3, 6, 1][k]), .4 * chime((D4, E4, B3)[k], .25))


@sound('enemy.floeguard.end', 1, -21, spread=.02, most=2, gap=.1)
def _(k): return room(mix(.8 * ice(0, .7), late(.25, .5 * ice(1, .5)), *[late(.16 * i, (.8 - .1 * i) * chime(n, 1.0)) for i, n in enumerate((D5, B4, A4, FS4, D4))]), .2)


@sound('enemy.step.floeguard', 3, -32, spread=.04, most=2, gap=.6)
def _(k): return mix(.7 * low(bend(src('step-snow'), -9 - k), 900), .5 * thump(110, 60, .07))


# ---------------------------------------------------------------- Padcroak: bubbles, and the ridged wooden frog of a percussion box
def croak(seconds, start, end, rate=20):
    """A stick drawn slowly over a hollow wooden frog's back."""
    n = int(seconds * rate)
    return mix(*[late(seconds * (i / n) ** .9, np.sin(np.pi * (i + 1) / (n + 1)) ** .5 * low(cut(bend(src('note-wood_block'), start + (end - start) * i / n), .09), 3500)) for i in range(n)])


def bubble(k, pitch=0): return bend(src(['drip-bloop', 'drip-bubble', 'drip-plink', 'water-drop'][k % 4]), pitch - 4)


@sound('enemy.padcroak.wake', 2, -24, spread=.04, most=2)
def _(k): return mix(.8 * croak(.3, -20, -15), late(.36, .7 * bubble(k)))


@sound('warn.padcroak.tongue', 1, -20, spread=.01, most=2)
def _(k):  # the pouch fills: gulp after gulp, higher and faster
    return mix(quicken(.94, 7, lambda i, f: bubble(i % 2, -7 + 13 * f), .72), .4 * grow(tone(.95, 48, 64, 1.2, (1, .2)), .95))


@sound('enemy.padcroak.tongue', 1, -23, spread=.03, most=2)
def _(k): return mix(.7 * tone(.26, 55, 74, 1, (1, .2)), .4 * low(src('swish-soft'), 1500), .4 * bubble(0, 5))


@sound('enemy.padcroak.catch', 1, -20, spread=.02, most=1)
def _(k): return mix(low(bend(src('pop-mouth'), -6), 2000), late(.07, .7 * bubble(0, -5)))


@sound('enemy.padcroak.stuck', 1, -25, spread=.02, most=1)
def _(k):  # stretched out and embarrassed: a slack spring
    return mix(*[late(.36 * i, (.9 - .2 * i) * tone(.3, 62 - 2 * i, 54 - 2 * i, 1, (1, .3))) for i in range(4)])


@sound('warn.padcroak.flop', 1, -20, spread=.01, most=2)
def _(k): return mix(croak(.7, -24, -12, 13) * np.linspace(.5, 1.1, len(croak(.7, -24, -12, 13))), .45 * grow(tone(.71, 45, 60, 1, (1, .2)), .71))


@sound('enemy.padcroak.flop', 1, -18, spread=.03, most=2)
def _(k): return room(mix(.6 * low(high(bend(src('splash-big'), -6), 120), 1400), .5 * thump(150, 55, .2), late(.16, .5 * bubble(0, -4))), .1)


@sound('enemy.padcroak.hit', 3, -26, spread=.05, most=2, gap=.9)
def _(k): return mix(bubble(k, [-3, 2, -4][k]), .3 * croak(.1, -14, -12))


@sound('enemy.padcroak.end', 1, -21, spread=.03, most=2, gap=.1)
def _(k): return room(mix(.5 * low(bend(src('splash-plunge'), -5), 1400), late(.15, slow(.9, 6, lambda i, f: .8 * bubble(i % 2, 4 - 12 * f)))), .1)


@sound('enemy.step.padcroak', 3, -34, spread=.06, most=2, gap=.6)
def _(k): return .7 * bubble(k, -7)


# ---------------------------------------------------------------- Nightbloom: a small harp wrapped in petals
def pluck(note, seconds=.5): return mix(.5 * bell('pizzicato', note, seconds), .7 * bell('harp', note, seconds))


@sound('enemy.nightbloom.wake', 1, -24, spread=.01, most=2)
def _(k): return room(mix(*[late(.13 * i, pluck(n)) for i, n in enumerate((D5, B4, A4))]), .2)


@sound('warn.nightbloom.open', 1, -20, spread=.0, most=2)
def _(k):  # petals part one after another up a hurried run
    return room(mix(steps(.83, (A3, D4, FS4, A4, D5, FS5), 'harp', .6, .8), .3 * grow(tone(.83, 57, 62, 1, (1, .15)), .83)), .1)


@sound('warn.nightbloom.ring', 1, -22, spread=.0, most=2)
def _(k):  # two notes swaying against each other, stronger and stronger
    return mix(quicken(.59, 6, lambda i, f: bell('harp', (E5, FS5)[i % 2], .3), .9), .3 * grow(tone(.59, 64, 66, 1, (1, .1)), .59))


@sound('enemy.nightbloom.ring', 2, -22, spread=.01, most=3)
def _(k): return room(mix(.3 * hush(.7, 900, 350, 242 + k), .8 * bell('harp', (A4, D5)[k], 1.0), .6 * bell('harp', (D4, A4)[k], 1.0)), .2)


@sound('warn.nightbloom.snap', 1, -20, spread=.0, most=2)
def _(k):  # the same run coming back down
    return mix(steps(.83, (FS5, D5, A4, FS4, D4, A3), 'pizzicato', .4, .8), steps(.83, (FS5, D5, A4, FS4, D4, A3), 'harp', .4, .8), .35 * grow(tone(.83, 62, 50, 1, (1, .3)), .83))


@sound('enemy.nightbloom.snap', 1, -20, spread=.02, most=2)
def _(k): return room(mix(.6 * low(src('book-shut'), 1500), .7 * bell('pizzicato', A3, .4), .5 * bell('harp', D4 - 12, .6), .3 * thump(170, 80, .09)), .1)


@sound('enemy.nightbloom.shut', 3, -25, spread=.03, most=2, gap=.08)
def _(k): return mix(.6 * low(bend(src('punch-body'), k), 900), .6 * bell('pizzicato', (D4, E4, B3)[k], .2))


@sound('enemy.nightbloom.hit', 3, -26, spread=.02, most=2, gap=.9)
def _(k): return bell('pizzicato', (FS5, D5, B4)[k], .3)


@sound('enemy.nightbloom.end', 1, -22, spread=.01, most=2, gap=.1)
def _(k): return room(slow(1.0, 7, lambda i, f: pluck((FS5, D5, B4, A4, FS4, D4, A3)[i], .9), 1.4), .26)


# ---------------------------------------------------------------- Prismsnail: a wet finger round the rim of a glass
def rim(note, seconds): return np.tile(held('wine_glass', note, 1.6), 3)[:int(seconds * SR)]


@sound('enemy.prismsnail.wake', 1, -25, spread=.01, most=2)
def _(k): return room(mix(.6 * swell(rim(D4, .9), .5), late(.3, .5 * swell(rim(A4, .7), .4))), .2)


@sound('warn.prismsnail.beam', 1, -20, spread=.0, most=2)
def _(k):  # the rim sings higher and higher as it takes aim
    return mix(.8 * grow(glide(rim(A4, 3.5), 1.24, -9, 5, 1.3), 1.24), .4 * grow(glide(rim(A4, 3.5), 1.24, -14, 0, 1.3), 1.24))


@sound('enemy.prismsnail.beam', 1, -23, spread=.0, most=1)
def _(k):  # held for as long as the light turns
    y = mix(.7 * rim(D5, 2.2), .6 * rim(A4, 2.2), .35 * shiver(rim(FS5, 2.2), 3, 3, .6))
    return y * np.minimum(1, 8 * np.linspace(1, 0, len(y)))


@sound('warn.prismsnail.flash', 1, -20, spread=.0, most=2)
def _(k): return mix(steps(.83, (A4, B4, D5, E5, FS5), 'vibraphone', .3), .5 * grow(glide(rim(A4, 3), .84, -2, 5), .84))


@sound('enemy.prismsnail.flash', 1, -20, spread=.01, most=2)
def _(k): return room(mix(*[late(.02 * i, .5 * bell('celesta', n, .9)) for i, n in enumerate((D5, FS5, A5))], .4 * thump(220, 90, .12), .4 * swell(rim(D5, .6), .2)), .22)


@sound('enemy.prismsnail.tired', 1, -26, spread=.01, most=2)
def _(k): return .7 * glide(rim(D4, 4), 1.1, 5, -7) * np.linspace(1, .3, int(1.1 * SR))


@sound('enemy.prismsnail.hit', 3, -26, spread=.02, most=2, gap=.9)
def _(k): return mix(.8 * bell('celesta', (D5, E5, B4)[k], .3), .3 * thump(300, 180, .04))


@sound('enemy.prismsnail.end', 1, -22, spread=.01, most=2, gap=.1)
def _(k): return room(mix(slow(.9, 5, lambda i, f: .8 * bell('celesta', (A5, FS5, D5, B4, A4)[i], .8)), .5 * glide(rim(D4, 3), 1.0, 0, -7) * np.linspace(1, .2, int(1.0 * SR))), .24)


# ---------------------------------------------------------------- Geodling: knocking stones, with a celesta inside
def stone(k, pitch=0, seconds=.16): return low(cut(bend(src(['land-concrete', 'step-stone', 'step-pebbles'][k % 2]), pitch - 4), seconds), 3200)
def crystal(note, seconds=.6): return bell('celesta', note, seconds)


@sound('enemy.geodling.wake', 1, -23, spread=.02, most=2)
def _(k): return room(mix(stone(0, -4), late(.18, stone(1, -2)), late(.36, .5 * crystal(A4))), .12)


@sound('warn.geodling.stomp', 1, -20, spread=.01, most=2)
def _(k):  # tok, tok, tok-tok: two stones knocked together, with the light between them ringing louder
    return room(mix(quicken(.79, 5, lambda i, f: mix(stone(i % 2, -3 + 4 * f), .6 * crystal((D4, A4, D5, E5, A5)[i], .4)), .78), .35 * grow(tone(.79, 50, 57, 1, (1, .4)), .79)), .08)


@sound('enemy.geodling.stomp', 2, -17, spread=.03, most=2)
def _(k): return room(mix(.5 * thump(135, 48, .24), .8 * stone(0, -6 - k, .4), .4 * low(cut(high(bend(src('break-rock'), -7), 120), .5), 1000)), .16)


@sound('enemy.geodling.split', 1, -19, spread=.02, most=2)
def _(k):  # it opens like an egg, and the inside sings
    return room(mix(stone(0, 0, .3), .6 * stone(1, 3), *[late(.08 + .08 * i, .6 * crystal(n, 1.0)) for i, n in enumerate((D5, FS5, A5))]), .2)


@sound('warn.geodling.lunge', 1, -20, spread=.02, most=2)
def _(k): return mix(quicken(.54, 4, lambda i, f: mix(stone(1, 3 + 3 * f), .7 * crystal((A4, B4, D5, FS5)[i], .25)), .8), .3 * grow(tone(.54, 57, 66), .54))


@sound('enemy.geodling.lunge', 2, -26, spread=.04, most=2)
def _(k): return mix(.4 * low(bend(src('swish-soft'), -6 - k), 1500), .6 * stone(1, 2), .4 * crystal((A4, FS4)[k], .3))


@sound('enemy.geodling.seek', 1, -27, spread=.0, most=2, gap=.3)
def _(k): return room(mix(*[late(.15 * i, .6 * crystal(n, .5)) for i, n in enumerate((A4, D5, A4, D5))]), .22)


@sound('enemy.geodling.close', 1, -20, spread=.01, most=1)
def _(k): return room(mix(stone(0, 0), .3 * thump(210, 90, .09), late(.03, .6 * crystal(D5, 1.0)), late(.03, .5 * crystal(A4, 1.0))), .18)


@sound('enemy.geodling.hit', 3, -26, spread=.04, most=2, gap=.9)
def _(k): return mix(.8 * stone(k, [2, 4, 0][k], .14), .55 * crystal((D5, A4, FS4)[k], .3))


@sound('enemy.geodling.end', 1, -22, spread=.02, most=2, gap=.1)
def _(k): return room(mix(slow(.7, 5, lambda i, f: stone(i, 1 - 6 * f)), *[late(.12 * i, .5 * crystal(n, .9)) for i, n in enumerate((A5, FS5, D5, A4))]), .18)


# ---------------------------------------------------------------- Dunedelver: a double bass under the sand
def bass(note, seconds=.6): return low(bell('upright_bass', note, seconds), 3500)
def sand(seconds, lo, hi, seed): return low(air(seconds, lo, hi, seed), 1100)


@sound('enemy.dunedelver.wake', 1, -24, spread=.02, most=2)
def _(k): return mix(bass(38 + 7), late(.2, .8 * bass(50)), .35 * swell(sand(.7, 250, 600, 271), .4))


@sound('enemy.dunedelver.tunnel', 4, -26, spread=.04, most=4, gap=.5, near=11)
def _(k):  # one stroke of digging; the game repeats it where the mound is
    return mix(.6 * swell(sand(.42, 260, 520, 272 + k), .4), .5 * thump(125, 75, .12), .4 * bass((45, 47, 45, 43)[k], .3))


@sound('warn.dunedelver.burst', 1, -19, spread=.01, most=2)
def _(k):  # the mound stops and trembles: a bowed shiver straight up to the leap
    return mix(.9 * grow(shiver(tone(.76, 45, 62, 1.5, (1, .6, .35, .2, .1)), 9, 13, .6), .76), quicken(.74, 4, lambda i, f: bass((45, 50, 52, 57)[i], .3), .8), .25 * grow(sand(.76, 260, 700, 277), .76))


@sound('enemy.dunedelver.burst', 1, -18, spread=.02, most=2)
def _(k): return mix(.45 * thump(140, 50, .24), .6 * sand(.7, 600, 280, 278), .6 * bass(50, .8), late(.02, .4 * bass(57, .7)))


@sound('enemy.dunedelver.shake', 1, -27, spread=.02, most=2)
def _(k): return mix(*[late(.26 * i, (1 - .12 * i) * mix(.5 * sand(.2, 350, 700, 280 + i), .5 * bell('pizzicato', (A3, B3)[i % 2], .2))) for i in range(5)])


@sound('enemy.dunedelver.dive', 1, -24, spread=.03, most=2)
def _(k): return mix(.6 * sand(.6, 700, 260, 291), .6 * tone(.45, 57, 43, 1, (1, .4, .2)), late(.25, .4 * thump(150, 60, .12)))


@sound('enemy.dunedelver.hit', 3, -26, spread=.05, most=2, gap=.9)
def _(k): return mix(bass((50, 52, 47)[k], .25), .4 * thump(200, 110, .05))


@sound('enemy.dunedelver.end', 1, -22, spread=.02, most=2, gap=.1)
def _(k):  # it runs out like an hourglass
    return mix(*[late(.2 * i, (1 - .15 * i) * bass(n, .8)) for i, n in enumerate((57, 54, 50, 45))], .4 * sand(1.2, 600, 250, 295))


# ---------------------------------------------------------------- Galewing: a wound-up music box with canvas wings
def tine(note, seconds=.5): return bell('music_box', note, seconds)
def canvas(pitch=0, seconds=.3): return low(cut(bend(skip(src('cloth-flag'), .23), pitch - 6), seconds), 2000)


@sound('enemy.galewing.wake', 1, -24, spread=.01, most=2)
def _(k): return mix(*[late(.12 * i, .7 * tine(n)) for i, n in enumerate((A4, D5, FS5))], late(.3, .6 * canvas(0)), late(.6, .6 * canvas(2)))


@sound('warn.galewing.gust', 1, -19, spread=.0, most=2)
def _(k):  # the key is wound: note by note, tighter and higher, while the canvas fills
    return mix(steps(.84, (D5, E5, FS5, A5, B5, D6), 'music_box', .3, .8), .4 * grow(tone(.84, 57, 66, 1, (1, .25)), .84), .3 * grow(hush(.84, 300, 700, 301), .84))


@sound('enemy.galewing.gust', 1, -21, spread=.02, most=2)
def _(k): return mix(.5 * canvas(-2, .5), .3 * hush(.9, 800, 300, 302), .6 * tone(.6, 57, 50, 1, (1, .3)) * np.linspace(1, 0, int(.6 * SR)))


@sound('warn.galewing.swoop', 1, -19, spread=.0, most=2)
def _(k):  # a falling whistle with slow wingbeats: it is coming down, not blowing
    return mix(.7 * grow(tone(.9, 81, 64, 1.3, (1, .1)), .9), quicken(.88, 5, lambda i, f: .8 * canvas(3 * f, .2), .8))


@sound('enemy.galewing.swoop', 1, -21, spread=.03, most=2)
def _(k): return mix(.8 * low(bend(skip(src('whoosh_fast-heavy'), .045), -4), 1200), .6 * canvas(-3, .4))


@sound('enemy.galewing.down', 1, -22, spread=.0, most=2)
def _(k):  # the spring runs out: every note later and lower. This is the moment to strike.
    return mix(slow(1.8, 9, lambda i, f: tine((D6, B5, A5, FS5, E5, D5, B4, A4, FS4)[i], .4), 1.6), .4 * canvas(-5, .4))


@sound('enemy.galewing.hit', 3, -26, spread=.03, most=2, gap=.9)
def _(k): return mix(.8 * tine((A5, FS5, E5)[k], .25), .6 * canvas(k, .15))


@sound('enemy.galewing.end', 1, -21, spread=.01, most=2, gap=.1)
def _(k):  # the mainspring lets go, and the tune falls down the stairs
    return room(mix(.4 * tone(.5, 69, 50, 1, (1, .3)) * np.linspace(1, 0, int(.5 * SR)), .6 * canvas(-3, .5), *[late(.12 + .14 * i, .7 * tine(n)) for i, n in enumerate((A5, FS5, D5, B4, A4))]), .12)


@sound('enemy.step.galewing', 3, -34, spread=.05, most=2, gap=.6)
def _(k): return low(canvas(-2 + k, .2), 900)


# ---------------------------------------------------------------- Ruinbound: a timpano in its chest, wood blocks and heavy stone, all slow and very low
def kettle(pitch=0, seconds=.6): return cut(high(bend(src('timpani-hit'), pitch), 50), seconds)
def slab(k, pitch=0, seconds=.4): return low(cut(high(bend(src('break-rock'), pitch - k), 70), seconds), 900)
def block(pitch=0, seconds=.25): return low(cut(bend(src('note-wood_block'), pitch - 14), seconds), 1600)


@sound('enemy.ruinbound.wake', 1, -21, spread=.02, most=1)
def _(k):  # a heap of stone stands up, block by block, and the drum answers
    return room(mix(*[late(t, mix(g * slab(i % 3, -8 + 2 * i, .4), .5 * g * block(2 * i))) for i, (t, g) in enumerate(((.05, .5), (.42, .65), (.78, .8)))], late(1.1, kettle(-5, .8))), .16)


@sound('warn.ruinbound.slam', 1, -18, spread=.01, most=2)
def _(k):  # a stone hauled up: five drum notes, each higher and sooner, over a tone that climbs
    return room(mix(quicken(1.23, 5, lambda i, f: kettle((-7, -5, -2, 0, 5)[i], .35), .75), .45 * grow(tone(1.23, 38, 57, 1.3), 1.23)), .08)


@sound('warn.ruinbound.sweep', 1, -18, spread=.01, most=2)
def _(k):  # wood blocks and no drum: tok, tok, tok-tok
    return mix(quicken(.93, 5, lambda i, f: block(2 * i, .2), .7), .5 * grow(tone(.94, 45, 52), .94), .25 * grow(hush(.94, 200, 700, 406), .94))


@sound('warn.ruinbound.ridge', 1, -18, spread=.01, most=2)
def _(k):  # three even calls of the drum, and the ground hums
    return room(mix(*[late(t, g * kettle(p, .45)) for t, g, p in ((0, .8, -5), (.4, .9, -5), (.8, 1, 2))], .5 * grow(tone(1.14, 45, 45, 1, (1, .5, .3, .15)), 1.14)), .1)


@sound('enemy.ruinbound.slam', 2, -15, spread=.02, most=2)
def _(k):  # the blow, then its chest falls open and the drum inside rings on: strike now
    return room(mix(.5 * thump(115, 38, .34), .8 * slab(k, -8, .7), .9 * kettle(-8 - k, 1.0), late(.4, .5 * kettle(4, .5)), late(.75, .4 * kettle(4, .6))), .2)


@sound('enemy.ruinbound.sweep', 1, -20, spread=.03, most=2)
def _(k): return mix(.8 * low(bend(skip(src('whoosh_big-thump'), .02), -5), 1200), .5 * block(-3, .3))


@sound('enemy.ruinbound.open', 1, -17, spread=.02, most=1)
def _(k):  # knocked off balance: a tumble, and a drum that sinks
    return room(mix(.8 * slab(0, -6, .5), late(.2, .5 * block(3)), late(.38, .4 * block(-1)), late(.08, glide(src('timpani-hit'), .9, 3, -5))), .16)


@sound('enemy.ruinbound.hit', 3, -26, spread=.03, most=2, gap=.9)
def _(k): return mix(.6 * slab(k, -6 + 2 * k, .16), .8 * block((0, 3, -2)[k], .16))


@sound('enemy.ruinbound.end', 1, -18, spread=.02, most=1, gap=.1)
def _(k):  # it comes apart block by block, and the drum has the last word
    return room(mix(*[late(.24 * i, (1 - .14 * i) * mix(slab(i % 3, -8 + i, .5), .5 * block(5 - 2 * i))) for i in range(5)], late(1.25, .9 * kettle(-10, 1.2))), .2)


@sound('enemy.step.ruinbound', 3, -31, spread=.04, most=1, gap=.6)
def _(k): return mix(.4 * slab(k, -10, .2), .8 * kettle(-12 + k, .2))


# ---------------------------------------------------------------- Lampwright: a felted piano, a low hand bell, and breath on a flame
def felt(note, seconds=.5): return bell('felt_piano', note, seconds)
def handbell(note, seconds=.6): return low(bell('hand_bell', note, seconds), 2600)
def breath(k=0, seconds=.3): return low(high(cut(bend(src('blow-puff'), -8 + k), seconds), 150), 1100)


@sound('enemy.lampwright.wake', 1, -24, spread=.02, most=2)
def _(k):  # the lamp is lit: a breath, two soft notes, and its bell
    return room(mix(.6 * breath(2), late(.3, .8 * felt(D5)), late(.52, .8 * felt(A5 - 3)), late(.8, .6 * handbell(D5, .9))), .16)


@sound('warn.lampwright.toss', 1, -19, spread=.01, most=2)
def _(k):  # three sparks, so three pairs of notes going up
    return mix(steps(.69, (D5, A4, E5, B4, A5, D5), 'felt_piano', .4, .85), .3 * grow(tone(.69, 57, 69), .69))


@sound('enemy.lampwright.toss', 3, -25, spread=.02, most=3, gap=.05)
def _(k): return mix(.7 * felt((D5, E5, FS5)[k], .35), .5 * breath(4 + k, .25))


@sound('enemy.lampwright.spark', 3, -24, spread=.03, most=3, gap=.05)
def _(k): return room(mix(.7 * felt((A4, B4, D5)[k], .4), .5 * thump(190, 95, .08), .3 * breath(k, .25)), .1)


@sound('warn.lampwright.flash', 1, -18, spread=.01, most=2)
def _(k):  # the flame is turned right up: one held tone that climbs fast, and the bell shaken under it
    return mix(.8 * grow(tone(.79, 57, 76, 1.6), .79), quicken(.76, 4, lambda i, f: .6 * handbell(A4, .3), .8))


@sound('enemy.lampwright.flash', 1, -19, spread=.02, most=2)
def _(k): return room(mix(.7 * low(bend(src('fire-whoosh'), -5), 1500), .4 * thump(180, 70, .14), .6 * handbell(D5, .9), .5 * felt(A4, .8)), .2)


@sound('enemy.lampwright.dark', 2, -20, spread=.02, most=1)
def _(k):  # its light goes out: a puff, and two notes down. The others can be hurt now.
    return room(mix(.7 * breath(3), .8 * felt(A4, .5), late(.2, .9 * felt((D4, E4)[k], .8))), .14)


@sound('enemy.lampwright.hit', 3, -27, spread=.03, most=2, gap=.9)
def _(k): return mix(.8 * felt((D5, B4, A4)[k], .25), .4 * thump(200, 120, .06))


@sound('enemy.lampwright.end', 1, -21, spread=.02, most=2, gap=.1)
def _(k):  # a lantern set down for good, and one last low bell
    return room(mix(.5 * breath(1), *[late(.16 * i, (1 - .15 * i) * felt(n, .6)) for i, n in enumerate((A5 - 3, D5, A4))], late(.62, .7 * handbell(D5, 1.3))), .2)
