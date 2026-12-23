"""The sound of the preview: the car as the game plays it (made by sound.mjs) and drift phonk written to the cuts, all synthesised.
usage: python3 score.py <cut.json> <folder with the logs> <folder from sound.mjs> <out.wav>     (numpy, scipy, faster with numba)
144 beats a minute: a beat is 25 film frames, a bar 100, a sixteenth 6.25."""
import sys, json, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
from scipy.io import wavfile
CUT, NOTES, SND, OUT = sys.argv[1:5]; SR = 48000; FPS = 60; SPF = SR // FPS; STEP = 5000; cut = json.load(open(CUT)); rng = np.random.default_rng(7)
start, f0 = {}, 0
for s in cut['shots']: start[s['id']] = f0; f0 += s['frames']
END = f0; TOTAL = f0 + cut['tail']; LEN = TOTAL * SPF

# ---------------------------------------------------------------- tools
T = lambda d: np.arange(int(d * SR)) / SR
noise = lambda d: rng.uniform(-1, 1, int(d * SR))
def filt(x, lo=None, hi=None, order=2):
    if lo and hi: s = butter(order, [lo, hi], 'band', fs=SR, output='sos')
    else: s = butter(order, lo or hi, 'high' if lo else 'low', fs=SR, output='sos')
    return sosfilt(s, x)
def env(d, decay, attack=.001): t = T(d); return np.minimum(1, t / attack) * np.exp(-np.maximum(0, t - attack) / decay) * np.minimum(1, (d - t) / min(.02, d / 4))
def fade(x, i=0., o=0.):
    x = x.copy(); a, b = int(i * SR), int(o * SR)
    if a: x[:a] *= np.linspace(0, 1, a)
    if b: x[-b:] *= np.linspace(1, 0, b)
    return x
drive = lambda x, g: np.tanh(g * x) / np.tanh(g)
N = {n: i for i, n in enumerate(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'])}; hz = lambda s: 440 * 2 ** ((N[s[:-1]] + 12 * (int(s[-1]) + 1) - 69) / 12)
def saw(f, d, det=0): p = np.cumsum(np.full(int(d * SR), f * 2 ** (det / 1200)) if np.isscalar(f) else f * 2 ** (det / 1200)) / SR + rng.uniform(); return 2 * (p % 1) - 1
def sq(f, d, w=.5): p = np.cumsum(np.full(int(d * SR), f)) / SR; return np.where(p % 1 < w, 1., -1.)
try: from numba import njit
except ImportError: njit = lambda f: f # works without, only slower
@njit
def _svf(x, g, q, n):
    y = np.zeros(len(x)); lo = band = 0.
    for i in range(len(x)): k = g[i // n]; lo += k * band; hi = x[i] - lo - q * band; band += k * hi; y[i] = band
    return y
def sweep(d, path, q=.3): x = noise(d); n = 256; return _svf(x, 2 * np.sin(np.pi * np.minimum(path(np.linspace(0, 1, len(x) // n + 1)), 11000.) / SR), q, n) * q # noise through a band-pass that follows path(0..1) in Hz
class Bus:
    def __init__(s): s.dry = np.zeros((2, LEN + 4 * SR)); s.send = np.zeros_like(s.dry)
    def add(s, x, frame, gain=1., pan=0., wet=.0):
        i = int(round(frame * SPF)); x = np.atleast_2d(x)
        if i < 0: x = x[:, -i:]; i = 0
        n = min(x.shape[1], s.dry.shape[1] - i); g = (np.sqrt((1 - pan) / 2) * 1.414, np.sqrt((1 + pan) / 2) * 1.414)
        for c in (0, 1): y = x[c % x.shape[0], :n] * gain * g[c]; s.dry[c, i:i + n] += y; s.send[c, i:i + n] += y * wet
def impulse(size, tone, seed): r = np.random.default_rng(seed); n = int(size * SR); t = np.arange(n) / SR; return filt(r.normal(0, 1, n) * 10 ** (-3 * t / size) * (1 - np.exp(-t / .012)), 180, tone) / np.sqrt(n * .07)
IR = [impulse(2.2, 6500, 1), impulse(2.2, 6500, 2)]
def wetout(b, g=1.): return np.stack([d + g * fftconvolve(w, r)[:len(d)] for d, w, r in zip(b.dry, b.send, IR)])[:, :LEN]

# ---------------------------------------------------------------- instruments
def _kick(): t = T(.34); f = 47 + 150 * np.exp(-t / .028) + 420 * np.exp(-t / .004); return drive(np.sin(2 * np.pi * np.cumsum(f) / SR) * env(.34, .15, .0008) * 1.5 + .25 * np.pad(filt(noise(.012), 2000, 9000) * env(.012, .003, .0002), (0, len(t) - int(.012 * SR))), 2.6)
KICK = _kick()
def bass(f, d, f2=None, dirt=4.2): # the long distorted 808
    t = T(d); g = np.full(len(t), f) if f2 is None else f * (f2 / f) ** np.clip((t - d * .45) / (d * .35), 0, 1); g = g * (1 + .8 * np.exp(-t / .016)); p = 2 * np.pi * np.cumsum(g) / SR
    x = drive(np.sin(p) + .22 * np.sin(2 * p + .4), dirt) * np.minimum(1, t / .003) * np.minimum(1, (d - t) / .018) * (.72 + .28 * np.exp(-t / .12)); return filt(x, None, 1500) + .24 * filt(drive(x, 6), 420, 3800)
def cowbell(f, d=.42, bright=1.): # the voice of phonk: two squares that do not fit together
    x = sq(f, d) * .6 + sq(f * 1.4826, d) * .5; t = T(d); y = filt(x, f * .85, min(9000, f * 6 * bright)) + .5 * filt(x, f * 1.2, f * 2.6); return drive(y * (np.exp(-t / .028) * .9 + np.exp(-t / .13) * .55) * np.minimum(1, t / .0006) * np.minimum(1, (d - t) / .02), 1.7) * .7
def clap():
    n = int(.34 * SR); x = np.zeros(n); b = filt(noise(.34), 850, 6200)
    for k, (o, a) in enumerate(((0, .7), (.0105, .6), (.021, .75), (.031, 1))): i = int(o * SR); m = n - i; x[i:] += b[:m] * a * np.exp(-np.arange(m) / SR / (.0045 if k < 3 else .075))
    t = T(.34); return drive(x * 1.3 + .55 * np.sin(2 * np.pi * (185 + 60 * np.exp(-t / .01)) * t) * np.exp(-t / .055), 1.9)
hat = lambda o=False: filt(noise(.24 if o else .06), 7600, None) * env(.24 if o else .06, .085 if o else .014, .0006)
crash = lambda d=2.4: (filt(noise(d), 3200, None) * env(d, d * .24, .002) + .4 * filt(noise(d), 900, 4000) * env(d, d * .10, .002))
def taiko(v=0): d = [.9, .6, .4][v]; t = T(d); f = [56, 90, 150][v] + [70, 90, 120][v] * np.exp(-t / .035); return drive(np.sin(2 * np.pi * np.cumsum(f) / SR) * env(d, [.24, .16, .10][v]) * 1.4 + np.pad(filt(noise(.1), 250, [1500, 2600, 4200][v]) * env(.1, .02, .0005), (0, len(t) - int(.1 * SR))), 1.8)
def koto(f, d=.9, hard=.5): # plucked string
    n = int(SR / f); r = filt(rng.uniform(-1, 1, n * 3), None, 2500 + 9000 * hard)[n:2 * n]; r -= r.mean(); x = np.zeros(int(d * SR)); x[:n] = r; a = .5 * .9965 ** (f / 200); y = lfilter([1], np.concatenate([[1], np.zeros(n - 1), [-a, -a]]), x); return y / (np.abs(y).max() + 1e-9) * np.minimum(1, (d - T(d)) / .05)
def braam(f, d, bright=1.):
    t = T(d); x = sum(a * saw(f * m, d, c) for m, a, c in ((1, 1, -8), (1, 1, 7), (2, .7, -5), (2, .7, 6), (3, .35, 3), (4, .2, -4))); return drive((filt(x, None, 260) * 1.2 * np.exp(-t / (d * .42)) + filt(x, 120, 2600) * .6 * bright * np.minimum(1, t / .04) * np.exp(-t / (d * .22))) * np.minimum(1, t / .01) / 2, 2.4) * np.minimum(1, (d - t) / .2)
def sub(d=2., top=120, low=33, tau=.10): t = T(d); return np.sin(2 * np.pi * np.cumsum(low + (top - low) * np.exp(-t / tau)) / SR) * env(d, d * .33, .003)
def choir(f, d, bright=1.):
    t = T(d); v = 1 + .006 * np.sin(2 * np.pi * 4.7 * t + rng.uniform(0, 6)); x = sum(saw(f * v, d, c) for c in (-14, -6, 0, 5, 13)); return sum(a * filt(x, c - w, c + w) for c, w, a in ((640, 120, 1), (1080, 140, .6 * bright), (2650, 220, .18 * bright))) * .3
def riser(d, lo=220, hi=7000, power=2.2): u = np.linspace(0, 1, int(d * SR)); return sweep(d, lambda v: lo * (hi / lo) ** (v ** 1.2), .3) * u ** power + .12 * filt(saw(55 * 4 ** (u ** 1.4), d), 150, 3200) * u ** power
def whoosh(d, peak=.5, lo=300, hi=3800): u = np.linspace(0, 1, int(d * SR)); return sweep(d, lambda v: lo + (hi - lo) * np.exp(-((v - peak) / .16) ** 2), .5) * np.exp(-((u - peak) / .17) ** 2)
def zap(d=.09, f=118): # a neon tube that catches
    t = T(d); x = np.sign(np.sin(2 * np.pi * f * t)) * (rng.uniform(0, 1, len(t)) ** 3); return filt(x + .7 * noise(d) * (np.sin(2 * np.pi * f * t) > .6), 700, 9000) * env(d, d * .5, .0008)
def hum(d, f=100): t = T(d); return filt(np.abs(np.sin(np.pi * f * t)) - .6 + .3 * np.sign(np.sin(2 * np.pi * 2 * f * t)), 90, 2600)
def modal(d, fs, ks, am): t = T(d); return sum(a * np.sin(2 * np.pi * f * t + p) * np.exp(-t / k) for f, k, a, p in zip(fs, ks, am, rng.uniform(0, 6.28, len(fs)))) * np.minimum(1, (d - t) / .02)
metal = lambda: drive(modal(1.6, [212, 387, 641, 1013, 1688, 2391, 3377, 4590, 6120], [.22, .3, .28, .34, .24, .2, .15, .1, .07], [.8, .7, .8, .6, .7, .5, .4, .3, .2]) * .5 + np.pad(filt(noise(.18), 400, 7000) * env(.18, .035, .0004), (0, int(1.6 * SR) - int(.18 * SR))), 1.8)
click = lambda f=1900: modal(.09, [f, f * 1.51, f * 2.7], [.012, .009, .005], [.7, .4, .3]) + np.pad(filt(noise(.006), 2500, 10000) * env(.006, .0015, .0002), (0, int(.09 * SR) - int(.006 * SR)))
back = lambda x: x[..., ::-1]

# ---------------------------------------------------------------- the game's own sound
def load(name): x = np.fromfile(f'{SND}/{name}.f32', '<f4').reshape(-1, 4 if '-' in name else 2).T.astype(float); return x
ir = load('forest'); car, road = np.zeros((2, LEN + 4 * SR)), np.zeros((2, LEN + 4 * SR))
GAME = dict(hero=(1.5, 1.2), nitro=(1.5, 1.0), title=(1.7, 1.3), driftIn=(1.1, 1.3), driftWheel=(1.0, 1.4), driftOver=(1.0, 1.4), wheel=(1.3, 1.1), play=(1.0, .8), playNitro=(1.1, .8), playDrift=(1.0, 1.2), crashB=(1.1, 1.5), maple=(1.0, 1.0), gates=(1.0, 1.0), jump=(1.5, 1.2)) # engine, tyres and hits
for s in cut['shots']:
    if s['id'] not in GAME: continue
    for g, bus, layer in ((GAME[s['id']][0], car, 'engine'), (GAME[s['id']][1], road, 'world')):
        x = load(f"{s['id']}-{layer}"); a, n = start[s['id']] * SPF, s['frames'] * SPF; m = min(x.shape[1], n + int(.09 * SR)); w = np.ones(m); w[:96] = np.linspace(0, 1, 96); w[n:] = np.linspace(1, 0, m - n) ** 2 if m > n else w[n:]
        for c in (0, 1): bus[c, a:a + m] += (x[c, :m] + .8 * fftconvolve(x[2 + c, :m], ir[c])[:m]) * w * g

# ---------------------------------------------------------------- the beat
D, B, M, X = Bus(), Bus(), Bus(), Bus(); kicks = [] # drums, bass, melody, effects
def k(at, g=1.): D.add(KICK, at, g); kicks.append((at, g))
RIFF = [{0: 'D5', 2: 'D5', 3: 'F5', 5: 'D5', 6: 'C5', 8: 'D5', 10: 'A4', 11: 'C5', 13: 'D5', 14: 'F5'}, {0: 'D5', 2: 'D5', 3: 'F5', 5: 'G5', 6: 'F5', 8: 'Eb5', 10: 'D5', 11: 'C5', 13: 'A4', 14: 'C5'}]
LOW = [[(0, 5.6, 'D1', None), (6, 3.6, 'D1', None), (10, 3.6, 'F1', None), (14, 1.8, 'C1', None)], [(0, 5.6, 'D1', None), (6, 3.6, 'D1', None), (10, 3.6, 'Eb1', None), (14, 1.8, 'G1', 'D1')]]
S = 6.25
def groove(bar, v, lead=1., koto_=0., drums=1., steps=(0, 16), taikos=0., octave=0, low=1.):
    b = bar * 100; a, z = steps
    for at, n, note, to in LOW[v]:
        if a <= at < z: k(b + at * S, drums); B.add(bass(hz(note) , min(n, z - at) * S / FPS, hz(to) if to else None), b + at * S, low)
    for at in (4, 12):
        if a <= at < z: D.add(clap(), b + at * S, .72 * drums, 0, .16)
    for i in range(a, z):
        op = i % 4 == 2; D.add(hat(op), b + i * S, (.30 if op else .20 if i % 2 == 0 else .11) * drums * rng.uniform(.85, 1), .22 if i % 2 else -.12, .05)
    for i, n in RIFF[v].items():
        if not a <= i < z: continue
        if lead: M.add(cowbell(hz(n) * 2 ** octave), b + i * S, .50 * lead * (1.12 if i in (0, 3, 8) else .92), -.1 if i % 2 else .1, .20)
        if koto_: M.add(koto(hz(n), .7, .8), b + i * S, .42 * koto_, -.42, .3); M.add(koto(hz(n) / 2, .9, .5), b + i * S, .3 * koto_, .42, .3)
    if taikos:
        for i, vv, g in ((0, 0, 1), (3, 1, .55), (6, 0, .8), (8, 1, .5), (11, 1, .6), (14, 0, .7), (15, 2, .5)):
            if a <= i < z: D.add(taiko(vv), b + i * S, g * taikos, (-.35, .35)[i % 2], .2)
def roll(a, b, g0, g1, step=S, kind=clap):
    n = int(round((b - a) / step))
    for i in range(n): D.add(kind(), a + i * step, g0 + (g1 - g0) * (i / max(1, n - 1)) ** 1.5, (-.15, .15)[i % 2], .08)
def pad(names, frame, d, g=.3, i=.05, o=.2, bright=1.):
    for j, n in enumerate(names): M.add(fade(choir(hz(n), d, bright), i, o), frame, g, (-.6, .6, 0, .3)[j % 4], .5)

# 1  slow motion: the riff from far away, everything waits
t = start['hero']; X.add(sub(1.6, 90, 36.7), t, .9); D.add(taiko(0), t, .9, 0, .5); pad(('D3', 'A3', 'F4'), t, 1.72, .34, .02, .08, .7); intro = Bus()
for i, n in RIFF[0].items(): intro.add(cowbell(hz(n)), t + i * S, .62, -.1 if i % 2 else .1, .6)
lp = wetout(intro, 1.3); cutf = lambda x, f: np.stack([filt(c, None, f, 2) for c in x]); fadein = np.clip((np.arange(LEN) / SPF - 40) / 60, 0, 1); lead_in = cutf(lp, 900) * (1 - fadein) + cutf(lp, 3000) * fadein
for q in (50, 75): D.add(taiko(1), t + q, .4, 0, .4)
X.add(riser(1.0, 200, 5200), t + 40, .75, 0, .2); X.add(whoosh(.8, .55), t + 52, 1.0, 0, .2)
# 2  nitro: kicks on the beat, claps that double, then nothing for a moment
t = start['nitro']; X.add(filt(noise(1.2), 180, 5200) * env(1.2, .22, .004), t + 7, .55, 0, .3); X.add(sub(1.3, 140, 36.7), t + 7, .9)
for i in range(4): k(t + i * 25, .8 if i < 3 else .6)
for i in (2, 6, 10, 14): D.add(hat(True), t + i * S, .28, .1, .05)
for i, n in RIFF[1].items():
    if i < 14: M.add(cowbell(hz(n)), t + i * S, .30 + .016 * i, -.1 if i % 2 else .1, .22)
roll(t + 25, t + 50, .22, .34, 12.5); roll(t + 50, t + 75, .3, .46, S); roll(t + 75, t + 90.7, .42, .72, S / 2); u = np.linspace(0, 1, int(1.36 * SR)); X.add(filt(drive(saw(36.7 * 4 ** (u ** 1.6), 1.36) * u ** 1.2, 2), 60, 1800), t + 8, .30); X.add(riser(1.3, 260, 9000, 2.6), t + 12, .9, 0, .15); X.add(back(crash(.5)), t + 70, .42, 0, .1)
# 3  the name: it hits
t = start['title']; k(t, 1.15); X.add(braam(hz('D1'), 2.0), t, .75, 0, .4); X.add(braam(hz('D2'), 1.7, .8), t, .35, 0, .4); X.add(sub(2.0, 150, 36.7), t, .9); D.add(crash(2.6), t, .50, 0, .15); D.add(taiko(0), t, .9, 0, .4)
for q, g in ((0, 1), (3, .5), (5.4, .9), (8.4, .5), (10.2, .8)): X.add(zap(.10, 118), t + q, .55 * g, -.15, .25)
for q, g in ((25, 1.), (28, .5), (29.8, .8)): X.add(zap(.10, 142), t + q, .60 * g, .15, .25)
X.add(fade(hum(1.5), .05, .3), t + 10, .05); pad(('D3', 'A3', 'D4', 'F4'), t, 1.66, .34, .01, .1)
B.add(bass(hz('D1'), 4 * S / FPS * 2.4), t, .9); groove(2, 1, 1., 0, .9, (10, 16)); D.add(clap(), t + 50, .95, 0, .3); D.add(clap(), t + 25, .45, 0, .2); [M.add(cowbell(hz(n)), t + i * S, .55, 0, .3) for i, n in ((4, 'D5'), (6, 'D5'), (7, 'F5'), (9, 'G5'))]
for i in range(4, 10): D.add(hat(i % 4 == 2), t + i * S, .22 if i % 2 == 0 else .12, .15, .05)
# 4 to 7  drifting, then the game as it is played
groove(3, 0); groove(4, 1); roll(start['play'] - 12.5, start['play'], .3, .55, S / 2); D.add(crash(1.6), start['driftIn'], .28, .2, .1)
groove(5, 0, .55, .9); D.add(crash(1.6), start['play'], .30, -.2, .1); groove(6, 1, 1.05, .35); X.add(filt(noise(.9), 200, 5200) * env(.9, .18, .004), start['playNitro'], .34, 0, .25)
# 8  the crash: the music is knocked out
t = start['crashB']; log = json.load(open(f'{NOTES}/crashB.json')); hit = next((i for i, a in enumerate(log) if a['hit'] > 3), 15); print('hit after', hit, 'frames,', log[hit]['hit'], 'm/s'); h = t + hit; STOP = (h, start['maple'])
k(t, 1.); B.add(bass(hz('D1'), hit / FPS), t, 1.); D.add(hat(True), t + 12.5, .26, .1, .05); M.add(cowbell(hz('D5')), t, .5, .1, .2); M.add(cowbell(hz('D5')), t + 12.5, .5, -.1, .2)
X.add(metal(), h, 1.15, -.15, .5); X.add(sub(2.4, 170, 31, .13), h, 1.25); D.add(taiko(0), h, 1.2, 0, .5); X.add(filt(noise(.5), 1800, 9000) * env(.5, .09, .0005), h, .5, -.3, .4); X.add(fade(np.sin(2 * np.pi * 3150 * T(1.1)) * np.exp(-T(1.1) / .5), .05), h + 3, .030, 0, .3)
X.add(np.interp(np.arange(int(1.1 * SR)) * .42, np.arange(int(1.6 * SR)), metal()), h + 5, .35, .2, .6); pad(('D2', 'Ab2', 'D3'), h + 6, (STOP[1] - h - 6) / FPS, .42, .3, .05, .5)
D.add(KICK * .8, h + 32, .55, 0, .4); roll(t + 62.5, t + 98, .14, .8, S, lambda: taiko(1)); X.add(riser(.95, 240, 8200, 2.4), t + 41, .95, 0, .15); X.add(back(crash(.5)), t + 70, .40, 0, .1)
# 9, 10  daylight: the drop again, wider, with drums and strings
t = start['maple']; X.add(sub(1.6, 150, 36.7), t, .8); X.add(braam(hz('D1'), 1.5), t, .5, 0, .4); D.add(crash(2.4), t, .48, 0, .15); groove(8, 0, 1.05, .7, 1., taikos=.8); X.add(whoosh(.5, .5), start['gates'] - 15, .5, 0, .15)
for i in range(6): X.add(whoosh(.16, .5, 200, 1700), start['gates'] + 5 + i * 9, .34, (-.5, .5)[i % 2], .1) # gates that rush by
groove(9, 1, 1.05, .7, 1., taikos=.8); AIR = (start['jump'] + 20, start['jump'] + 74); X.add(whoosh(.9, .62, 250, 4200), start['jump'] + 74 - .9 * .62 * 60, 1.0, 0, .2)
X.add(fade(filt(noise(1.1), 120, 700), .2, .2), start['jump'] + 16, .32, 0, .3)
# 11  three cars: three hits, 3 + 3 + 2
t = start['garage']
for q, n, c, f in ((0, 'D1', 'D5', 1700), (37.5, 'F1', 'F5', 2000), (75, 'G1', 'G5', 2300)):
    k(t + q, 1.1); B.add(bass(hz(n), (.5 if q < 75 else .3)), t + q, 1.); D.add(clap(), t + q, .8, 0, .3); D.add(crash(1.), t + q, .26, 0, .1); X.add(click(f), t + q, .7, .2, .2); M.add(cowbell(hz(c)), t + q, .62, 0, .4); M.add(cowbell(hz(c) * 1.5), t + q, .30, .2, .4); [M.add(koto(hz(c) * r, .9, .8), t + q + e * 3.1, .42, (-.4, .4)[e % 2], .4) for e, r in enumerate((.5, 1, 1.5, 2))]
for i in range(16): D.add(hat(i % 4 == 2), t + i * S, .22 if i % 2 == 0 else .12, (.2, -.2)[i % 2], .05)
for q in (18.75, 25, 56.25, 62.5): D.add(taiko(1), t + q, .4, .2, .2)
roll(t + 87.5, t + 100, .35, .7, S / 2); X.add(back(crash(.4)), t + 76, .34)
# 12  the title screen: the last word
t = start['end']; k(t, 1.15); X.add(braam(hz('D1'), 2.1, .9), t, .8, 0, .5); X.add(sub(2.3, 150, 36.7), t, 1.); D.add(crash(3.), t, .5, 0, .2); D.add(taiko(0), t, 1., 0, .4); pad(('D3', 'A3', 'D4', 'F4'), t, 1.9, .40, .01, .5); B.add(bass(hz('D1'), 1.5), t, .8)
for i, n in ((0, 'D5'), (2, 'D5'), (3, 'F5'), (5, 'D5'), (6, 'C5'), (8, 'D5')): M.add(cowbell(hz(n)), t + i * S, .55, (-.1, .1)[i % 2], .35); M.add(koto(hz(n) / 2, 1., .7), t + i * S, .35, (.4, -.4)[i % 2], .4)
D.add(clap(), t + 25, .5, 0, .3); k(t + 50, 1.); D.add(clap(), t + 50, .8, 0, .5); M.add(cowbell(hz('D5')), t + 75, .30, 0, .6); D.add(taiko(0), t + 75, .5, 0, .5)

# ---------------------------------------------------------------- mix
fr = np.arange(LEN) / SPF
def rides(points): f, g = zip(*points); return np.interp(fr, f, g)
duck = np.ones(LEN) # everything steps back for a kick
for at, g in kicks: i = int(at * SPF); n = min(LEN - i, int(.3 * SR)); duck[i:i + n] = np.minimum(duck[i:i + n], 1 - .62 * min(1, g) * np.exp(-np.arange(n) / SR / .085))
gap = rides([(0, 1), (start['title'] - 8.6, 1), (start['title'] - 7.8, 0), (start['title'] - .3, 0), (start['title'], 1), (STOP[0] - .3, 1), (STOP[0], 0), (STOP[0] + 4, 0), (STOP[0] + 4.3, 1), (TOTAL, 1)])
air = rides([(0, 0), (AIR[0] - 3, 0), (AIR[0] + 4, 1), (AIR[1] - 8, 1), (AIR[1] + 1, 0), (TOTAL, 0)]) # in the air the music goes under
under = lambda x, f=420: x * (1 - air) + np.stack([filt(c, None, f, 2) for c in x]) * air * 1.1
delay = lambda x, d, g: x + g * np.stack([np.pad(x[1 - c], (d, 0))[:LEN] for c in (0, 1)])
def shelf(x, f, db, high=False, q=.7):
    A = 10 ** (db / 40); w = 2 * np.pi * f / SR; c, al = np.cos(w), np.sin(w) / (2 * q); r = 2 * np.sqrt(A) * al; m = -1 if high else 1
    b = [A * ((A + 1) - m * (A - 1) * c + r), m * 2 * A * ((A - 1) - m * (A + 1) * c), A * ((A + 1) - m * (A - 1) * c - r)]; a = [(A + 1) + m * (A - 1) * c + r, -m * 2 * ((A - 1) + m * (A + 1) * c), (A + 1) + m * (A - 1) * c - r]; return lfilter(b, a, x)
drums = under(wetout(D), 700) * gap; low = under(wetout(B), 260) * duck ** .6 * gap; tune = under(delay(wetout(M) + lead_in * .55, int(3 * STEP), .22)) * duck * gap; fx = wetout(X); fx *= rides([(0, 1), (start['title'] - 8.6, 1), (start['title'] - 7.5, .35), (start['title'] - .3, .35), (start['title'], 1), (TOTAL, 1)])
c, z = start['crashB'], start['jump']
ride_car = rides([(0, .62), (60, .7), (80, 1.0), (100, .8), (101, .62), (190, .72), (199.5, .5), (200, .8), (260, 1.0), (299, 1.5), (300, .62), (500, .62), (501, .62), (700, .66), (715, .9), (799, .8), (800, .62), (900, .7), (AIR[0], .9), (AIR[1], 1.5), (999, 1.2), (1000, 0), (TOTAL, 0)])
ride_road = rides([(0, 1.1), (299, 1.1), (300, .8), (699, .7), (700, .9), (h, 1.6), (h + 60, 1.1), (799, .8), (800, .7), (TOTAL, .7)])
body = lambda x, hp: np.stack([filt(q, hp) for q in x[:, :LEN]])
parts = {'drums': np.stack([shelf(shelf(q, 70, -3.5), 2500, 2.5, True) for q in drums]) * .52, 'bass': np.stack([shelf(q, 60, -2.) for q in low]) * .36, 'tune': np.stack([shelf(q, 1800, 2., True) for q in tune]) * 1.20, 'effects': body(fx, 28) * .44, 'engine': body(car, 60) * duck ** .35 * ride_car * 1.9, 'road': body(road, 90) * duck ** .35 * ride_road * 1.7}
if __name__ == '__main__':
    bars = [(i * 100, (i + 1) * 100) for i in range(12)] + [(1200, TOTAL)]; db = lambda x: round(float(10 * np.log10((x ** 2).mean() + 1e-9)), 1); print('bar'.ljust(9), *[str(i + 1).rjust(6) for i in range(13)])
    for n, x in parts.items(): print(n.ljust(9), *[str(db(x[:, a * SPF:b * SPF])).rjust(6) for a, b in bars])
    y = sum(parts.values()); print('sum'.ljust(9), *[str(db(y[:, a * SPF:b * SPF])).rjust(6) for a, b in bars]); bands = ((25, 60), (60, 150), (150, 500), (500, 2000), (2000, 6000), (6000, 16000))
    for lo, hi in bands: q = np.stack([filt(ch, lo, hi) for ch in y]); print(f'{lo}-{hi}'.ljust(9)[:11], *[str(db(q[:, a * SPF:b * SPF])).rjust(6) for a, b in bars])
    y = drive(y * .8, 1.05) if np.abs(y).max() < 8 else y; kn = .82; y = np.where(np.abs(y) > kn, np.sign(y) * (kn + (1.2 - kn) * np.tanh((np.abs(y) - kn) / (1.2 - kn))), y); n = int(.25 * SR); y[:, -n:] *= np.linspace(1, 0, n) ** 2; y[:, :48] *= np.linspace(0, 1, 48)
    wavfile.write(OUT, SR, (np.clip(y / np.abs(y).max() * .95, -1, 1).T * 32767).astype('<i2')); print(OUT, round(LEN / SR, 2), 's')
