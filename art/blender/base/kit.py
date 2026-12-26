"""Outils de la base du Phare : grands volumes en tôle d'épave, à l'échelle 1/5 (mesures en mètres).

Règles : rien de rond ni de lisse ; un volume n'est jamais nu (bardage dépareillé, manques, tuyaux) ;
les fenêtres sont petites, beaucoup sont éteintes : c'est ce qui donne la taille ; couleur rare.
"""
import sys, os, math, random
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'decor'))
import fonderie as F
from fonderie import *

K = .2                                   # un mètre = 0,2 unité : l'usure de fonderie.py reste visible de loin
RES = int(os.environ.get('RES', 2048)); SPP = int(os.environ.get('SPP', 4))
SORTIE = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'assets', 'modeles', 'base'))
IVOIRE, ROUILLE, OCRE, ARDOISE, VERT = (.30, .265, .20), (.17, .045, .02), (.42, .19, .03), (.075, .085, .088), (.10, .125, .098)
R = random.Random(1)


def communs(g=0., pochoir=None):
    matiere('acier', ACIER, metal=1, rug=.5, usure=.6, graine=g, rouille=.8)
    matiere('sombre', (.034, .032, .03), usure=.42, rug=.74, rouille=.5, graine=g + 1)
    matiere('ivoire', IVOIRE, usure=.66, rouille=.95, crasse=1.1, graine=g + 6, pochoir=pochoir)
    matiere('ardoise', ARDOISE, usure=.62, rouille=.8, graine=g + 9, pochoir=pochoir)
    matiere('rouge', ROUILLE, usure=.7, rouille=.6, graine=g + 12, pochoir=pochoir)
    matiere('ocre', OCRE, usure=.8, rouille=.7, graine=g + 15)
    matiere('gomme', (.014, .013, .012), usure=0, rug=.85, rouille=0, relief=.5, graine=g + 18)
    matiere('beton', (.13, .115, .098), usure=0, rug=.92, rouille=.35, crasse=1.2, graine=g + 21, poussiere=.7)
    lueur('fenetre', (1, .5, .18)); lueur('froid', (.35, .75, .9)); lueur('braise', (1, .22, .03)); lueur('temoin', (1, .12, .05)); lueur('cuve', (.35, .9, .35)); lueur('feu', (1, .8, .5))


def B(x, y, z, sx, sy, sz, mat, pan=.07, rx=0, ry=0, rz=0, haut=None):
    """pavé, z = son pied"""
    return bloc(x * K, y * K, (z + sz / 2) * K, sx * K, sy * K, sz * K, mat, pan * K, rx, ry, rz, haut)


def T(a, b, r, mat, n=8, pan=0, r2=None): return tube([q * K for q in a], [q * K for q in b], r * K, mat, n, pan * K, None if r2 is None else r2 * K)


def C(pts, r, mat='gomme', n=5, pas=5): return cable([[q * K for q in p] for p in pts], r * K, mat, n, pas)


def H(pts, mat, pan=.05, **k): return coque([tuple(q * K for q in p) for p in pts], mat, pan * K, **k)


def decoupe(x0, z0, x1, z1, mini, maxi):
    """partage un rectangle en tôles inégales"""
    w, h = x1 - x0, z1 - z0
    if (w <= maxi and h <= maxi and R.random() < .75) or (w < 2 * mini and h < 2 * mini): return [(x0, z0, x1, z1)]
    if w > h * 1.1 and w >= 2 * mini or h < 2 * mini:
        c = x0 + w * R.uniform(.36, .64); return decoupe(x0, z0, c, z1, mini, maxi) + decoupe(c, z0, x1, z1, mini, maxi)
    c = z0 + h * R.uniform(.36, .64); return decoupe(x0, z0, x1, c, mini, maxi) + decoupe(x0, c, x1, z1, mini, maxi)


def face(cx, cy, z, larg, haut, rz=0, mats=('ivoire',) * 5 + ('ardoise', 'acier'), mini=.9, maxi=2.6, manque=.1, fen=.16, penche=0, vitres='fenetre', eteint=.55):
    """bardage d'un mur : (cx, cy) milieu du pied du mur, rz sa direction (0 = face au joueur)"""
    a = math.radians(rz); ux, uy = math.cos(a), math.sin(a); nx, ny = math.sin(a), -math.cos(a)
    P = lambda u, d: (cx + ux * u + nx * d, cy + uy * u + ny * d)
    def pose(u, d, zz, w, e, h, m, pan=.05): x, y = P(u, d); return B(x, y, zz, w, e, h, m, pan, rz=rz)
    for x0, z0, x1, z1 in decoupe(-larg / 2, 0, larg / 2, haut, mini, maxi):
        w, h, u, j = x1 - x0, z1 - z0, (x0 + x1) / 2, .07; q = R.random()
        if q < manque:                                       # tôle partie : membrures et tuyaux à nu
            for i in range(max(1, int(w / .7))): pose(x0 + (i + .5) * w / max(1, int(w / .7)), .05, z + z0, .12, .16, h, 'acier', .02)
            if R.random() < .6: aa, bb = P(x0, .14), P(x1, .14); T((*aa, z + z0 + h * .4), (*bb, z + z0 + h * .4), .09, 'rouge')
            continue
        e = R.choice((.12, .18, .18, .26)); m = R.choice(mats); pose(u, e / 2, z + z0 + j / 2, w - j, e, h - j, m)
        if q < manque + fen and w > .8 and h > .8:            # rangée de petites fenêtres dans un cadre
            n = max(1, min(5, int(w / .55))); zz = z + z0 + h * .58; pose(u, e + .03, zz - .12, min(w - .2, n * .5 + .14), .1, .46, 'sombre', .02)
            for i in range(n): pose(u + (i - (n - 1) / 2) * .5, e + .085, zz, .34, .05, .22, vitres if R.random() > eteint else 'gomme', 0)
        elif q > .84 and w > .8 and h > .9:                   # volet d'aération
            pose(u, e + .02, z + z0 + h * .25, w * .6, .08, h * .5, 'sombre', .02)
            for i in range(int(h * .5 / .16)): pose(u, e + .07, z + z0 + h * .27 + i * .16, w * .54, .08, .05, 'acier', 0)
        elif q > .76: pose(u + w * .2, e + .1, z + z0 + h * .3, .4, .3, .55, R.choice(('ocre', 'sombre', 'ardoise')), .04)
        elif w > 1.3 and q > .5: pose(u, e + .02, z + z0 + h * .5, w * .8, .1, .14, 'acier', .02)


def caisse(cx, cy, z, sx, sy, sz, rz=0, faces='nseo', coeur='sombre', **k):
    """volume bardé sur ses faces visibles (s = face au joueur)"""
    B(cx, cy, z, sx, sy, sz, coeur, .05, rz=rz); a = math.radians(rz)
    for c, d, dx, dy, l in (('s', 0, 0, -sy / 2, sx), ('n', 180, 0, sy / 2, sx), ('e', 90, sx / 2, 0, sy), ('o', -90, -sx / 2, 0, sy)):
        if c in faces: face(cx + dx * math.cos(a) - dy * math.sin(a), cy + dx * math.sin(a) + dy * math.cos(a), z, l, sz, rz + d, **k)


def toit(cx, cy, z, sx, sy, n=9, mats=('ardoise', 'sombre', 'acier', 'ivoire'), rebord=True, plein=True):
    """dessus d'un volume : tôles, machines, gaines, rambarde basse"""
    if plein:
        for x0, y0, x1, y1 in decoupe(-sx / 2, -sy / 2, sx / 2, sy / 2, 1.2, 3): B(cx + (x0 + x1) / 2, cy + (y0 + y1) / 2, z - .04, x1 - x0 - .07, y1 - y0 - .07, R.choice((.12, .18, .24)), R.choice(mats), .04)
    if rebord:
        for s in (-1, 1): B(cx, cy + s * sy / 2, z, sx + .3, .26, .42, 'acier', .05); B(cx + s * sx / 2, cy, z, .26, sy, .42, 'acier', .05)
    for i in range(n):
        x, y, t = cx + R.uniform(-.38, .38) * sx, cy + R.uniform(-.38, .38) * sy, R.random()
        if t < .4: w, d, h = R.uniform(.6, 1.6), R.uniform(.6, 1.4), R.uniform(.4, 1); B(x, y, z + .1, w, d, h, R.choice(mats), .08); B(x, y, z + .1 + h, w * .7, d * .7, .12, 'acier', .03)
        elif t < .6: T((x, y, z), (x, y, z + R.uniform(.7, 1.5)), .22, 'acier', 8, .03); T((x, y, z + 1), (x, y, z + 1.15), .34, 'sombre', 8, .02)
        elif t < .85: C([(x, y, z + .2), (x + 1, y + .3, z + .32), (cx + sx / 2, y, z + .3), (cx + sx / 2 + .25, y, z - 1.4)], .08)
        else: T((x, y, z), (x, y, z + R.uniform(2, 3.6)), .05, 'acier', 5)


def treillis(a, b, l, mat='acier', pas=1.3, e=.1):
    """poutre à croisillons, section carrée l"""
    a, b = Vector(a), Vector(b); d = b - a; L = d.length; d.normalize(); up = Vector((1, 0, 0)) if abs(d.z) > .9 else Vector((0, 0, 1))
    u = up.cross(d).normalized() * l / 2; v = d.cross(u).normalized() * l / 2; c = [u + v, u - v, -u - v, -u + v]; n = max(1, round(L / pas))
    for k in range(4):
        T(a + c[k], b + c[k], e, mat, 5)
        for i in range(n): T(a + d * (L * i / n) + c[(k + (i & 1)) % 4], a + d * (L * (i + 1) / n) + c[(k + 1 - (i & 1)) % 4], e * .6, mat, 4)


def echelle(x, y, z0, z1, rz=0):
    a = math.radians(rz); ux, uy = math.cos(a) * .22, math.sin(a) * .22
    for s in (-1, 1): T((x + ux * s, y + uy * s, z0), (x + ux * s, y + uy * s, z1), .035, 'acier', 4)
    for i in range(int((z1 - z0) / .4)): T((x - ux, y - uy, z0 + i * .4), (x + ux, y + uy, z0 + i * .4), .025, 'acier', 4)


def garde(pts, h=1., ferme=False):
    """garde-corps le long d'une ligne"""
    L = list(pts) + ([pts[0]] if ferme else [])
    for a, b in zip(L, L[1:]):
        for q in (.5, 1.): T((a[0], a[1], a[2] + h * q), (b[0], b[1], b[2] + h * q), .035, 'acier', 4)
        T(a, (a[0], a[1], a[2] + h), .045, 'acier', 4)


def debris(cx, cy, r0, r1, n, z=0):
    """ferraille au pied des murs"""
    for i in range(n):
        a, r, s = R.uniform(0, 6.28), R.uniform(r0, r1), R.uniform(.25, .8)
        B(cx + math.cos(a) * r, cy + math.sin(a) * r, z - .1, s * 1.6, s, s * R.uniform(.15, .7), R.choice(('acier', 'sombre', 'rouge', 'ivoire', 'ardoise')), .05, rx=R.uniform(-18, 18), ry=R.uniform(-18, 18), rz=R.uniform(0, 180))


def partie(nom): return module(nom, garder_dos=True)
