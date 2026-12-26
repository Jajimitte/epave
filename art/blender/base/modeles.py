"""Les bâtiments du Comptoir : chaque fonction rend trois parties qui s'ajoutent (niveaux 1, 2, 3).

Mesures en mètres, tout tient dans un disque de rayon 7,5 ; la façade regarde -y (le joueur).
"""
from reine import reine
import kit, essai
from kit import *


def forme(fn):
    pris = []; v, c, k = essai.vider, essai.communs, essai.cuire
    essai.vider = lambda: None; essai.communs = lambda *a, **q: None; essai.cuire = lambda nom, objs, *a: pris.extend(objs)
    fn(); essai.vider, essai.communs, essai.cuire = v, c, k; return pris


def enseigne(x, y, z, w, h, m='braise', rz=0): B(x, y + .12, z - .12, w + .3, .16, h + .24, 'sombre', .05, rz=rz); B(x, y, z, w, .1, h, m, 0, rz=rz)
def porte(x, y, z=0, w=1.8, h=2.4): B(x, y, z, w, .4, h, 'sombre', .06); B(x, y - .25, z + h + .1, w * .8, .2, .16, 'fenetre', 0)
def mat(x, y, z, h): T((x, y, z), (x, y, z + h), .07, 'acier', 4); B(x, y, z + h, .28, .28, .28, 'temoin', 0)


def atelier(): return forme(essai.atelier)


def chantier():
    P = []
    B(0, -.4, 0, 13, 9, .7, 'beton', .1)
    for x0, y0, x1, y1 in decoupe(-6.4, -4.8, 6.4, 4, 1.6, 3.4): B((x0 + x1) / 2, (y0 + y1) / 2, .6, x1 - x0 - .08, y1 - y0 - .08, .2, R.choice(('acier', 'ardoise', 'acier', 'sombre')), .04)
    for x in (-3, 3): B(x, -.4, .7, 1, 3.4, 1.2, 'sombre', .1); B(x, -.4, 1.8, 1.3, 3.8, .3, 'rouge', .06)
    for i in range(8): B(-6 + i * 1.7, -4.8, .7, .25, .2, .2, 'fenetre', 0)
    caisse(-5, 4.6, 0, 3.6, 3, 3.4, faces='seo', fen=.5); toit(-5, 4.6, 3.4, 3.6, 3, 5); treillis((5.6, 4.6, 0), (5.6, 4.6, 7), .8, 'rouge'); treillis((6.2, 5, 7), (.6, 1.4, 7.6), .6, 'rouge', 1.1); T((1, 1.7, 7.4), (1, 1.7, 5.4), .05, 'gomme', 4); debris(0, 0, 6.4, 7.6, 18); P.append(partie('n1'))
    for x in (-6, 6):
        for y in (-4.4, 3.6): treillis((x, y, .6), (x, y, 8.4), .8, 'rouge', 1.3)
        treillis((x, -5, 8.6), (x, 4.4, 8.6), .8, 'acier', 1.3)
    treillis((-6.2, -.4, 9.3), (6.2, -.4, 9.3), .9, 'rouge', 1.3); B(1.4, -.4, 8.4, 2, 1.8, 1.3, 'ocre', .12); B(1.4, -1.35, 8.8, 1.2, .1, .4, 'fenetre', 0); T((1.4, -.4, 8.4), (1.4, -.4, 6.4), .06, 'gomme', 4); P.append(partie('n2'))
    for i in range(4): x = -5.7 + i * 3.8; treillis((x, 5, 8.6), (x, 3.6, 12), .4, 'acier', 1.2); treillis((x, 3.6, 12), (x, -1, 12.6), .4, 'acier', 1.2)
    for x0, y0, x1, y1 in decoupe(-6, -.8, 6, 3.8, 1.3, 2.6):
        if R.random() > .12: B((x0 + x1) / 2, (y0 + y1) / 2, 12.6 - (y0 + y1) * .06, x1 - x0 - .06, y1 - y0 - .06, .16, R.choice(('ivoire', 'ardoise', 'ivoire', 'rouge')), .04, rx=-7)
    caisse(5, 6, 0, 3, 2.8, 11, faces='seo', fen=.4, maxi=2); toit(5, 6, 11, 3, 2.8, 4); mat(5, 6, 11, 3); enseigne(-5, 3, 2.5, 2.4, .5, 'fenetre'); P.append(partie('n3')); return P


def labo():
    P = []; caisse(-1, 2.2, 0, 8, 4, 3.4, faces='seo', mats=('ivoire', 'vert2', 'ardoise', 'ivoire'), vitres='cuve', fen=.35, eteint=.3); toit(-1, 2.2, 3.4, 8, 4, 8); porte(-1, .1)
    def cuve(x, y, h, r=.85):
        T((x, y, .4), (x, y, h), r, 'cuve', 12); T((x, y, 0), (x, y, .7), r * 1.5, 'sombre', 8, .06); T((x, y, h), (x, y, h + .7), r * 1.5, 'acier', 8, .1, r2=r * .7)
        for i in range(6): a = i * math.pi / 3; B(x + math.cos(a) * r * 1.22, y + math.sin(a) * r * 1.22, .5, .16, .3, h - .4, 'sombre', .03, rz=math.degrees(a))
        C([(x, y, h + .6), (x, y + .8, h + 1.6), (x * .8, 2, 3.8)], .16, 'rouge')
    cuve(-4.4, -2.2, 3.2); cuve(-1.2, -2.8, 3.2) if False else None; cuve(3.4, -2.2, 3.2); cuve(5.4, 1.2, 4.6); debris(0, 0, 5.6, 7.2, 16); P.append(partie('n1'))
    caisse(-1.6, 2.8, 3.4, 5.4, 3, 3, faces='seo', mats=('ivoire', 'vert2', 'ivoire'), vitres='cuve', fen=.5, eteint=.3, maxi=2); toit(-1.6, 2.8, 6.4, 5.4, 3, 6); cuve(-6, .4, 5); cuve(1, -3.4, 2.4, .7); C([(-6, .4, 6), (-5, 1.4, 7), (-3, 2, 6.6)], .22, 'rouge'); P.append(partie('n2'))
    for i in range(7):
        a = i / 7 * 2 * math.pi; q = [(math.cos(a) * r - 1.4, 2.8 + math.sin(a) * r, z) for r, z in ((2.3, 6.4), (2.4, 8.6), (1.5, 10.4), (.5, 11))]
        for u, v in zip(q, q[1:]): T(u, v, .16, 'rouge' if i % 3 == 0 else 'acier', 5)
    T((-1.4, 2.8, 6.5), (-1.4, 2.8, 9.6), 1.5, 'cuve', 14); T((-1.4, 2.8, 10.8), (-1.4, 2.8, 11.4), .7, 'sombre', 8, .1); mat(-1.4, 2.8, 11.4, 2.4); caisse(4.4, 4.4, 0, 3, 3, 6.6, faces='seo', mats=('ivoire', 'vert2'), vitres='cuve', fen=.5, maxi=2); toit(4.4, 4.4, 6.6, 3, 3, 4); P.append(partie('n3')); return P


def bache(x, y, z, w, d, m, rx=12): B(x, y, z, w, d, .12, m, .03, rx=rx); [T((x + s * w * .44, y - d * .4, 0), (x + s * w * .44, y - d * .4, z), .06, 'acier', 4) for s in (-1, 1)]


def marche():
    P = []
    for x, y, z, m, rz in ((-4.2, 2.4, 0, 'rouge', 0), (0, 3, 0, 'ivoire', 0), (4.3, 2.2, 0, 'ocre', -6), (-2.6, 3, 2.7, 'ardoise', 4)):
        B(x, y, z, 4, 2.8, 2.6, m, .1, rz=rz); [B(x - 1.7 + i * .48, y - 1.45, z + .15, .14, .12, 2.3, m, .02, rz=rz) for i in range(8)]
    bache(-4.2, -.2, 2.7, 3.8, 2.6, 'ivoire'); bache(0, -.4, 2.8, 3.4, 3, 'rouge'); bache(4.4, -.6, 2.6, 3.6, 2.8, 'ocre')
    for x, y in ((-4.4, -1), (0, -1.2), (4.4, -1.4)): B(x, y, 0, 2.6, 1, 1, 'sombre', .06); [B(x - .9 + i * .45, y, 1, .34, .5, R.uniform(.2, .5), R.choice(('ocre', 'rouge', 'vert2', 'ivoire')), .04) for i in range(5)]; B(x, y + .2, 2.2, 1.6, .16, .14, 'fenetre', 0)
    for i in range(12): B(R.uniform(-6, 6), R.uniform(-5.4, -2.6), 0, R.uniform(.6, 1.3), R.uniform(.6, 1.2), R.uniform(.4, 1), R.choice(('ocre', 'rouge', 'ardoise', 'ivoire')), .06, rz=R.uniform(0, 90))
    P.append(partie('n1'))
    B(1.8, 3, 2.7, 4.2, 2.8, 2.6, 'ivoire', .1); face(1.8, 1.6, 2.8, 4, 2.4, fen=.7, manque=0, eteint=.2); B(-2.6, 3, 5.3, 4, 2.6, 2.3, 'rouge', .1); garde([(-6, 1, 2.8), (6, 1, 2.8)]); B(0, 1.2, 2.66, 12, 1, .12, 'acier', .03); enseigne(1.8, 1.3, 5.4, 3, .9, 'braise'); echelle(-6.2, 1, 0, 2.7)
    P2 = [(-6.6, -4.8, 3.4), (-2, -5.6, 3.6), (2.6, -5.6, 3.5), (6.8, -4.4, 3.4)]
    for a in P2: T((a[0], a[1], 0), a, .08, 'acier', 5)
    for a, b in zip(P2, P2[1:]):
        C([a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2] - .5), b], .04); [B(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] - .7 * math.sin(t * math.pi) - .1, .2, .2, .24, 'fenetre', 0) for t in (.2, .4, .6, .8)]
    P.append(partie('n2'))
    caisse(4.6, 3.6, 5.2, 3.4, 3, 6.2, faces='seo', fen=.6, eteint=.25, maxi=1.8); treillis((4.6, 3.6, 0), (4.6, 3.6, 5.4), 2.6, 'acier', 1.6); toit(4.6, 3.6, 11.4, 3.4, 3, 5); enseigne(3.4, 1.8, 6.4, .7, 4.2, 'braise'); enseigne(5.6, 1.8, 9.6, 1.2, .9, 'froid'); mat(4.6, 3.6, 11.4, 2.6); treillis((3, 3.4, 9), (-3.4, 3, 7.8), .7, 'rouge', 1.2); P.append(partie('n3')); return P


def assiette(c, d, r, n=14):
    d = Vector(d).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); c = Vector(c)
    for k in range(3):
        r0, r1 = r * (.1 + k * .3), r * (.1 + (k + 1) * .3) - .06
        for i in range(n):
            if R.random() < .05: continue
            Q = []
            for q in (i + .02, i + .98):
                a = q / n * 2 * math.pi
                for e in (r0, r1): v = c + (u * math.cos(a) + w * math.sin(a)) * e + d * (e * e * .42 / r); Q += [tuple(v), tuple(v - d * .14)]
            H(Q, R.choices(('ivoire', 'acier', 'ardoise', 'rouge'), (7, 1, 1, .4))[0], .03)
    f = c + d * r * .95
    for i in range(3): a = i * 2.1; T(tuple(c + (u * math.cos(a) + w * math.sin(a)) * r * .9 + d * r * .36), tuple(f), .07, 'acier', 5)
    B(f.x, f.y, f.z - .3, .6, .6, .6, 'froid', .05)


def cartographie():
    P = []; caisse(0, 1, 0, 6.4, 6, 3, faces='seo', vitres='froid', fen=.4); toit(0, 1, 3, 6.4, 6, 6); T((0, 1, 3), (0, 1, 5.6), .9, 'sombre', 8, .05); assiette((0, .8, 7.4), (-.45, -.62, .64), 4); porte(1.4, -2.2); debris(0, 0, 5, 6.8, 14); P.append(partie('n1'))
    caisse(-4.8, 2.6, 0, 3, 3.4, 5, faces='seo', vitres='froid', fen=.5, maxi=2); toit(-4.8, 2.6, 5, 3, 3.4, 4); treillis((4.9, 1.6, 0), (4.9, 1.6, 6.4), 1.1, 'rouge'); assiette((4.9, 1.4, 7.6), (.5, -.6, .5), 2.1, 10); P.append(partie('n2'))
    treillis((-4.8, 2.8, 5), (-4.8, 2.8, 13.4), 1.3, 'acier', 1.4)
    for z, r in ((8, 1.7), (10.4, 1.35), (12.6, 1)): L = [(-4.8 + math.cos(i * math.pi / 5) * r, 2.8 + math.sin(i * math.pi / 5) * r, z) for i in range(10)]; [T(a, b, .14, 'rouge' if r > 1.5 else 'acier', 6) for a, b in zip(L, L[1:] + L[:1])]
    B(-4.8, 2.8, 13.4, 1.2, 1.2, .9, 'froid', .1); mat(-4.8, 2.8, 14.3, 2.6); caisse(3.6, -2.8, 0, 3.6, 2.4, 2.6, faces='seo', vitres='froid', fen=.7, eteint=.2); toit(3.6, -2.8, 2.6, 3.6, 2.4, 3); P.append(partie('n3')); return P


def archives():
    P = []
    for i in range(3): x = -4 + i * 3.3; caisse(x, 1.6, 0, 2.7, 5, 4 + (i == 1) * 1.4, faces='seo', mats=('ardoise', 'ardoise', 'ivoire', 'acier'), vitres='froid', fen=.2, mini=.7, maxi=1.9); toit(x, 1.6, 4 + (i == 1) * 1.4, 2.7, 5, 3)
    for i in range(2): [B(-2.35 + i * 3.3, -.4, .5 + j * .5, .4, .2, .14, 'froid' if R.random() < .6 else 'gomme', 0) for j in range(7)]
    B(-.7, -2.4, 0, 5, 2.4, .4, 'beton', .08); porte(-.7, -1.1, .4, 2, 2.6); C([(3, -1, 4), (5, -2, 2), (6, -3, .1)], .13); C([(3, -.6, 3.4), (5.4, -1, 2), (6.4, -2, .1)], .09); debris(0, 0, 5, 6.8, 12); P.append(partie('n1'))
    caisse(5.2, 2, 0, 2.6, 4.6, 6.6, faces='seo', mats=('ardoise', 'ivoire', 'acier'), vitres='froid', fen=.3, maxi=1.9); toit(5.2, 2, 6.6, 2.6, 4.6, 4); caisse(-.7, 2.2, 5.4, 4.4, 3.6, 2.8, faces='seo', mats=('ivoire', 'ardoise'), vitres='froid', fen=.4, maxi=1.8); toit(-.7, 2.2, 8.2, 4.4, 3.6, 5); P.append(partie('n2'))
    H([(x - .7, y + 2.4, z) for x, y, z in ((-1.7, -1.4, 8.2), (1.7, -1.4, 8.2), (1.7, 1.4, 8.2), (-1.7, 1.4, 8.2), (-1.1, -.9, 14.6), (1.1, -.9, 14.6), (1.1, .9, 14.6), (-1.1, .9, 14.6))], 'ardoise', .15)
    for z in range(6): B(-.7, 1.05 + z * .07, 8.8 + z, 2 - z * .15, .3, .16, 'froid' if z % 2 == 0 else 'acier', 0); B(-.7, 2.4, 8.5 + z, 3.5 - z * .2, 2.9 - z * .16, .16, 'acier', .03)
    mat(-.7, 2.4, 14.6, 3); P.append(partie('n3')); return P


def croix(x, y, z, s): B(x, y + .1, z - s * .75, s * 1.7, .14, s * 1.7, 'ivoire', .06); B(x, y, z - s / 2, s * .34, .12, s, 'temoin', 0); B(x, y, z - s * .17, s, .12, s * .34, 'temoin', 0)


def infirmerie():
    P = []; caisse(0, 1.4, 0, 9, 5, 3.4, faces='seo', mats=('ivoire', 'ivoire', 'ivoire', 'acier'), fen=.4, eteint=.3); toit(0, 1.4, 3.4, 9, 5, 7); croix(-2.6, -1.5, 2.2, 1.3); porte(1, -1.4, 0, 2.4, 2.6); B(1, -2.6, 2.9, 3.4, 2.4, .2, 'rouge', .06); [T((1 + s * 1.5, -3.6, 0), (1 + s * 1.5, -3.6, 2.9), .08, 'acier', 5) for s in (-1, 1)]; debris(0, 0, 5.6, 7, 10); P.append(partie('n1'))
    caisse(-3, 2.2, 3.4, 5, 3.4, 3, faces='seo', mats=('ivoire', 'ivoire', 'acier'), fen=.6, eteint=.25, maxi=2); toit(-3, 2.2, 6.4, 5, 3.4, 5); caisse(5.6, 1.6, 0, 2.6, 4.2, 2.6, faces='seo', mats=('ivoire', 'rouge'), fen=.4); toit(5.6, 1.6, 2.6, 2.6, 4.2, 3); P.append(partie('n2'))
    treillis((2.6, 2, 3.4), (2.6, 2, 8.2), 1.6, 'acier', 1.4); L = [(2.6 + math.cos(i * math.pi / 4 + .39) * 3.4, 2 + math.sin(i * math.pi / 4 + .39) * 3.4) for i in range(8)]; H([(x, y, z) for x, y in L for z in (8.2, 8.7)], 'acier', .08); garde([(x, y, 8.7) for x, y in L], .8, True); [B(x, y, 8.7, .25, .25, .25, 'fenetre', 0) for x, y in L]; croix(-4, .35, 5, 1.1); mat(-3, 2.2, 6.4, 5); P.append(partie('n3')); return P


def baie():
    P = []
    for s in (-1, 1): treillis((s * 1.6 - 1, 4, 1), (s * 1.6 - 1, -6, 2.6), .7, 'rouge', 1.2); treillis((s * 1.6 - 1, -5.4, 0), (s * 1.6 - 1, -5.4, 2.4), .6, 'acier', 1.1)
    H([(x - 1, y, z) for x, y, z in ((-1.2, 1.6, 2.2), (1.2, 1.6, 2.2), (-1.4, 1.8, 3.8), (1.4, 1.8, 3.8), (-.5, -3.4, 3), (.5, -3.4, 3), (-.7, -2.8, 3.9), (.7, -2.8, 3.9))], 'ivoire', .14); B(-1, -2.4, 3.8, 1, .9, .4, 'froid', .1); T((-1, 1.7, 3), (-1, 2.8, 3), .9, 'sombre', 10, .08, r2=1.1)
    caisse(4.6, 2, 0, 3.8, 5, 3.4, faces='seo', fen=.4); toit(4.6, 2, 3.4, 3.8, 5, 6); [B(-3.6, 3 - i * 1.6, 0, .25, .25, .5, 'temoin' if i % 2 else 'fenetre', 0) for i in range(6)]; debris(0, 0, 5.4, 7, 12); P.append(partie('n1'))
    prof = [(-4, 0), (-4.2, 3), (-2.8, 5.6), (0, 6.6), (2.8, 5.6), (4.2, 3), (4, 0)]
    for y in (3, 4.6, 6.2):
        for a, b in zip(prof, prof[1:]): H([(x * k2 - 1, y + d, z * k2) for x, z in (a, b) for k2 in (.92, 1.04) for d in (-.2, .2)], 'rouge' if y == 3 else 'sombre', .06)
    for a, b in zip(prof, prof[1:]):
        for y in (3.2, 4.8): 
            if R.random() > .1: H([(x * k2 - 1, yy, z * k2) for x, z in (a, b) for k2 in (.95, 1.01) for yy in (y, y + 1.3)], R.choice(('ivoire', 'ardoise', 'acier')), .05)
    B(-1, 6.3, 0, 7, .3, 5, 'sombre', 0); [B(-1 + i * 1.2, 3 - .3, 5.2 - abs(i) * .5, .6, .2, .2, 'fenetre', 0) for i in (-2, -1, 0, 1, 2)]; P.append(partie('n2'))
    treillis((5, 2.6, 3.4), (5, 2.6, 9), 1.5, 'acier', 1.4); caisse(5, 2.4, 9, 3.8, 3.4, 2.2, faces='seo', fen=1, manque=0, eteint=.1, maxi=1.6, vitres='froid'); toit(5, 2.4, 11.2, 3.8, 3.4, 4); mat(5, 2.4, 11.2, 2.6); P.append(partie('n3')); return P


def serre():
    P = []
    def tunnel(cx, cy, r, l, h0=0):
        n = 5; pas = l / n
        B(cx, cy, h0, r * 2.1, l + .3, .5, 'beton', .08); prof = [(math.cos(a) * r, math.sin(a) * r * 1.15) for a in [i * math.pi / 6 for i in range(7)]]
        for j in range(n + 1):
            y = cy - l / 2 + j * pas
            for a, b in zip(prof, prof[1:]): T((cx + a[0], y, h0 + .4 + a[1]), (cx + b[0], y, h0 + .4 + b[1]), .13, 'rouge' if j in (0, n) else 'acier', 5)
            if j < n:
                for i, (a, b) in enumerate(zip(prof, prof[1:])): H([(cx + p[0] * k2, yy, h0 + .4 + p[1] * k2) for p in (a, b) for k2 in (.94, .97) for yy in (y + .1, y + pas - .1)], 'verte' if R.random() > .16 else 'ivoire', 0)
        H([(cx + a * .93, cy - l / 2 + .1 + d, h0 + .4 + b * .93) for a, b in prof for d in (0, .08)], 'verte', 0); [T((cx + x, cy - l / 2, h0 + .4), (cx + x, cy - l / 2, h0 + .4 + math.sqrt(max(0, r * r - x * x)) * 1.12), .07, 'acier', 4) for x in (-r * .5, 0, r * .5)]
    tunnel(-2, .6, 3, 8); caisse(3.6, 2.6, 0, 3.6, 3.4, 3, faces='seo', mats=('ivoire', 'vert2'), fen=.4); toit(3.6, 2.6, 3, 3.6, 3.4, 5); T((3, -2.2, 0), (3, -2.2, 2.6), 1, 'vert2', 10, .1); T((3, -2.2, 2.6), (3, -2.2, 3), 1.1, 'acier', 10, .1); C([(3, -2.2, 3), (1.6, -1.6, 3.8), (.6, -.8, 3)], .12, 'rouge'); debris(0, 0, 5.6, 7, 10); P.append(partie('n1'))
    tunnel(4.6, -2.6, 2, 5.4) if False else None; T((5.4, -1.6, 0), (5.4, -1.6, 3.6), 1.1, 'vert2', 10, .1); T((5.4, -1.6, 3.6), (5.4, -1.6, 4), 1.2, 'acier', 10, .1); tunnel(3.4, 2.4, 1.7, 3.6, 3.1); P.append(partie('n2'))
    treillis((-2, 3.4, 3.6), (-2, 3.4, 7.4), 2.4, 'acier', 1.6); tunnel(-2, 2.6, 2.3, 4.4, 7.2); echelle(-.6, 1.8, 3.6, 7.2); mat(-2, 3.4, 10.2, 2); P.append(partie('n3')); return P


def bloc_medical():
    P = []; caisse(0, 2, 0, 8, 4.4, 3, faces='seo', mats=('ivoire', 'ivoire', 'ardoise'), vitres='froid', fen=.4, eteint=.3); toit(0, 2, 3, 8, 4.4, 7); croix(0, -.4, 2, 1.1)
    for x in (-4.4, -2.2, 2.2, 4.4):
        a, b = (x, -.2, 1), (x, -3.8, 1); T(a, b, .95, 'ivoire', 10, .1); T((x, -3.7, 1), (x, -4, 1), .66, 'froid', 10); [T((x, y, 1), (x, y - .25, 1), 1.05, 'rouge' if y > -1 else 'acier', 10, .04) for y in (-.8, -2, -3.2)]; B(x, -2, 0, 1.4, 2.6, .4, 'sombre', .06)
    debris(0, 0, 5.4, 7, 10); P.append(partie('n1'))
    caisse(2, 2.6, 3, 4, 3.2, 3.4, faces='seo', mats=('ivoire', 'ardoise'), vitres='froid', fen=.6, eteint=.2, maxi=2); toit(2, 2.6, 6.4, 4, 3.2, 5); T((-3, 2.4, 3), (-3, 2.4, 6.6), 1.3, 'froid', 12); [T((-3, 2.4, z), (-3, 2.4, z + .4), 1.55, 'acier', 10, .06) for z in (3, 4.6, 6.4)]; P.append(partie('n2'))
    caisse(5.4, 3.6, 0, 2.6, 2.8, 9, faces='seo', mats=('ivoire', 'ardoise'), vitres='froid', fen=.4, maxi=2); toit(5.4, 3.6, 9, 2.6, 2.8, 3); mat(5.4, 3.6, 9, 3); treillis((4.4, 3.4, 7.6), (-3, 2.6, 7.6), .6, 'rouge', 1.2); enseigne(5.4, 2, 6.6, 1.4, 1.4, 'temoin'); P.append(partie('n3')); return P


def generateur():
    P = []; T((0, .6, 0), (0, .6, .8), 5, 'beton', 12, .15); T((0, .6, .8), (0, .6, 5), 2.5, 'braise', 14); T((0, .6, 5), (0, .6, 6.4), 3.1, 'acier', 12, .15, r2=2)
    for i in range(10):
        a = i * math.pi / 5; c, s = math.cos(a), math.sin(a); H([(c * r - s * d, .6 + s * r + c * d, z) for d in (-.42, .42) for r, z in ((2.7, .8), (4.2, .8), (3.9, 3), (3.2, 5.4), (2.6, 5.4))], ('ardoise', 'ivoire', 'ardoise', 'rouge', 'ardoise')[i % 5], .1)
    for z in (1.8, 3.6): L = [(math.cos(i * math.pi / 7) * 3, .6 + math.sin(i * math.pi / 7) * 3, z) for i in range(14)]; [T(a, b, .16, 'acier', 6) for a, b in zip(L, L[1:] + L[:1])]
    C([(3, -1, 4.6), (5.6, -2.4, 3), (6.4, -3.4, .1)], .26, 'rouge'); C([(-3, -1, 4.6), (-5.6, -2, 3), (-6.4, -3, .1)], .26, 'gomme'); caisse(-5.2, 3.6, 0, 2.6, 2.6, 3, faces='seo', fen=.4); toit(-5.2, 3.6, 3, 2.6, 2.6, 3); debris(0, 0, 5.8, 7, 10); P.append(partie('n1'))
    for s in (-1, 1):
        treillis((s * 5.6, -.6, 0), (s * 5.6, -.6, 7), .9, 'rouge'); T((s * 5.6, -.6, 7), (s * 5.6, -.6, 9), .3, 'sombre', 8); [T((s * 5.6, -.6, 7.1 + i * .4), (s * 5.6, -.6, 7.3 + i * .4), .75 - i * .08, 'beton', 10, .04) for i in range(5)]; C([(s * 5.6, -.6, 9), (s * 3, .4, 8), (0, .6, 6.6)], .1)
    P.append(partie('n2'))
    for x, y in ((-2.6, 5), (2.8, 5)): T((x, y, 0), (x, y, 5), 2, 'beton', 14, .1, r2=1.4); T((x, y, 5), (x, y, 10.6), 1.4, 'beton', 14, .1, r2=1.75); T((x, y, 10.5), (x, y, 10.7), 1.4, 'gomme', 14); T((x, y, 8), (x, y, 8.6), 1.72, 'rouge', 14, .05)
    T((0, .6, 6.4), (0, .6, 8.6), .9, 'braise', 12); [T((0, .6, z), (0, .6, z + .4), 1.3, 'acier', 10, .06) for z in (6.4, 7.4, 8.5)]; mat(0, .6, 8.9, 3); P.append(partie('n3')); return P


def rayon_tracteur():
    P = []; T((0, .6, 0), (0, .6, 1.6), 4.6, 'sombre', 10, .2, r2=4); T((0, .6, 1.6), (0, .6, 2.4), 3.2, 'acier', 12, .1); d = Vector((-.32, -.5, .8)).normalized(); o = Vector((0, .8, 3.4)); q = lambda t: tuple(o + d * t)
    for s in (-1, 1): H([(s * 2, .6 + y, z) for y, z in ((-1.8, 2.4), (1.8, 2.4), (1, 5), (-1, 5))] + [(s * 2.8, .6 + y, z) for y, z in ((-1.8, 2.4), (1.8, 2.4), (1, 5), (-1, 5))], 'rouge', .12)
    T(q(-1.4), q(3.4), 1.5, 'ardoise', 10, .15); T(q(3.4), q(7), 1, 'ivoire', 10, .1); [T(q(t), q(t + .4), 1.35, 'acier', 10, .05) for t in (3.8, 5, 6.2)]; T(q(7), q(7.5), 1.7, 'sombre', 10, .1, r2=2); T(q(7.45), q(7.6), 1.5, 'froid', 12); caisse(4.8, 3.2, 0, 3, 3, 3, faces='seo', vitres='froid', fen=.4); toit(4.8, 3.2, 3, 3, 3, 4); C([(4, 2, 2.6), (3, 1, 2), (2.4, .8, 3)], .2, 'gomme'); debris(0, 0, 5.4, 7, 12); P.append(partie('n1'))
    u = d.orthogonal().normalized(); w = d.cross(u)
    def anneau(t, r, m, n=12): L = [Vector(q(t)) + (u * math.cos(i * 2 * math.pi / n) + w * math.sin(i * 2 * math.pi / n)) * r for i in range(n)]; [H([tuple(p + d * e + (p - Vector(q(t))).normalized() * g) for p in (a, b) for e in (-.3, .3) for g in (0, .45)], m if i % 4 else 'rouge', .05) for i, (a, b) in enumerate(zip(L, L[1:] + L[:1]))]; [T(q(t), tuple(L[i]), .09, 'acier', 4) for i in range(0, n, 3)]
    anneau(5.6, 2.6, 'ivoire'); caisse(-5, 3, 0, 2.8, 3.4, 4.2, faces='seo', vitres='froid', fen=.4, maxi=2); toit(-5, 3, 4.2, 2.8, 3.4, 4); P.append(partie('n2'))
    anneau(7.6, 3.4, 'ardoise', 16); T(q(7.6), q(9), .8, 'froid', 12, r2=.3)
    for s in (-1, 1): treillis((s * 4.6, -2.4, 0), (s * 4.6, -2.4, 5.4), .8, 'rouge'); B(s * 4.6, -2.4, 5.4, 1.4, 1.4, 1, 'ocre', .1); C([(s * 4.6, -2.4, 6.2), (s * 3.4, -1.4, 6.6), tuple(Vector(q(3)))], .16, 'gomme')
    P.append(partie('n3')); return P


# ------------------------------------------------------------------- ce qui vole, ce qui lève
def navire(g=1, l=1., m=('ivoire', 'ardoise', 'rouge')):
    H([(x * l, y, z) for x, y, z in [(-9, -1.6, 0), (-9, 1.6, 0), (-8, -2, 2), (-8, 2, 2), (5, -1.4, 0), (5, 1.4, 0), (4, -1.5, 1.8), (4, 1.5, 1.8), (10, -.4, .5), (10, .4, .5)]], m[0], .1)
    for i in range(18): B(R.uniform(-7, 4) * l, R.choice((-1, 1)) * R.uniform(.4, 1.7), R.uniform(.2, 2), R.uniform(1, 2.8), R.uniform(.5, 1.2), R.uniform(.3, .9), R.choice((m[1], m[2], 'acier', m[0])), .06)
    for s in (-1, 1): T((-9.8 * l, s * .9, 1), (-8.6 * l, s * .9, 1), .8, 'sombre', 10, .05); T((-9.85 * l, s * .9, 1), (-9.7 * l, s * .9, 1), .62, 'froid', 10)
    for s in (-1, 1): [B(3.2 * l - i * .7, s * 1.62, 1.2, .3, .1, .16, 'fenetre', 0) for i in range(7)]


def ailes(m='rouge'):
    for s in (-1, 1): H([(-7, s * 1.6, .8), (-2, s * 1.6, .8), (-7.5, s * 5, .5), (-5, s * 5, .5), (-7, s * 1.6, 1.2), (-2, s * 1.6, 1.2), (-7.5, s * 5, .7), (-5, s * 5, .7)], m, .05)


def navette(): navire(3); ailes(); return [partie('n')]
def cargo():
    navire(5, 1.25, ('ardoise', 'ivoire', 'ocre'))
    for i in range(5): [B(-7 + i * 2.7, s * 2.6, -.4, 2.4, 1.7, 1.7, R.choice(('ocre', 'rouge', 'ivoire', 'vert2', 'ardoise')), .1) for s in (-1, 1)]
    treillis((-9, 0, 2.6), (6, 0, 2.6), .8, 'acier', 1.4); return [partie('n')]
def patrouille(): navire(9, .9, ('ardoise', 'acier', 'rouge')); ailes('ardoise'); T((2, 0, 2), (9, 0, 2.3), .22, 'sombre', 8); B(1.4, 0, 1.8, 2, 1.4, .9, 'acier', .12); return [partie('n')]
def grue():
    treillis((0, 0, 0), (0, 0, 13), 1.1, 'rouge', 1.5); treillis((-3, 0, 13.4), (9, -2, 13.8), .8, 'rouge', 1.3); B(-2.6, 0, 12.2, 1.6, 1.4, 1.6, 'beton', .1); B(.6, -.4, 11.4, 1.5, 1.4, 1.6, 'ocre', .1); B(.6, -1.15, 11.9, 1, .1, .6, 'fenetre', 0); T((7.4, -1.8, 13.3), (7.4, -1.8, 7), .06, 'gomme', 4); B(7.4, -1.8, 5.2, 2.6, 1.8, 1.8, 'ocre', .08); B(0, 0, 0, 2.4, 2.4, .8, 'beton', .12); return [partie('n')]
def veuve(): treillis((-8, 0, 1), (8, 0, 1), 1.8, 'acier', 1.8); [caisse(-2.6 + i * 2.9, 0, .8 - (i & 1) * .3, 2.6, 2.6, 2.1, faces='seo', fen=.1, mats=('ardoise', 'rouge', 'ivoire')) for i in range(4)]; caisse(-6.4, 0, .4, 2.6, 3, 3.6, faces='seo', fen=.6); T((-8.6, 0, 1.6), (-7.6, 0, 1.6), 1, 'sombre', 10, .1); return [partie('n')]
def cathedrale():
    navire(21, 1, ('ardoise', 'ivoire', 'acier'))
    for i, h in enumerate((3.4, 5.4, 7, 4.8, 3)): x = -6 + i * 2.4; H([(x + a, b, 1.6) for a in (-.8, .8) for b in (-.9, .9)] + [(x + a, b, 1.6 + h) for a in (-.3, .3) for b in (-.4, .4)], ('ardoise', 'ivoire')[i & 1], .08); B(x, -.75, 3, .4, .4, 1.3, 'fenetre', 0); T((x, 0, 1.6 + h), (x, 0, 3.4 + h), .06, 'acier', 4)
    return [partie('n')]
def muette():
    navire(23, 1, ('ivoire', 'ivoire', 'acier')); n = 18
    for i in range(n):
        if i in (3, 4): continue
        H([(-1 + d, math.cos(a) * r, 1 + math.sin(a) * r) for a in (i * 2 * math.pi / n, (i + .94) * 2 * math.pi / n) for r in (4, 4.7) for d in (-.6, .6)], 'ivoire' if i % 5 else 'rouge', .08)
    [T((-1, 0, 1), (-1, math.cos(a) * 4.1, 1 + math.sin(a) * 4.1), .16, 'acier', 5) for a in (.5, 2.1, 3.6, 5.2)]; croix(2.6, -1.8, 1.4, .9); return [partie('n')]
def aube(): navire(27, .8, ('ardoise', 'acier', 'rouge')); T((-4, 0, 2.6), (11, 0, 2.6), .7, 'acier', 12, .06); [T((x, 0, 2.6), (x + .9, 0, 2.6), 1.15, 'rouge', 12, .08) for x in (2, 5, 8)]; caisse(-5, 0, 1.8, 4, 3, 2, faces='seo', fen=.4); return [partie('n')]


BATIMENTS = {'chantier': chantier, 'atelier': atelier, 'labo': labo, 'marche': marche, 'cartographie': cartographie, 'archives': archives, 'infirmerie': infirmerie, 'baie': baie, 'serre': serre, 'bloc-medical': bloc_medical, 'generateur': generateur, 'rayon-tracteur': rayon_tracteur}
OBJETS = {'navette': navette, 'cargo': cargo, 'patrouille': patrouille, 'grue': grue, 'reine': reine, 'veuve': veuve, 'cathedrale': cathedrale, 'muette': muette, 'aube': aube}
