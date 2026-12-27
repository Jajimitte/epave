"""Les ennemis de l'espace, sculptés : l'essaim se blinde avec ce qu'il a tué. Avance vers +x, z en haut.

Vus de haut et petits : chacun tient en une forme (faux, coque de bernard-l'ermite, poisson-lanterne, raie),
os clair au bord, chitine sombre au milieu, chair qui rougeoie dans les fentes. Rien de rond ni de mouillé.
Chaque fonction rend [('corps', objet)] ; SOUPLE[nom](x, y, z) : ce qui ondule (0 à 1), écrit avec les sommets.
"""
from coques import *

E_K = .5                                 # une unité de modèle = 0,5 : même grain que les vaisseaux
CHAIRS = {}


def matieres_c(g, chit=(.060, .034, .028), os=(.40, .32, .21), chair=(.16, .026, .016), veine=1.):
    kit.K = E_K; communs(g); im = panneaux(g)
    matiere('chitine', chit, usure=.52, rug=.6, rouille=.35, crasse=1.1, fond=tuple(c * .8 for c in os), nu_metal=0, appret=tuple(c * 1.9 for c in chit), graine=g + 60, relief=1.2, poussiere=.08)
    matiere('os', os, usure=.34, rug=.62, rouille=.4, crasse=1.3, fond=tuple(c * .7 for c in os), nu_metal=0, appret=(.12, .07, .035), graine=g + 63, relief=1.2, poussiere=0)
    matiere('chair', chair, usure=.1, rug=.5, rouille=.5, crasse=1.4, fond=tuple(c * 1.6 for c in chair), nu_metal=0, appret=tuple(c * .5 for c in chair), graine=g + 66, relief=2, poussiere=0)
    for i, (n, c) in enumerate((('tole', (.24, .225, .185)), ('tole_r', (.22, .05, .02)), ('tole_o', (.40, .19, .03)), ('tole_n', (.055, .057, .058)))): matiere(n, c, usure=.68, rug=.62, rouille=.95, crasse=1.1, graine=g + 70 + i * 3, poussiere=.05); toler(n, im, .9)
    for n, s in F.m_sorties.items():       # la couche « ombre » porte ici la lueur : les veines de la chair
        nt = MATS[n].node_tree; q = F.N(nt); r = s['orm'].node.inputs[0]
        for l in list(r.links): nt.links.remove(l)
        r.default_value = 0.
        if n == 'chair':
            co = q.n('ShaderNodeTexCoord').outputs['Object']; v = q.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); v.inputs['Scale'].default_value = 5.5; q.lier(co, v.inputs['Vector'])
            q.lier(q.m('MULTIPLY', q.m('ADD', q.rampe(v.outputs[0], .09, .0), .14), q.m('MULTIPLY', q.rampe(q.bruit(co, 3, 3, .5), .3, .6), veine)), r)


def O(a, b, r0, r1, mat, haut=1.35, ventre=1.25, t=.3): return F.osselet([q * E_K for q in a], [q * E_K for q in b], r0 * E_K, r1 * E_K, mat, haut, ventre, t)


def patte(P, r, mat='chitine', bout='os'):
    """segments anguleux, une épine au coude, une griffe au bout"""
    n = len(P) - 1
    for i in range(n):
        k0, k1 = r * (1 - i * .24), r * (1 - (i + 1) * .24); fin = i == n - 1
        O(P[i], P[i + 1], k0, r * .1 if fin else k1 * .8, bout if fin else mat)
        if i == 1: x, y, z = P[i]; s = 1 if y > 0 else -1; H([(x + dx, y + dy, z + dz) for dx, dy, dz in ((-r * .8, 0, 0), (r * .8, 0, 0), (0, -r * .7, 0), (0, r * .7, 0), (0, 0, -r * .8), (-r * .6, s * r * .8, r * 1.9))], 'os', .02)


def faux(P, r, mat='os'):
    """lame courbe : points le long du fil, tranchant vers l'intérieur"""
    for i, (a, b) in enumerate(zip(P, P[1:])):
        n = len(P) - 1; w0, w1 = r * (1 - i / n) + .02, r * (1 - (i + 1) / n) + .02; s = -1 if a[1] > 0 else 1
        H([(a[0], a[1], a[2] + w0 * .45), (a[0], a[1], a[2] - w0 * .45), (a[0] - w0 * .3, a[1] + s * w0 * 1.5, a[2]), (a[0], a[1] - s * w0 * .5, a[2]), (b[0], b[1], b[2] + w1 * .45), (b[0], b[1], b[2] - w1 * .45), (b[0] - w1 * .3, b[1] + s * w1 * 1.5, b[2]), (b[0], b[1] - s * w1 * .5, b[2])], mat, .012)


def ecaille(x, l, w, z, h, mat, crete=.0, recul=.35):
    """plaque dorsale en toit, relevée vers l'arrière, qui recouvre la suivante"""
    H([(x + l * .5, s * w * .62, z) for s in (-1, 1)] + [(x - l * .5, s * w, z - h * .1) for s in (-1, 1)] + [(x + l * .4, s * w * .3, z + h * .62) for s in (-1, 1)] + [(x - l * .5 - recul * .5, s * w * .38, z + h) for s in (-1, 1)] + [(x - l * .5 - recul, 0, z + h + crete)], mat, .035)


def bande(x, l, w, z, h): H([(x + a * l * .5, s * w * q, z + b * h) for a in (-1, 1) for s in (-1, 1) for q, b in ((1, 0), (.7, .55), (.75, -.6))], 'chair', .06)


def trainee(x, z, n, l, w, r=.13, mats=('chair', 'chitine')):
    """ce qui ondule derrière"""
    for i in range(n):
        q = (i - (n - 1) / 2) / max(1, (n - 1) / 2); P = [(x, q * w * .25, z), (x - l * .33, q * w * .55, z + .14), (x - l * .68, q * w * .85, z), (x - l * (1 - .18 * (i % 2)), q * w, z - .1)]
        for k, (a, b) in enumerate(zip(P, P[1:])): O(a, b, r * (1 - k * .28), r * (.74 - k * .28) if k < 2 else .02, mats[i % 2], 1.1)


def ferraille(x0, x1, w, z, n, mats=('tole', 'tole_r', 'tole_n', 'acier')):
    for i in range(n): B(R.uniform(x0, x1), R.uniform(-w, w), z + R.uniform(-.05, .05), R.uniform(.2, .55), R.uniform(.15, .4), R.uniform(.1, .22), R.choice(mats), .03, rx=R.uniform(-16, 16), ry=R.uniform(-16, 16), rz=R.uniform(0, 90))


def eclat(x, y, z, l, w, mat, rx=0, ry=0, rz=0, e=.12):
    """tôle arrachée, bords irréguliers"""
    from mathutils import Euler
    M = Euler([math.radians(q) for q in (rx, ry, rz)]).to_matrix(); P = []
    for i in range(7): a = i * math.tau / 7 + R.uniform(-.25, .25); k = R.uniform(.78, 1.08); P.append((math.cos(a) * l * .5 * k, math.sin(a) * w * .5 * k))
    H([tuple(M @ Vector((p[0] * c, p[1] * c, d)) + Vector((x, y, z))) for d, c in ((0, 1), (e, .96)) for p in P], mat, .02)


# ------------------------------------------------------------------- secteur 1 : la meute
def essaim_essaim():
    matieres_c(311)
    for i in range(6): x = 1.0 - i * .52; w = (.86, 1.0, .98, .86, .68, .48)[i]; bande(x, .6, w * .86, .05, .5); ecaille(x, .62, w, .22, .5, 'chitine' if i not in (2,) else 'tole_o', .3)
    for s in (-1, 1):
        for i in range(4): x = .8 - i * .55; H([(x + .2, s * .72, .3), (x - .3, s * .78, .3), (x - .1, s * .72, .5), (x - .75, s * 1.32, .5 - i * .05), (x - .1, s * .8, .15)], 'os', .015)   # épines de flanc
    # tête : un coin d'os, bas, large
    H([(1.2, s * .72, .5) for s in (-1, 1)] + [(1.2, s * .55, .82) for s in (-1, 1)] + [(2.0, s * .62, .42) for s in (-1, 1)] + [(2.75, s * .16, .18) for s in (-1, 1)] + [(1.2, s * .6, -.05) for s in (-1, 1)] + [(2.5, s * .2, -.02) for s in (-1, 1)] + [(1.7, 0, .86)], 'os', .05)
    H([(1.9, s * .5, .5) for s in (-1, 1)] + [(1.2, s * .4, .78) for s in (-1, 1)] + [(2.45, s * .14, .34) for s in (-1, 1)] + [(1.0, 0, 1.12), (1.6, 0, .98)], 'chitine', .03); bande(1.85, .8, .42, -.1, .3)
    for s in (-1, 1):
        H([(1.35, s * .5, .7), (1.1, s * .66, .6), (1.2, s * .4, .8), (-.1, s * 1.15, 1.5)], 'os', .012); faux([(2.2, s * .42, .05), (2.85, s * .72, .05), (3.3, s * .5, 0), (3.42, s * .16, -.05)], .15)
        O((.95, s * .6, .2), (.75, s * 1.55, 1.0), .24, .2, 'chitine'); O((.75, s * 1.55, 1.0), (1.9, s * 2.25, .85), .24, .17, 'chitine'); H([(.5, s * 1.4, .9), (.95, s * 1.4, 1.1), (.6, s * 1.75, .95), (.95, s * 1.75, 1.1), (.15, s * 1.75, 1.6)], 'os', .02)
        faux([(1.7, s * 2.2, .85), (2.6, s * 2.45, .6), (3.4, s * 2.15, .25), (4.0, s * 1.45, -.1)], .34)
        for i in range(3): patte([(.25 - i * .6, s * .7, .1), (-.05 - i * .72, s * (1.6 - i * .12), .8), (-.55 - i * .95, s * (2.45 - i * .22), -.35)], .19)
    eclat(-.35, .5, .86, .95, .6, 'tole', 32, -14, 10); eclat(-1.1, -.42, .72, .8, .5, 'tole_r', -30, -16, -14); trainee(-1.7, .1, 5, 2.9, 1.3); return [('corps', partie('corps'))]


def essaim_garde():
    """un drone de guerre que la chair conduit : canon d'un côté, faux de l'autre"""
    matieres_c(322)
    bl([(-1.9, -.8), (.3, -1.15), (1.6, -.6), (1.6, .6), (.3, 1.15), (-1.9, .8)], -.55, .85, 'tole', haut=.32, bas=.3, pan=.06); pl([(-.2, -.75), (1.1, -.42), (1.1, .42), (-.2, .75)], .82, .14, 'tole_o', pan=.03); pl(rc(-1.6, -.6, -.4, .1), .8, .16, 'tole_n', pan=.03)
    T((1.0, 0, .2), (3.3, 0, .2), .24, 'acier', 10); T((1.3, 0, .2), (2.2, 0, .2), .4, 'tole_n', 8, .04); [T((2.25 + i * .24, 0, .2), (2.35 + i * .24, 0, .2), .38, 'acier', 8, .02) for i in range(3)]; H([(x, y, z + .2) for x in (3.05, 3.65) for y in (-.36, .36) for z in (-.27, .27)], 'tole_n', .05)
    # anneau de propulsion, un quart arraché
    for i in range(11):
        a, b = math.radians(52 + i * 24), math.radians(52 + (i + 1) * 24 - 2.5)
        H([(math.cos(q) * r - .3, math.sin(q) * r, z) for q in (a, b) for r, z in ((2.3, -.22), (2.9, -.16), (2.3, .22), (2.85, .2))], ('tole', 'tole_n', 'tole', 'tole_r')[i % 4], .035)
        if i in (1, 5, 9): O((math.cos(a) * .9 - .3, math.sin(a) * .9, 0), (math.cos(a) * 2.4 - .3, math.sin(a) * 2.4, 0), .2, .16, 'acier'); T((math.cos(a) * 2.6 - .3, math.sin(a) * 2.6, -.3), (math.cos(a) * 2.6 - .3, math.sin(a) * 2.6, .36), .3, 'acier', 8, .03)
    ferraille(-1.6, .6, .8, .95, 16)
    # la chair : elle sort par l'arrière et coiffe le dos
    for i in range(5): x = -.1 - i * .5; w = (.5, .72, .8, .66, .45)[i]; bande(x, .55, w * 1.1, .85, .42); ecaille(x, .6, w, 1.0, .42, 'chitine', .35)
    for s in (-1, 1):
        O((1.2, s * .5, .3), (1.6, s * .8, .75), .16, .1, 'chair'); O((1.6, s * .8, .75), (2.6, s * .34, .4), .12, .05, 'chair'); O((-.4, s * .8, .7), (.1, s * 1.75, 1.35), .28, .2, 'chitine'); O((.1, s * 1.75, 1.35), (1.4, s * 2.45, .9), .24, .16, 'chitine')
        faux([(1.2, s * 2.4, .9), (2.3, s * 2.75, .6), (3.2, s * 2.3, .2), (3.7, s * 1.5, -.1)], .36); H([(-.1, s * 1.6, 1.2), (.3, s * 1.6, 1.4), (0, s * 1.95, 1.2), (.3, s * 1.95, 1.4), (-.6, s * 2.0, 2.0)], 'os', .02)
        for i in range(3): H([(-.4 - i * .55, s * .5, 1.2), (-.8 - i * .55, s * .5, 1.2), (-.6 - i * .55, s * .66, 1.1), (-1.15 - i * .5, s * 1.0, 1.75 - i * .12)], 'os', .012)
        patte([(-1.2, s * .8, .1), (-1.8, s * 1.7, .5), (-2.7, s * 2.1, -.6)], .2, 'chair')
    trainee(-2.0, .2, 7, 3.0, 2.0, .16); return [('corps', partie('corps'))]


# ------------------------------------------------------------------- secteur 2 : ceux qui habitent les épaves
def _crabe(rang):
    k = 1.32 if rang else 1.; 
    bande(.35, 2.4 * k, .85 * k, .1, .62)
    H([(1.0 * k, s * .8 * k, .35) for s in (-1, 1)] + [(1.9 * k, s * .35 * k, .3) for s in (-1, 1)] + [(1.0 * k, s * .6 * k, -.2) for s in (-1, 1)] + [(1.75 * k, s * .3 * k, 0) for s in (-1, 1)] + [(1.0 * k, 0, .72)], 'os', .05)
    for s in (-1, 1):
        for i in range(4): x = (.85 - i * .6) * k; q = (.45 - i * .32) * k; patte([(x, s * .75 * k, .1), (x + q, s * 1.75 * k, .95 * k), (x + q * 1.7, s * 2.55 * k, .1), (x + q * 2.1, s * 3.0 * k, -.75)], .25 * k, 'chitine' if i % 2 else 'chair')
        # pinces : inégales
        g = 1.25 if s > 0 else .85; O((1.3 * k, s * .55 * k, .1), (2.1 * k, s * 1.25 * k, .35), .24 * k, .2 * k, 'chitine')
        H([(2.0 * k, s * (1.25 * k - .28 * g), .35), (2.0 * k, s * (1.25 * k + .34 * g), .35), (2.2 * k, s * 1.25 * k, .35 + .3 * g), (2.2 * k, s * 1.25 * k, .1), (2.9 * k, s * (1.1 * k + .34 * g), .3), (2.8 * k, s * (1.1 * k - .2 * g), .3), (2.8 * k, s * 1.1 * k, .5)], 'os', .04)
        faux([(2.75 * k, s * (1.1 * k + .25 * g), .3), (3.3 * k, s * (1.0 * k + .2 * g), .22), (3.75 * k, s * .72 * k, .1)], .22 * g); faux([(2.7 * k, s * (1.1 * k - .28 * g), .25), (3.2 * k, s * .55 * k, .15)], .14 * g)


def squatteurs_essaim():
    """un morceau de coque : il s'est plié dedans"""
    matieres_c(333, chit=(.075, .045, .028), chair=(.17, .045, .014)); _crabe(0)
    H([(-1.9, -.9, .35), (.6, -1.35, .3), (1.05, -.5, .5), (.9, .8, .5), (-.5, 1.3, .35), (-2.1, .7, .4), (-1.6, -.45, 1.35), (.3, -.7, 1.3), (.4, .5, 1.35), (-1.7, .45, 1.45)], 'tole', .06)
    pl([(-1.4, -.4), (.1, -.62), (.2, .35), (-1.4, .4)], 1.36, .12, 'tole_o', pan=.025, pente=(-.04, 0)); eclat(-.2, 1.0, .9, 1.5, .7, 'tole_r', -42, 0, 8); eclat(-1.3, -.95, .85, 1.1, .6, 'tole_n', 44, 0, -8); T((-2.3, .3, .85), (-1.4, .3, .85), .42, 'acier', 10, .05); T((-2.33, .3, .85), (-2.2, .3, .85), .47, 'tole_n', 10, .03)
    ferraille(-1.4, .2, .5, 1.42, 7); [T((-1.0 + i * .3, -.5, 1.35), (-1.05 + i * .3, -.55, 1.9 + (i % 2) * .4), .035, 'acier', 5) for i in range(3)]
    for i in range(4): C([(-1.9, -.5 + i * .3, .7), (-2.6, -.7 + i * .45, .6), (-3.2 - i * .12, -.8 + i * .55, .3)], .06, 'gomme' if i % 2 else 'rouge')
    return [('corps', partie('corps'))]


def squatteurs_garde():
    """toute une proue, et sa tourelle qui marche encore"""
    matieres_c(344, chit=(.075, .045, .028), chair=(.17, .045, .014)); _crabe(1)
    bl([(-2.8, -1.3), (.6, -1.95), (1.9, -.9), (1.8, .95), (.3, 1.95), (-2.9, 1.2)], .3, 1.35, 'tole', haut=.5, bas=.1, mi=.35, pan=.07)
    pl([(-2.3, -.9), (-.9, -1.15), (-.9, .2), (-2.3, .2)], 1.3, .15, 'tole_r', pan=.03); pl([(-2.2, .4), (-.9, .4), (-.9, 1.2), (-2.0, .95)], 1.3, .15, 'tole_n', pan=.03); eclat(.6, -1.55, .95, 1.8, .8, 'tole_n', 36, 0, -14); eclat(-1.6, 1.4, .95, 1.7, .8, 'tole_o', -38, 0, 10)
    T((.2, 0, 1.25), (.2, 0, 1.55), .95, 'tole_n', 10, .05); bl([(-.75, -.6), (.9, -.7), (1.3, -.35), (1.3, .35), (.9, .7), (-.75, .6)], 1.5, 2.15, 'tole_o', haut=.22, bas=.08, mi=.3, pan=.05); pl(rc(-.5, -.35, .4, .35), 2.13, .1, 'tole', pan=.02)
    for s in (-1, 1): T((1.2, s * .28, 1.78), (3.0, s * .28, 1.78), .13, 'acier', 8); T((1.3, s * .28, 1.78), (2.0, s * .28, 1.78), .21, 'tole_n', 8, .03); H([(x, s * .28 + y, 1.78 + z) for x in (2.85, 3.3) for y in (-.2, .2) for z in (-.17, .17)], 'tole_n', .03)
    T((-3.5, -.5, .8), (-2.5, -.5, .8), .62, 'acier', 10, .06); T((-3.55, -.5, .8), (-3.35, -.5, .8), .7, 'tole_n', 10, .04); ferraille(-2.2, -.6, 1.0, 1.42, 14)
    for s in (-1, 1): O((-.6, s * .6, 1.3), (-.1, s * .75, 1.7), .2, .1, 'chair'); O((-1.8, s * .9, 1.2), (-.7, s * .4, 1.55), .18, .08, 'chair')
    for i in range(5): C([(-2.6, -.2 + i * .25, .7), (-3.5, 0 + i * .4, .6), (-4.2 - (i % 2) * .4, .1 + i * .45, .3)], .07, 'gomme' if i % 2 else 'rouge')
    return [('corps', partie('corps'))]


# ------------------------------------------------------------------- secteur 3 : les lampes des grands fonds
def _poisson(rang):
    k = 1.3 if rang else 1.
    # corps : des plaques minces sur une cage de côtes, ouverte sur le flanc
    for i in range(6 + rang): x = (.7 - i * .48) * k; w = (.92, .95, .84, .68, .5, .34, .22)[i] * k; H([(x + a * .2 * k, s * w * q * .8, z * k) for a in (-1, 1) for s in (-1, 1) for q, z in ((.9, 0), (.55, .5), (.6, -.4))], 'chair', .05); ecaille(x, .52 * k, w * .66, .42 * k, .3 * k, 'chitine', .22 * k, .3 * k)
    for i in range(7): x = (.75 - i * .4) * k; w = (1.0, 1.05, .96, .82, .66, .5, .36)[i] * k; [faux([(x, s * w * .5, .55 * k), (x - .12, s * w * 1.12, .15), (x - .28, s * w * .85, -.4 * k)], .13 * k) for s in (-1, 1)]
    # la gueule : une cage de dents
    H([(.9 * k, s * .8 * k, .5 * k) for s in (-1, 1)] + [(1.95 * k, s * .72 * k, .42 * k) for s in (-1, 1)] + [(2.3 * k, s * .3 * k, .4 * k) for s in (-1, 1)] + [(1.0 * k, s * .45 * k, .92 * k) for s in (-1, 1)] + [(1.9 * k, s * .3 * k, .66 * k) for s in (-1, 1)], 'os', .05)
    H([(1.0 * k, s * .85 * k, -.3 * k) for s in (-1, 1)] + [(2.2 * k, s * .8 * k, -.42 * k) for s in (-1, 1)] + [(2.65 * k, s * .3 * k, -.4 * k) for s in (-1, 1)] + [(1.0 * k, s * .6 * k, -.6 * k) for s in (-1, 1)] + [(2.3 * k, s * .4 * k, -.62 * k) for s in (-1, 1)], 'os', .05); bande(1.4 * k, 1.0 * k, .62 * k, 0, .4 * k)
    for i in range(11):
        t = -1.25 + i * .25; x, y = (1.55 + math.cos(t) * .85) * k, math.sin(t) * .82 * k; l = (.6 + (i % 3) * .2) * k
        for haut in (0, 1): z = (.38 if haut else -.38) * k; d = -1 if haut else 1; xx = x + (.0 if haut else .22 * k); H([(xx + a * .07 * k, y + b * .07 * k, z) for a in (-1, 1) for b in (-1, 1)] + [(xx + .1 * k, y * 1.03, z + d * l * (.8 if haut else 1))], 'os', 0)
    # tige et lampe
    P = [(.7 * k, 0, .95 * k), (1.3, 0, 1.75 * (1.15 if rang else 1)), (2.2, 0, 1.95), (3.0, 0, 1.55)]; [O(a, b, .13 - i * .03, .1 - i * .03, 'chitine') for i, (a, b) in enumerate(zip(P, P[1:]))]; H([(3.0 + math.cos(a) * r, math.sin(a) * r, 1.36 + z) for a in (j * math.pi / 3 for j in range(6)) for r, z in ((.2, .1), (.24, -.05), (.12, -.2))], 'fenetre', .02); H([(3.0 + math.cos(a) * r, math.sin(a) * r, 1.36 + z) for a in (j * math.pi / 3 for j in range(6)) for r, z in ((.27, .1), (.1, .3))], 'acier', .01)
    # nageoires : rayons d'os, voile déchirée entre eux
    for s in (-1, 1):
        for (x0, l, a0, n) in ((.35, 2.5 * k, .1, 5), (-1.1 * k, 1.6 * k, .55, 4)):
            D = [(x0 * k - j * .24, s * .7 * k * (1 - .1 * j), .12) for j in range(n)]; Q = [(x0 * k - j * .24 - math.sin(a0 + j * .26) * l * (1 - .1 * j), s * (.7 * k + math.cos(a0 + j * .26) * l * (1 - .1 * j)), -.05 + .25 * (1 - j / n)) for j in range(n)]
            for j in range(n):
                O(D[j], Q[j], .1 * k, .02, 'os')
                if j < n - 1: a, b, c, d = D[j], D[j + 1], [D[j + 1][q] * .22 + Q[j + 1][q] * .78 for q in range(3)], [D[j][q] * .16 + Q[j][q] * .84 for q in range(3)]; m = [(c[q] + d[q]) / 2 * .82 + (a[q] + b[q]) / 2 * .18 for q in range(3)]; H([(*p[:2], p[2] + e) for p in (a, b, c, m) for e in (-.02, .03)], 'chitine', 0); H([(*p[:2], p[2] + e) for p in (a, d, m) for e in (-.02, .03)], 'chitine', 0)
    [H([(( .3 - i * .5) * k + dx, dy, .85 * k - i * .07) for dx, dy in ((.2, 0), (-.2, .05), (-.2, -.05))] + [((-.25 - i * .5) * k, 0, (1.55 - i * .14) * k)], 'os', .01) for i in range(4)]
    trainee(-1.9 * k, 0, 7 if rang else 5, 2.6, 1.3 * k, .12, ('chitine', 'chair'))


def abyssaux_essaim(): matieres_c(355, chit=(.040, .058, .062), os=(.42, .38, .28), chair=(.022, .075, .085)); _poisson(0); return [('corps', partie('corps'))]
def abyssaux_garde(): matieres_c(366, chit=(.040, .058, .062), os=(.42, .38, .28), chair=(.022, .075, .085)); _poisson(1); eclat(-.6, .5, .95, 1.4, .8, 'tole', -28, -8, 12); eclat(-1.5, -.4, .8, 1.1, .7, 'tole_n', 26, -10, -10); return [('corps', partie('corps'))]


# ------------------------------------------------------------------- secteur 4 : ce qui manque dans le ciel
def _ombre(rang):
    L = 1.25 if rang else 1.
    H([(2.6, 0, .1), (1.6, .5, .1), (1.6, -.5, .1), (-2.2, .3, 0), (-2.2, -.3, 0), (.2, .85, .1), (.2, -.85, .1), (.9, .25, .62), (.9, -.25, .62), (-1.6, 0, .55), (0, 0, -.4)], 'chitine', .06); bande(-.4, 2.6, .5, .22, .5)
    for i in range(5): ecaille(1.1 - i * .62, .6, (.55, .62, .55, .42, .28)[i], .42, .34, 'chitine', .4)
    for s in (-1, 1):
        # ailes en lames : trois plumes de lame, tranchantes, qui se chevauchent
        for i, (x0, x1, y1, w) in enumerate(((1.0, -1.7, 3.5, 1.15), (.1, -2.9, 2.9, 1.0), (-.8, -3.7, 2.0, .8))):
            y1 *= L; H([(x0, s * .45, .22 - i * .08), (x0 - w, s * .45, .22 - i * .08), (x0, s * .45, .02 - i * .08), (x0 - w, s * .45, .02 - i * .08), (x0 * .55 + x1 * .45 + .55, s * y1 * .62, .3 - i * .1), (x0 * .5 + x1 * .5 - .4, s * y1 * .5, .16 - i * .1), (x1, s * y1, -.05 - i * .1)], 'chitine', .025)
            O((x0 - .1, s * .5, .3 - i * .08), (x0 * .55 + x1 * .45 + .5, s * y1 * .62, .34 - i * .1), .12, .07, 'os'); O((x0 * .55 + x1 * .45 + .5, s * y1 * .62, .34 - i * .1), (x1 - .1, s * y1 * 1.02, -.05 - i * .1), .08, .02, 'os')
        faux([(1.7, s * .35, .1), (2.6, s * .85 * L, .15), (3.4, s * .75 * L, .05), (3.9, s * .3, -.1)], .2); H([(1.3, s * .4, .5), (1.0, s * .55, .45), (1.1, s * .3, .62), (-.3, s * 1.0, 1.25)], 'os', .01)
        if rang: O((1.3, s * .55, .4), (1.5, s * 1.45, 1.05), .18, .14, 'chitine'); faux([(1.4, s * 1.4, 1.05), (2.2, s * 1.9, .9), (2.9, s * 1.7, .6), (3.4, s * 1.2, .3)], .24); O((.4, s * .5, .5), (-.4, s * 1.2, 1.2), .15, .02, 'os')
    trainee(-2.2, .1, 7 if rang else 5, 2.9, 1.5, .14, ('chitine', 'chitine'))


def ombres_essaim(): matieres_c(377, chit=(.016, .014, .019), os=(.062, .046, .055), chair=(.10, .006, .022)); _ombre(0); return [('corps', partie('corps'))]
def ombres_garde(): matieres_c(388, chit=(.016, .014, .019), os=(.062, .046, .055), chair=(.10, .006, .022)); _ombre(1); return [('corps', partie('corps'))]


CREATURES = {f.__name__: f for f in (essaim_essaim, essaim_garde, squatteurs_essaim, squatteurs_garde, abyssaux_essaim, abyssaux_garde, ombres_essaim, ombres_garde)}


def souple(nom, x, y, z):
    q = max(0., min(1., (-x - (2.9 if 'garde' in nom and 'squatt' in nom else 2.0)) / 3.)); a = 0.
    if nom.startswith('ombres'): a = max(0., abs(y) - .8) * .10
    if nom.startswith('abyssaux'): a = max(0., abs(y) - 1.0) * .12
    return min(1., q * q + a) if not (nom.startswith('ombres') and abs(y) > 1.6) else min(1., a)
