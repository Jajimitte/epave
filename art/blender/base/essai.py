"""Phare, forge, fondation : python essai.py phare atelier terrain"""
from kit import *
import kit

def phare():
    vider(); kit.R.seed(4); P = Pochoir(-2.4, 0, 2.4, 9); P.D = 200; P.im = P.im
    communs(2.)
    # socle : blockhaus de béton et de coque, enfoncé dans la roche
    for i in range(8):
        a = math.pi / 8 + i * math.pi / 4; c, s = math.cos(a), math.sin(a)
        H([(x * c - y * s, x * s + y * c, z) for x, y, z in [(0, -3.7, -1.5), (0, 3.7, -1.5), (9.4, -3.8, -1.5), (9.4, 3.8, -1.5), (0, -3, 2.2), (0, 3, 2.2), (7.4, -3, 1.9), (7.4, 3, 1.9), (8.6, -3.4, .9), (8.6, 3.4, .9)]], 'beton', .14)
    # quatre contreforts : côtes de vaisseau plantées contre le fût
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2; c, s = math.cos(a), math.sin(a); r = lambda x, y, z: (x * c - y * s, x * s + y * c, z)
        H([r(*p) for p in [(8.4, -.7, 0), (8.4, .7, 0), (5.6, -.7, 0), (5.6, .7, 0), (6.6, -.6, 6), (6.6, .6, 6), (4.4, -.6, 6), (4.4, .6, 6)]], 'ardoise', .1)
        H([r(*p) for p in [(6.6, -.6, 6), (6.6, .6, 6), (4.2, -.6, 6), (4.2, .6, 6), (3.6, -.35, 13), (3.6, .35, 13), (3, -.35, 13), (3, .35, 13)]], 'rouge', .1)
        for z in (2, 4, 7.5): q = 8 - z * .28; B(*r(q, 0, 0)[:2], z, .5, 1.7, .35, 'acier', .05, rz=math.degrees(a))
    # fût : anneaux d'octogone bardés de tôles, certaines manquent
    HT = 27; ray = lambda z: 5.1 - 2.3 * (z / HT) ** .8
    T((0, 0, 1), (0, 0, HT), ray(1) - .45, 'sombre', 8, r2=ray(HT) - .4); z = 1.8; k = 0
    while z < HT - .5:
        h = R.uniform(1.7, 2.7); z1 = min(HT, z + h); bande = 9 < z < 14.5 or 19.5 < z < 23
        for i in range(8):
            for m in ((0, .5), (.5, 1)) if R.random() < .55 else ((0, 1),):
                if R.random() < .07: continue
                e = R.choice((0, .1, .1, .22)); a0, a1 = (i + m[0]) * math.pi / 4 + math.pi / 8, (i + m[1]) * math.pi / 4 + math.pi / 8
                A = [Vector((math.cos(math.pi / 8 + (i + q) * math.pi / 4), math.sin(math.pi / 8 + (i + q) * math.pi / 4), 0)) for q in (0, 1)]
                pts = []
                for zz in (z + .04, z1 - .04):
                    rr = ray(zz) / math.cos(math.pi / 8)
                    for d in (-.45, e):
                        for t in (m[0] + .012, m[1] - .012): v = A[0].lerp(A[1], t) * (rr + d); pts.append((v.x, v.y, zz))
                H(pts, R.choices(('rouge' if bande else 'ivoire', 'ardoise', 'acier'), (9, 1, .6))[0], .05)
        if k % 3 == 1:                                       # ceinture boulonnée
            for i in range(8):
                a = math.pi / 4 * i + math.pi / 4; rr = ray(z) + .1; B(math.cos(a) * rr, math.sin(a) * rr, z - .2, .5, rr * .86, .4, 'acier', .06, rz=math.degrees(a))
        if R.random() < .85:                                 # meurtrières
            for i in range(8):
                if R.random() < .42: a = math.pi / 4 * i + math.pi / 4; rr = ray((z + z1) / 2) + .13; x, y = math.cos(a) * rr, math.sin(a) * rr; B(x, y, z + h * .3, .16, .62, .95, 'sombre', .04, rz=math.degrees(a)); B(x * 1.015, y * 1.015, z + h * .3 + .22, .16, .3, .5, 'fenetre' if R.random() < .6 else 'gomme', 0, rz=math.degrees(a))
        z = z1; k += 1
    # gaines et échelle le long du fût
    for a, r0, m in ((-1.15, .24, 'acier'), (-1.02, .16, 'rouge'), (-2.3, .3, 'ardoise')):
        p = lambda z: (math.cos(a) * (ray(z) + .45), math.sin(a) * (ray(z) + .45), z)
        for q in range(9): T(p(1.5 + q * 2.8), p(1.5 + (q + 1) * 2.8), r0, m, 8); T(p(1.5 + q * 2.8 - .15), p(1.5 + q * 2.8 + .15), r0 * 1.5, 'sombre', 8, .03)
    # galerie : consoles, plancher, garde-corps, projecteurs
    o8 = lambda r, z, d=0: [(math.cos(math.pi / 8 + i * math.pi / 4 + d) * r, math.sin(math.pi / 8 + i * math.pi / 4 + d) * r, z) for i in range(8)]
    for x, y, _ in o8(1, 0): H([(x * 2.4, y * 2.4, HT - 3), (x * 2.7 - y * .15, y * 2.7 + x * .15, HT - 3), (x * 2.7 + y * .15, y * 2.7 - x * .15, HT - 3), (x * 5 - y * .15, y * 5 + x * .15, HT - .1), (x * 5 + y * .15, y * 5 - x * .15, HT - .1), (x * 2.4, y * 2.4, HT)], 'sombre', .04)
    H(o8(5.3, HT) + o8(5.3, HT + .35), 'acier', .08); H(o8(4.2, HT + .3) + o8(3.7, HT + 1.4), 'ardoise', .1); garde(o8(5.1, HT + .35), 1.1, True)
    for i, (x, y, _) in enumerate(o8(5.35, HT)):
        if i % 2: B(x, y, HT - .5, .7, .5, .45, 'sombre', .05, rz=45 * i); B(x * 1.05, y * 1.05, HT - .45, .3, .3, .3, 'fenetre', 0, rz=45 * i)
    # lanterne : cage lourde, lentille en étages, casque de blindage
    T((0, 0, HT + 1.4), (0, 0, HT + 5.4), 1.15, 'feu', 12)
    for i in range(9): T((0, 0, HT + 1.55 + i * .43), (0, 0, HT + 1.7 + i * .43), 1.7 + .35 * math.sin((i + .5) / 9 * math.pi), 'acier', 16)
    for x, y, _ in o8(2.75, 0): B(x, y, HT + 1.3, .34, .5, 4.4, 'sombre', .06, rz=math.degrees(math.atan2(y, x)))
    for z in (HT + 1.3, HT + 3.4): 
        L = o8(2.8, z)
        for a, b in zip(L, L[1:] + L[:1]): T(a, b, .1 if z > HT + 2 else .2, 'acier', 5)
    H(o8(3.5, HT + 5.6) + o8(3.6, HT + 6.1) + o8(1.6, HT + 7.8), 'rouge', .12); H(o8(3.2, HT + 5.3) + o8(3.2, HT + 5.7), 'sombre', .05); H(o8(1.3, HT + 7.7) + o8(.8, HT + 8.7), 'acier', .08)
    for i in range(4): a = i * math.pi / 2 + .6; H([(math.cos(a + d) * r, math.sin(a + d) * r, z) for d in (-.09, .09) for r, z in ((3.7, HT + 6), (3.7, HT + 6.4), (1.5, HT + 7.8), (1.5, HT + 8.1))], 'ardoise', .04)
    T((0, 0, HT + 8.6), (0, 0, HT + 13), .08, 'acier', 5); T((.5, 0, HT + 8), (.7, 0, HT + 11), .05, 'acier', 4); B(0, 0, HT + 13, .25, .25, .25, 'temoin', 0)
    # porte et bas du fût, bâtiments accolés
    caisse(0, -6.4, .2, 5, 3.4, 3, faces='seo', fen=.1); toit(0, -6.4, 3.2, 5, 3.4, 4); B(0, -8.3, .2, 1.9, .3, 2.4, 'sombre', .06); B(0, -8.5, 2.3, 1.4, .12, .16, 'fenetre', 0)
    caisse(-6.2, -2.2, .2, 3, 4, 2.2, rz=-12, faces='seo'); toit(-6.2, -2.2, 2.4, 3, 4, 4); caisse(6.3, 1.6, .2, 2.6, 4.6, 3.4, rz=8, faces='seo', fen=.3); toit(6.3, 1.6, 3.6, 2.6, 4.6, 5)
    debris(0, 0, 8.4, 10, 40, .1); C([(3.6, -4, 12), (7, -8, 7), (9, -10, .3)], .06); C([(-3.4, -3.6, 16), (-7, -7, 8), (-9.6, -9, .3)], .05)
    cuire('phare', [partie('n1')], RES, SPP, SORTIE)


def atelier():
    vider(); kit.R.seed(9); P = Pochoir(-1.6, 0, 1.6, 2); P.texte('F-02', -.92, .93, .2, 'noir'); P.texte('FONDERIE', -.95, .76, .07, 'noir', 'chakra'); P.danger(-.62, .47, .22, .53, .07); communs(31., P); objs = []
    # 1 : un tronçon de cargo retourné, sa cale ouverte sert de gueule de four
    prof = [(-4.6, 0), (-4.9, 1.6), (-4.1, 3.9), (-2.4, 5.1), (2.2, 5.1), (3.9, 4), (4.7, 1.6), (4.4, 0)]
    for i in range(5):                                       # couples du navire, bien visibles
        y = -2.9 + i * 1.7; q = 1.06 if i in (0, 4) else 1.03
        for a, b in zip(prof, prof[1:]): H([(x * k2 - 1, y + d, z * k2) for (x, z) in (a, b) for k2 in (.93, q) for d in (-.16, .16)], 'sombre' if i else 'rouge', .05)
        if i < 4:
            for a, b in zip(prof, prof[1:]):
                for t0, t1 in ((0, .5), (.5, 1)) if math.dist(a, b) > 2 else ((0, 1),):
                    if R.random() < .06: continue
                    e = R.choice((0, .02, .035)); pa = [a[j] + (b[j] - a[j]) * (t0 + .015) for j in (0, 1)]; pb = [a[j] + (b[j] - a[j]) * (t1 - .015) for j in (0, 1)]
                    H([(x * k2 - 1, yy, z * k2) for x, z in (pa, pb) for k2 in (.94, 1 + e) for yy in (y + .2, y + 1.5)], R.choices(('ardoise', 'ivoire', 'acier', 'rouge'), (5, 3, 1.4, .8))[0], .05)
    H([(x * .9 - 1, y, z * .9) for x, z in prof for y in (-2.3, 3.7)], 'sombre', 0)
    # façade : muraille et gueule de four
    B(-3.6, -2.75, 0, 2.6, .5, 3.4, 'ivoire', .1); B(2.1, -2.75, 0, 2.6, .5, 3.4, 'ivoire', .1); B(-.8, -2.85, 2.7, 4.6, .7, 1.3, 'rouge', .12); B(-1, -2.55, 0, 3.6, .5, 2.8, 'braise', 0)
    for i in range(7): B(-2.4 + i * .5, -2.85, 0, .14, .18, 2.8, 'sombre', .03)
    for x in (-2.75, 1.05): B(x, -3, 0, .45, .7, 3, 'acier', .08)
    B(-.85, -4, -.1, 4.4, 2.4, .25, 'acier', .06); boulons([(x * K, -3.2 * K, z * K) for x in (-2.8, -1.8, .2, 1.2) for z in (3, 3.7)], .1 * K, .08 * K)
    face(2.1, -3, .1, 2.4, 3.2, fen=.5, maxi=1.6, manque=0); toit(-1, .6, 4.85, 4, 5, 6, rebord=False, plein=False)
    # cheminée : une tuyère de fusée plantée tête en bas
    def cheminee(x, y, h, r):
        T((x, y, 3.5), (x, y, h - 1.4), r * .66, 'sombre', 10); T((x, y, h - 1.4), (x, y, h), r * .6, 'acier', 12, .05, r2=r * 1.05); T((x, y, h - .02), (x, y, h + .02), r * .8, 'gomme', 12)
        for z in range(5, int(h - 1), 2): T((x, y, z), (x, y, z + .3), r * .84, 'rouge' if z % 4 == 1 else 'acier', 10, .04)
        for a in (.6, 2.7, 4.8): T((x + math.cos(a) * r * .7, y + math.sin(a) * r * .7, h - 2.5), (x + math.cos(a) * 2.6, y + math.sin(a) * 2, 4), .035, 'acier', 4)
        echelle(x + r * .75, y - .1, 4.6, h - 1.4, 90)
    cheminee(-3.2, 1.8, 11, 1.05)
    caisse(5.2, 1.2, 0, 3, 4.4, 2.8, rz=6, faces='seo', fen=.35); toit(5.2, 1.2, 2.8, 3, 4.4, 5); C([(3, 1, 4.4), (4.4, .6, 3.4), (5, .4, 3)], .14, 'acier'); debris(0, -1, 4.6, 7.2, 30); objs.append(partie('n1'))
    # 2 : seconde tuyère et potence de levage
    cheminee(-.4, 2.4, 13, .9); treillis((5.4, 4.4, 0), (5.4, 4.4, 10.5), .8, 'acier'); treillis((7, 5.2, 10.6), (-.6, .4, 11.2), .6, 'rouge', 1.1); B(6.7, 5, 9.7, 1.6, 1.2, 1.1, 'beton', .1, rz=30); B(5.2, 4.2, 10.8, 1.3, 1.3, 1.5, 'ocre', .1, rz=30); B(5, 3.6, 11.3, .8, .1, .4, 'fenetre', 0, rz=30)
    T((.2, .8, 11), (.2, .8, 7.2), .04, 'gomme', 4); H([(x + .2, y + .8, z) for x in (-.9, .9) for y in (-.5, .5) for z in (6.7, 7.1)], 'rouge', .05); objs.append(partie('n2'))
    # 3 : halle haute sur le dos du cargo, marteau-pilon dehors
    caisse(1.4, 1.2, 4.7, 5, 4.4, 3.2, faces='seo', fen=.34, maxi=2); toit(1.4, 1.2, 7.9, 5, 4.4, 9); cheminee(2.6, 2.6, 13.6, .8)
    for x in (-6.9, -5): treillis((x, -2, 0), (x, -2, 5.6), .5, 'rouge', 1)
    B(-5.95, -2, 5.4, 3, 1.4, 1, 'ocre', .12); B(-5.95, -2, 2.6, 1.2, 1.1, 2.4, 'acier', .1); B(-5.95, -2, 0, 1.8, 1.7, 1, 'sombre', .12); B(-5.95, -2, 1, 1, .9, .2, 'braise', 0); objs.append(partie('n3'))
    cuire('atelier', objs, RES, SPP, SORTIE)


def terrain():
    """terrain libre : une fondation crevée dans la roche, fers à nu, pas de disque"""
    vider(); kit.R.seed(21); communs(60.)
    for x0, y0, x1, y1 in decoupe(-6.2, -5, 6.2, 5, 1.7, 3.6):
        if R.random() < .16: continue
        z = R.uniform(-.35, -.05); x, y = (x0 + x1) / 2, (y0 + y1) / 2; w, d = (x1 - x0) / 2 - .06, (y1 - y0) / 2 - .06
        c = [(x - w, y - d), (x + w, y - d), (x + w, y + d), (x - w, y + d)]; pts = []
        for i, (a, b) in enumerate(c):
            q = R.choice((0, 0, .15, .5)) * min(w, d); s = [(1, 1), (-1, 1), (-1, -1), (1, -1)][i]; pts += [(a + s[0] * q, b), (a, b + s[1] * q * R.uniform(.6, 1.4))]
        H([(a, b, zz) for a, b in pts for zz in (-1.4, z)], R.choices(('beton', 'acier', 'sombre'), (8, 1, 1))[0], .07)
    for x, y in ((-5.6, -4.4), (5.6, -4.4), (5.6, 4.4), (-5.6, 4.4), (0, 4.6), (-5.7, 0)):
        h = R.uniform(.5, 1.7); B(x, y, -.6, .9, .9, h + .6, 'beton', .1, rz=R.uniform(-6, 6))
        for i in range(4): a, b = x + (i % 2 - .5) * .45, y + (i // 2 - .5) * .45; T((a, b, h - .1), (a + R.uniform(-.25, .25), b + R.uniform(-.25, .25), h + R.uniform(.4, 1.1)), .035, 'rouge', 4)
    debris(0, 0, 5, 6.8, 16, -.1); C([(-6, 3, .1), (-3, 3.6, .05), (-1, 2, .06), (2, 2.4, .05), (6.4, 1, .1)], .09); B(5.7, -4.4, 1.2, .2, .2, .2, 'temoin', 0)
    cuire('terrain', [partie('n1')], RES, SPP, SORTIE)


if __name__ == '__main__':
    for q in sys.argv[1:]: globals()[q]()
