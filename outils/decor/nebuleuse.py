# Nébuleuse du Phare (assets/phare/nebuleuse.webp) : bruit déformé par lui-même, éclairé par la
# lanterne (haut du centre) et par une étoile cuivre à droite. python3 outils/decor/nebuleuse.py
import numpy as np
from PIL import Image
L, H = 2560, 1440
al = np.random.default_rng(2611)

def bruit(x, y, graine):
    t = np.random.default_rng(graine).random((256, 256), dtype=np.float32)
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - xi, y - yi
    fx, fy = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    g = lambda a, b: t[b & 255, a & 255]
    return (g(xi, yi) * (1 - fx) + g(xi + 1, yi) * fx) * (1 - fy) + (g(xi, yi + 1) * (1 - fx) + g(xi + 1, yi + 1) * fx) * fy

def fbm(x, y, graine, n=7, crete=False, dur=.46):
    s, a, tot = 0, .5, 0
    for k in range(n):
        b = bruit(x, y, graine + k)
        if crete: b = 1 - np.abs(2 * b - 1)
        s, tot = s + a * b, tot + a
        x, y, a = x * 1.93 * .8 - y * 1.93 * .6 + 7.1, x * 1.93 * .6 + y * 1.93 * .8 + 3.7, a * dur
    return s / tot

lisse = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
X, Y = np.meshgrid(np.arange(L) / H, np.arange(H) / H)
x, y = X * 2.1, Y * 2.1
q1, q2 = fbm(x, y, 11), fbm(x + 5.2, y + 1.3, 21)
r1, r2 = fbm(x + 1.5 * q1, y + 1.5 * q2, 31, 5, dur=.4), fbm(x + 1.5 * q1 + 8, y + 1.5 * q2 + 3, 41, 5, dur=.4)
f = fbm(x + 1.6 * r1, y + 1.6 * r2, 51, dur=.5)
large = fbm(x + 1.6 * r1, y + 1.6 * r2, 51, 4, dur=.42)
fil = fbm(x * .9 + 1.8 * r2, y * .9 + 1.8 * r1, 61, 6, crete=True, dur=.42)
nuage = lisse(.3, .7, f)
# Relief : la pente vers la lumière éclaire les bords des nuages.
lx, ly = .89, .2
gy, gx = np.gradient(large)
d = np.hypot(X - lx, Y - ly) + 1e-3
rel = np.clip(-(gx * (X - lx) + gy * (Y - ly)) / d * 260, -1, 1)
lum = np.exp(-(d / .42) ** 1.5)
etoile = np.exp(-(np.hypot((X - 1.6) * .9, Y - .42) / .42) ** 1.6)
c = lambda *v: np.array(v, dtype=np.float32) / 255
bleu, cuivre, braise, clair, nuit = c(38, 78, 84), c(178, 84, 38), c(96, 34, 20), c(255, 190, 120), c(17, 23, 29)
m = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]
chaud = lisse(.3, .75, r2 * .7 + .5 * etoile + .35 * lum)
teinte = m(np.broadcast_to(bleu, (H, L, 3)), braise, lisse(.38, .62, r1))
teinte = m(teinte, cuivre, chaud)
im = m(np.broadcast_to(nuit, (H, L, 3)), teinte, nuage * (.42 + .3 * lum + .3 * etoile))
im = im * (1 + .4 * rel * nuage)[..., None]
im = im + clair * ((lum ** 2 * .3 + etoile ** 2 * .22) * (.35 + .9 * nuage) + .2 * np.clip(rel, 0, 1) * nuage * (lum + etoile) + .1 * fil ** 5 * nuage)[..., None]
# Poussière sombre devant la lumière, bas de l'image assombri : la station se détache.
im = im * (1 - .6 * lisse(.5, .78, fbm(x * 1.2 + 3 * q2 + 9, y * 1.2 + 9, 71, 6)))[..., None]
im = im * (1 - .38 * lisse(.6, 1.1, Y))[..., None]
# Étoiles.
et = np.zeros((H, L), np.float32)
for _ in range(1500):
    ex, ey, e = al.integers(2, L - 2), al.integers(2, H - 2), al.random() ** 5
    et[ey, ex] += .25 + e
    if e > .35: et[ey, ex - 1:ex + 2] += e * .4; et[ey - 1:ey + 2, ex] += e * .4
im = im + (et * (1 - .85 * nuage))[..., None] * c(255, 236, 214)
im = np.clip(im, 0, None); im = im / (1 + .28 * im) * 1.16
im = im + (al.random((H, L, 1)) - .5) / 90
Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)).save('assets/phare/nebuleuse.webp', quality=82, method=6)
