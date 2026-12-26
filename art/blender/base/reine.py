"""Ce qui dormait derrière la porte : une étoile repliée, qui s'ouvre en nageoires. Avance vers +x."""
from kit import *


def matieres():
    matiere('chitine', (.06, .02, .017), usure=.15, rug=.72, rouille=.2, crasse=1.2, relief=2, graine=120); matiere('chair', (.105, .024, .018), usure=0, rug=.92, rouille=.25, crasse=1.7, relief=2.4, graine=121); matiere('os', (.26, .17, .11), usure=.1, rug=.8, rouille=.15, crasse=1.4, relief=1.4, graine=122)


def _arc(a, b, c, n): return [tuple((1 - t) ** 2 * p + 2 * t * (1 - t) * q + t * t * r for p, q, r in zip(a, b, c)) for t in (i / n for i in range(n + 1))]


def nageoire(s, x, z, l, fl, haut):
    """une aile : cinq doigts d'os courbes, la chair tendue entre eux, déchirée au bord"""
    D = []
    for k in range(5):
        t = k / 4; a = -.15 + t * 1.15; L = l * (1 - .32 * abs(t - .3)); p0 = (x - t * 5.5, s * 1.6, z); fin = (x - t * 5.5 - math.sin(a) * L, s * (1.6 + math.cos(a) * L), z + fl * (1 - t * .5)); D.append(_arc(p0, (p0[0] - math.sin(a) * L * .35, s * (1.6 + math.cos(a) * L * .55), z + haut), fin, 9))
        for i in range(9): r = .42 * (1 - i / 10.5) * (1.25 if k == 0 else .8); T(D[k][i], D[k][i + 1], r, 'os' if k == 0 else 'chitine', 6)
        if k == 0: [H([(q[0] + d, q[1], q[2] + e) for d, e in ((-.3, .3), (.3, .3), (0, .55))] + [(q[0] + 1.1, q[1] + s * .7, q[2] + 1.3)], 'os', .03) for q in D[0][2:8:2]]
    for k in range(4):
        for i in range(1, 9):
            m = min(9, i + 1); bas = .4 if i > 6 else .04                          # le creux du bord libre
            q = [D[k][i], D[k][m], D[k + 1][m], D[k + 1][i]]; c = [sum(v[j] for v in q) / 4 for j in range(3)]; c[2] -= bas
            for u, v in ((0, 1), (1, 2), (2, 3), (3, 0)):
                if i == 8 and u == 1 and (k + i) % 2: continue
                H([tuple(w) for w in (q[u], q[v], c)] + [(w[0], w[1], w[2] - .1) for w in (q[u], q[v], c)], 'chair', 0)


def reine():
    matieres(); N = 15
    def ligne(i): t = i / (N - 1); return 13 - t * 34, 1.1 * math.sin(t * 5.2) * (1 - t) - t * 1.5, (.9 + 2.9 * math.sin(min(1, t * 1.55 + .12) * math.pi) ** .8 * (1 - t * .55)) * (1 - t * .62)
    for i in range(N):                                                          # les plaques du dos se recouvrent
        x, z, r = ligne(i); x2, z2, r2 = ligne(min(N - 1, i + 1)); dx = 34 / (N - 1)
        H([(x + e * dx, math.cos(a) * r * k, z + math.sin(a) * r * k * .86) for e, k in ((.55, .8), (-.75, 1.12)) for a in (j * math.pi / 7 - .35 for j in range(8))] + [(x - .9 * dx, 0, z + r * 1.32)], 'chitine', .14)
        H([(x + e * dx, math.cos(a) * r * .8, z + math.sin(a) * r * .72) for e in (.5, -.6) for a in (j * math.pi / 5 for j in range(10))], 'chair', .1)
        if 3 <= i <= 9:                                                          # le coeur, entre les côtes
            [H([(x + R.uniform(-.95, .95), s * r * R.uniform(.78, .98), z - r * .1 + R.uniform(-.75, .6)) for _ in range(11)], 'braise', .04) for s in (-1, 1)]
            for s in (-1, 1): p = _arc((x + dx * .5, s * r * .7, z + r * .7), (x + dx * .3, s * r * 1.5, z), (x + dx * .5, s * r * .25, z - r * .95), 6); [T(p[j], p[j + 1], .24, 'os', 6) for j in range(6)]
    x, z, r = ligne(0)
    H([(x + 1, s * 1.5, z + .9) for s in (-1, 1)] + [(x + 1, s * 1.2, z - .8) for s in (-1, 1)] + [(x + 6.4, s * .35, z - .5) for s in (-1, 1)] + [(x + 3.4, s * .9, z + 1.2) for s in (-1, 1)] + [(x + 6.2, 0, z)], 'os', .16)
    for s in (-1, 1):                                                            # la couronne, les yeux, les mandibules
        [H([(x + 3.6 - i * .8, s * (1.0 + i * .12), z + .55 + (i % 2) * .4), (x + 3.2 - i * .8, s * (1.12 + i * .12), z + .5 + (i % 2) * .4), (x + 3.4 - i * .8, s * (1.05 + i * .12), z + .85 + (i % 2) * .4), (x + 3.4 - i * .8, s * (1.35 + i * .12), z + .65 + (i % 2) * .4)], 'temoin', .02) for i in range(4)]
        for j in range(5):
            p = _arc((x + 1.6 - j * .3, s * (.35 + j * .32), z + 1), (x - .5 - j, s * (1 + j * 1.1), z + 5.4 - j * .7), (x - 7.5 + j * .6, s * (1.4 + j * 1.5), z + 6.8 - j * 1.3), 7); [T(p[k], p[k + 1], .34 * (1 - k / 7.6), 'os', 6) for k in range(7)]
        p = _arc((x + 3, s * 1, z - .6), (x + 7, s * 2.6, z - 1.6), (x + 8.6, s * .3, z - 1.7), 6); [T(p[k], p[k + 1], .36 * (1 - k / 7), 'chitine', 6) for k in range(6)]
        nageoire(s, 7.5, .9, 19, 5.5, 7); nageoire(s, .5, .3, 14.5, 1, 4.4); nageoire(s, -6, -.6, 9.5, -2.4, 1.6)
        for j in range(4):                                                       # ce qui traîne derrière
            y = s * (.5 + j * .5); p = _arc((-15 - j, y * .6, -1.6), (-22 - j * 2, y * 2.6, -4 + j), (-31 - j * 2.4, y * 1.6, -1 - j * 1.4), 10); [T(p[k], p[k + 1], .3 * (1 - k / 11), 'chair' if j % 2 else 'chitine', 5) for k in range(10)]
    return [partie('n')]
