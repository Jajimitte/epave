"""Ce qu'aucun enregistrement ne donne : la poussée tenue d'un réacteur, le départ en distorsion,
la voix des créatures. Chaque fonction rend un signal à SR (crête 1) ; bruitages.py le pose comme
une couche de plus. Rien ne bat entre 8 et 70 Hz dans les moteurs : c'est ce battement qui les
faisait ronfler comme un fauve."""
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, iirpeak, lfilter

SR = 44100
rng = np.random.default_rng(41)
T = lambda d: np.arange(int(d * SR)) / SR
norme = lambda x: x / (np.abs(x).max() + 1e-9)


def courbe(d, pts):
    """interpolation douce de points (instant 0-1, valeur)"""
    x, y = zip(*pts); t = np.linspace(0, 1, int(d * SR)); i = np.clip(np.searchsorted(x, t, 'right') - 1, 0, len(x) - 2); x, y = np.array(x, float), np.array(y, float)
    u = np.clip((t - x[i]) / (x[i + 1] - x[i]), 0, 1); u = u * u * (3 - 2 * u); return y[i] * (1 - u) + y[i + 1] * u


def passe(x, genre, f, o=2): return sosfilt(butter(o, f, genre, fs=SR, output='sos'), x)


def souffle_(n, pente=.5):
    """bruit coloré, sans aucune modulation : spectre tiré une fois"""
    f = np.fft.rfftfreq(n, 1 / SR); f[0] = 1; s = np.exp(1j * rng.uniform(0, 2 * np.pi, len(f))) / f ** pente; return norme(np.fft.irfft(s, n))


def balaye(x, fc, q=.7, genre='bas'):
    """filtre d'état dont la fréquence suit une courbe (par petits blocs)"""
    y = np.empty_like(x); lo = bd = 0.; g = 2 * np.sin(np.pi * np.minimum(fc, SR / 6.5) / SR)
    for i in range(len(x)): lo += g[i] * bd; hi = x[i] - lo - q * bd; bd += g[i] * hi; y[i] = lo if genre == 'bas' else bd
    return y


def salle(x, rt, clair=5000, melange=.4, avant=.01):
    n = int(rt * SR); r = rng.normal(0, 1, n) * 10 ** (-3 * np.arange(n) / n); r = passe(r, 'lowpass', clair); r[:int(avant * SR)] = 0; y = fftconvolve(np.concatenate([x, np.zeros(n)]), r / np.sqrt((r ** 2).sum()))[:len(x) + n]; z = np.concatenate([x, np.zeros(n)]); return norme(z + melange * y * np.abs(x).max() / (np.abs(y).max() + 1e-9) * 1.4)


def turbine(d, f0, haut=1., seuil=0):
    """sifflement de turbine : partiels non entiers, chacun doublé et très légèrement désaccordé"""
    t = T(d); y = np.zeros(len(t)); f = f0 if np.ndim(f0) else np.full(len(t), float(f0)); ph = 2 * np.pi * np.cumsum(f) / SR
    for k, (r, a) in enumerate(((1, 1), (1.5, .55), (2.02, .5), (3.01, .34), (4.98, .20), (7.03, .13), (11.2, .06))): y += a * haut ** k * (np.sin(ph * r + k) + .6 * np.sin(ph * r * 1.0019 + 2 * k))
    return norme(y)


# ---------------------------------------------------------------- moteurs
def allumage(v=0):
    """postcombustion : clapet, coup sourd, puis un souffle plein qui s'ouvre et se referme"""
    d = 1.5; t = T(d); n = len(t); env = courbe(d, [(0, 0), (.02, 1), (.30, .82), (1, 0)]); b = souffle_(n, .42); b = balaye(b, courbe(d, [(0, 900), (.07, 6200 + 500 * v), (.4, 3400), (1, 700)]), .9); b = passe(b, 'highpass', 150)
    coup = np.sin(2 * np.pi * np.cumsum(42 + 110 * np.exp(-t * 22)) / SR) * np.exp(-t * 7.5); clap = passe(rng.normal(0, 1, n), 'bandpass', [900, 4200]) * np.exp(-t * 160); tu = turbine(d, courbe(d, [(0, 118), (.22, 208 + 8 * v), (1, 150)]), .95) * courbe(d, [(0, 0), (.12, 1), (.5, .6), (1, 0)])
    return norme(np.tanh(1.5 * (norme(b) * env * .85 + coup * .95 + norme(clap) * .30 + tu * .20)))


def poussee(d=6.5):
    """souffle tenu : large, plein, immobile"""
    n = int(d * SR); a = passe(souffle_(n, .5), 'bandpass', [160, 5200]); g = passe(souffle_(n, .9), 'lowpass', 120); return norme(a + .9 * norme(g) * np.abs(a).max() + .10 * np.abs(a).max() * turbine(d, 164.))


def ralenti(d=8.5):
    """le réacteur au repos : un grave tenu, un air de turbine loin derrière"""
    t = T(d); n = len(t); y = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in ((55, 1., 0), (165, .22, 2), (330, .07, 1.7))); return norme(y / 1.9 + .55 * passe(souffle_(n, .8), 'bandpass', [90, 520]) / .5 * .6 + .05 * turbine(d, 233., .8))


# ---------------------------------------------------------------- distorsion
def montee(d=1.9):
    """la charge : une nappe qui s'élève sans fin (gamme de Shepard), des impulsions qui s'accélèrent, l'air aspiré"""
    t = T(d); n = len(t); u = t / d; y = np.zeros(n)
    for k in range(7):
        oct_ = (k + u ** 1.5 * 2.2) % 7; f = 55 * 2 ** (oct_ * .86); y += np.exp(-((oct_ - 3.2) / 1.7) ** 2) * (np.sin(2 * np.pi * np.cumsum(f) / SR) + .4 * np.sin(4 * np.pi * np.cumsum(f * 1.003) / SR))
    y = norme(y) * (.12 + .88 * u ** 1.6); ph = np.cumsum(4 + 34 * u ** 2.2) / SR; i = ph - np.floor(ph); pulse = np.exp(-i * 9) * np.sin(np.pi / 2 * np.minimum(1, i / .09)) ** 2 * np.sin(2 * np.pi * 74 * t) * (.4 + .6 * u) * (1 - u ** 6); air = balaye(souffle_(n, .3), 300 + 6500 * u ** 3, .35, 'bande') * u ** 2.6
    x = norme(y * .55 + pulse * .7 + norme(air) * .62); f = int(.018 * SR); x[-f:] *= np.linspace(1, 0, f); return x


def rupture(d=3.4):
    """le départ : claquement, chute d'infra-basse, le monde qui file d'aigu en grave, une traîne de verre"""
    t = T(d); n = len(t); clac = passe(rng.normal(0, 1, n), 'highpass', 500) * np.exp(-t * 55); chute = np.sin(2 * np.pi * np.cumsum(26 + 150 * np.exp(-t * 5.2)) / SR) * np.exp(-t * 1.75); chute = np.tanh(chute * 2.2)
    file_ = balaye(souffle_(n, .25), 260 + 9000 * np.exp(-t * 3.1), .30, 'bande') * np.minimum(1, t / .012) * np.exp(-t * 1.9); ton = sum(a * np.sin(2 * np.pi * np.cumsum(f * (1 + .9 * np.exp(-t * 4.5))) / SR + f) for f, a in ((146.8, 1), (220, .8), (293.7, .55), (440.6, .4), (661, .2))) * np.exp(-t * 1.5) * np.minimum(1, t / .05)
    return salle(norme(norme(clac) * .5 + chute * 1.0 + norme(file_) * .75 + norme(ton) * .20), 2.2, 4200, .32)


def arrivee(d=2.2):
    """la sortie : l'air se referme, un coup sourd, la structure sonne"""
    t = T(d); n = len(t); a = .42; av = balaye(souffle_(n, .3), 400 + 5200 * np.clip(t / a, 0, 1) ** 2, .35, 'bande') * np.where(t < a, (t / a) ** 2.4, np.exp(-(t - a) * 14)); u = np.maximum(0, t - a); m = t >= a
    coup = np.tanh(2 * np.sin(2 * np.pi * np.cumsum(np.where(m, 34 + 105 * np.exp(-u * 11), 0)) / SR) * np.exp(-u * 3.4) * m); ton = sum(b * np.sin(2 * np.pi * f * u) * np.exp(-u * k) for f, b, k in ((92, 1, 3), (147, .7, 3.6), (233, .5, 4.4), (411, .25, 6), (736, .12, 8))) * m
    return salle(norme(norme(av) * .55 + coup + norme(ton) * .30), 1.6, 3600, .28)


# ---------------------------------------------------------------- créatures
def cliquetis(d, taux, ton=2200, sec=.004, corps=620, force=None, alea=.35):
    """chitine : des claquements secs, un par un ; taux = claquements par seconde (courbe)"""
    n = int(d * SR); y = np.zeros(n + 4000); r = taux if np.ndim(taux) else np.full(n, float(taux)); p = 0.
    while p < n:
        i = int(p); L = 1400; q = np.arange(L) / SR; f = ton * rng.uniform(.78, 1.25); a = rng.uniform(.45, 1) * (1 if force is None else force[i])
        y[i:i + L] += a * (np.exp(-q / sec) * np.sin(2 * np.pi * f * q) + .55 * np.exp(-q / (sec * .5)) * rng.normal(0, 1, L) + .7 * np.exp(-q / (sec * 3.2)) * np.sin(2 * np.pi * corps * rng.uniform(.9, 1.1) * q)); p += SR / r[i] * (1 + alea * rng.uniform(-1, 1))
    return norme(y[:n])


def gorge(d, f0, formants, souffle=.25, rape=.35, env=None, grave=.5):
    """une voix qui n'est pas humaine : impulsions irrégulières, sous-harmonique, conduit qui bouge"""
    n = int(d * SR); f = f0 * (1 + .035 * np.interp(np.arange(n), np.arange(0, n + 500, 500), rng.normal(0, 1, len(np.arange(0, n + 500, 500))))); ph = np.cumsum(f) / SR; i = ph - np.floor(ph); src = (1 - i) ** 3 * 2 - .5; k = np.floor(ph).astype(int); am = 1 - rape * rng.random(k.max() + 2)[k]
    ph2 = np.cumsum(f * .5) / SR; src = src * am + grave * ((1 - (ph2 % 1)) ** 2 - .33) + souffle * rng.normal(0, 1, n) * (.4 + .6 * (1 - i)); y = np.zeros(n)
    for (c, q, a) in formants: y += a * balaye(src, c if np.ndim(c) else np.full(n, float(c)), q, 'bande')
    return norme(np.tanh(2.4 * norme(y)) * (env if env is not None else 1))


def rale(v=0):
    """tapi dans le noir : un cliquetis lent dans la gorge, une inspiration rauque"""
    d = 2.3 + .2 * v; e = courbe(d, [(0, 0), (.15, .8), (.45, 1), (.62, .35), (.80, .8), (1, 0)]); a = cliquetis(d, courbe(d, [(0, 9), (.4, 26 + 4 * v), (.62, 12), (.85, 34), (1, 8)]), 1500 + 160 * v, .005, 430, e); g = gorge(d, courbe(d, [(0, 58), (.45, 74 - 5 * v), (1, 49)]), [(courbe(d, [(0, 320), (.5, 520), (1, 280)]), .16, 1), (courbe(d, [(0, 1100), (.5, 860), (1, 1250)]), .14, .5)], .5, .6, e)
    air = passe(rng.normal(0, 1, len(e)), 'bandpass', [700, 2600]) * courbe(d, [(0, 0), (.5, 0), (.72, 1), (.95, .1), (1, 0)]); return norme(a * .75 + g * .8 + norme(air) * .22)


def cri(v=0):
    """la charge : ça part du grave, ça déchire, ça retombe"""
    d = 1.35 + .15 * v; e = courbe(d, [(0, 0), (.06, .8), (.28, 1), (.7, .75), (1, 0)]); h = 1 - .13 * v; g = gorge(d, courbe(d, [(0, 130 * h), (.18, 430 * h), (.5, 520 * h), (1, 170 * h)]), [(courbe(d, [(0, 520), (.25, 1250), (.7, 1050), (1, 480)]), .13, 1), (courbe(d, [(0, 1500), (.25, 2700), (.7, 2400), (1, 1300)]), .12, .75), (3600, .2, .22)], .35, .45, e, .8)
    b = gorge(d, courbe(d, [(0, 62), (.3, 96), (1, 48)]), [(420, .2, 1), (900, .2, .4)], .3, .6, e); c = cliquetis(d, courbe(d, [(0, 30), (.5, 74), (1, 22)]), 2600, .003, 800, e); return salle(norme(g * .85 + b * .7 + c * .32), .8, 3800, .16)


def hargne(v=0):
    """le coup porté : un feulement bref, sans voix"""
    d = .42; e = courbe(d, [(0, 0), (.10, 1), (.45, .7), (1, 0)]); g = gorge(d, courbe(d, [(0, 210 - 18 * v), (.3, 290 - 20 * v), (1, 120)]), [(courbe(d, [(0, 900), (.3, 1700), (1, 700)]), .15, 1), (2900, .2, .35)], .7, .5, e, .8); return norme(g * .8 + cliquetis(d, 60, 2300, .003, 700, e) * .5)


def agonie(v=0):
    """la mort : la voix s'effondre, les pattes battent de moins en moins vite"""
    d = 1.7 + .15 * v; e = courbe(d, [(0, 0), (.03, 1), (.35, .8), (.75, .25), (1, 0)]); g = gorge(d, courbe(d, [(0, 420 - 40 * v), (.15, 480 - 40 * v), (.5, 170), (1, 46)]), [(courbe(d, [(0, 1300), (.4, 700), (1, 300)]), .14, 1), (courbe(d, [(0, 2700), (.4, 1700), (1, 900)]), .14, .5)], .45, .6, e, .7)
    c = cliquetis(d, courbe(d, [(0, 60), (.4, 34), (1, 5)]), 1700, .005, 480, courbe(d, [(0, .3), (.4, 1), (1, .5)])); return norme(g * .85 + c * .5)


def pattes(v=0):
    """des griffes sur la tôle : trois ou quatre appuis serrés"""
    d = .34; y = np.zeros(int(d * SR)); t0 = [0, .055, .10, .19][: 4 - v % 2]
    for k, a in enumerate(t0):
        i = int((a + rng.uniform(0, .012)) * SR); L = int(.12 * SR); q = np.arange(L) / SR; g = (1, .55, .8, .45)[k] * (np.exp(-q * 260) * rng.normal(0, 1, L) * .8 + sum(b * np.exp(-q * z) * np.sin(2 * np.pi * f * rng.uniform(.96, 1.04) * q) for f, b, z in ((740, .5, 60), (1330, .4, 80), (2480, .28, 120), (118, .9, 38)))); y[i:i + L] += g[:len(y) - i]
    return norme(y)


def grouillement(d=2.6):
    """la nichée se réveille"""
    e = courbe(d, [(0, 0), (.25, .7), (.6, 1), (1, 0)]); y = sum(cliquetis(d, courbe(d, [(0, 14 + 5 * k), (.6, 44 + 9 * k), (1, 20)]), 1300 + 420 * k, .004, 420 + 90 * k, e) * (.9 - .12 * k) for k in range(5)); return salle(norme(norme(y) * .8 + gorge(d, courbe(d, [(0, 44), (.6, 68), (1, 40)]), [(360, .18, 1), (820, .2, .4)], .4, .6, e) * .8), 1.4, 3000, .3)


def sourd(haut=150, bas=52, tombe=.075, dur=.4):
    """le coup de poing sous un tir : une note grave qui part tout de suite et tombe aussitôt"""
    t = np.arange(int(dur * SR)) / SR; f = bas + (haut - bas) * np.exp(-t / .028)
    return np.sin(2 * np.pi * np.cumsum(f) / SR + .9) * np.exp(-t / tombe)
