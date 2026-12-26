"""Maquettes de la base, rendues sous Blender : python concepts.py anneau|reacteur|epave [largeur] [spp]"""
import kit, essai
from kit import *
from mathutils import Matrix
from PIL import ImageFilter, ImageChops
LARG = int(sys.argv[2]) if len(sys.argv) > 2 else 800; ECH = int(sys.argv[3]) if len(sys.argv) > 3 else 24
OBJ = []; FLOTTE = True                     # rochers autour de l'astéroïde


def forme(fn):
    """reprend une pièce d'essai.py sans la cuire"""
    pris = []; essai.vider = lambda: None; essai.cuire = lambda nom, objs, *a: pris.extend(objs); fn(); return pris


def poser(objs, x, y, z=0, rz=0, s=1., copie=True):
    for o in objs:
        q = bpy.data.objects.new('p', o.data) if copie else o
        if copie: bpy.context.collection.objects.link(q)
        q.matrix_world = Matrix.Translation((x * K, y * K, z * K)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Scale(s, 4); OBJ.append(q)


def cacher(objs):
    for o in objs: o.location = (0, 0, -900)


def batisse(g, w, d, h, tour=0, vitres='fenetre'):
    """bâtiment de récupération : volumes emboîtés, étage en retrait, machines"""
    R.seed(g); caisse(0, 0, 0, w, d, h, faces='seo', fen=.3, vitres=vitres); toit(0, 0, h, w, d, 8)
    caisse(w * .16, d * .1, h, w * .55, d * .6, h * .7, faces='seo', fen=.34, vitres=vitres); toit(w * .16, d * .1, h * 1.7, w * .55, d * .6, 6)
    caisse(-w * .52, -d * .2, 0, w * .3, d * .5, h * .55, faces='seo', fen=.2); toit(-w * .52, -d * .2, h * .55, w * .3, d * .5, 3)
    B(w * .1, -d / 2 - .3, 0, 1.8, .5, 2.3, 'sombre', .06); B(w * .1, -d / 2 - .6, 2.4, 1.6, .2, .16, 'fenetre', 0)
    if tour: treillis((-w * .3, d * .25, h), (-w * .3, d * .25, h + tour), .9, 'acier'); B(-w * .3, d * .25, h + tour, 1.5, 1.5, 1, 'rouge', .08); T((-w * .3, d * .25, h + tour + 1), (-w * .3, d * .25, h + tour + 4), .06, 'acier', 4); B(-w * .3, d * .25, h + tour + 4, .25, .25, .25, 'temoin', 0)
    C([(w * .4, -d * .4, h * 1.5), (w * .62, -d * .5, h), (w * .7, -d * .6, .1)], .1); debris(0, 0, w * .62, w * .8, 12); return [partie('bat')]


def parabole():
    R.seed(5); caisse(0, 0, 0, 6, 6, 3, faces='seo', vitres='froid', fen=.4); toit(0, 0, 3, 6, 6, 5); T((0, 0, 3), (0, 0, 5.4), .9, 'sombre', 8, .05); n = 14; d = Vector((-.45, -.62, .64)).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); c = Vector((0, 0, 7.2))
    for k in range(3):
        r0, r1 = .5 + k * 1.25, .5 + (k + 1) * 1.25 - .06
        for i in range(n):
            if R.random() < .05: continue
            P = []
            for q in (i + .02, i + .98):
                a = q / n * 2 * math.pi
                for r in (r0, r1): v = c + (u * math.cos(a) + w * math.sin(a)) * r + d * (r * r * .11); P += [tuple(v), tuple(v - d * .14)]
            H(P, R.choices(('ivoire', 'acier', 'ardoise'), (7, 1, 1))[0], .03)
    f = c + d * 3.6
    for i in range(3): a = i * 2.1; T(tuple(c + (u * math.cos(a) + w * math.sin(a)) * 3.6 + d * 1.4), tuple(f), .07, 'acier', 5)
    B(f.x, f.y, f.z - .3, .6, .6, .6, 'froid', .05); return [partie('parabole')]


def cuves():
    R.seed(8); caisse(-1, 1.6, 0, 7, 3.6, 3, faces='seo', mats=('ivoire', 'vert2', 'ardoise') if 'vert2' in MATS else ('ivoire', 'ardoise'), vitres='cuve', fen=.4); toit(-1, 1.6, 3, 7, 3.6, 7)
    for x, y, h in ((-3.4, -2.2, 3.4), (-.2, -2.6, 3.4), (3, -2, 3.4), (4.6, 1.6, 5)):
        T((x, y, .4), (x, y, h), .85, 'cuve', 12); T((x, y, 0), (x, y, .7), 1.25, 'sombre', 8, .06); T((x, y, h), (x, y, h + .7), 1.25, 'acier', 8, .1, r2=.6)
        for i in range(6): a = i * math.pi / 3; B(x + math.cos(a) * 1.05, y + math.sin(a) * 1.05, .5, .16, .3, h - .4, 'sombre', .03, rz=math.degrees(a))
        C([(x, y, h + .6), (x, y + .8, h + 1.6), (x * .8, 2, 3.6)], .16, 'rouge')
    return [partie('cuves')]


def navire(g=1):
    """vaisseau de passage"""
    R.seed(g); H([(x, y, z) for x, y, z in [(-9, -1.6, 0), (-9, 1.6, 0), (-8, -2, 2), (-8, 2, 2), (5, -1.4, 0), (5, 1.4, 0), (4, -1.5, 1.8), (4, 1.5, 1.8), (10, -.4, .5), (10, .4, .5)]], 'ivoire', .1)
    for i in range(16): B(R.uniform(-7, 4), R.choice((-1, 1)) * R.uniform(.4, 1.7), R.uniform(.2, 2), R.uniform(1, 2.8), R.uniform(.5, 1.2), R.uniform(.3, .9), R.choice(('ardoise', 'rouge', 'acier', 'ivoire')), .06)
    for s in (-1, 1): H([(-7, s * 1.6, .8), (-2, s * 1.6, .8), (-7.5, s * 5, .5), (-5, s * 5, .5), (-7, s * 1.6, 1.2), (-2, s * 1.6, 1.2), (-7.5, s * 5, .7), (-5, s * 5, .7)], 'rouge', .05); T((-9.8, s * .9, 1), (-8.6, s * .9, 1), .8, 'sombre', 10, .05); T((-9.85, s * .9, 1), (-9.7, s * .9, 1), .62, 'froid', 10)
    for i in range(7): B(3.2 - i * .7, -1.62, 1.2, .3, .1, .16, 'fenetre', 0)
    return [partie('navire')]


def coeur(r=5.2, cage=True):
    """la lumière : un noyau d'étoile dans ses anneaux de contention"""
    F.PIECES; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=r * .62 * K); F._obj(bm, 'soleil', 0)
    if not cage: return [partie('coeur')]
    for j, (inc, rr) in enumerate(((.35, 1.0), (1.25, 1.22))):
        n = 28; M = Matrix.Rotation(inc, 3, 'X') @ Matrix.Rotation(j * .9, 3, 'Y')
        for i in range(n):
            if j == 1 and i in (4, 5): continue
            P = []
            for q in (i + .03, i + .97):
                a = q / n * 2 * math.pi
                for d, z in ((0, -.7), (0, .7), (.9, -.45), (.9, .45)): P.append(tuple(M @ Vector((math.cos(a) * (r * rr + d), math.sin(a) * (r * rr + d), z))))
            H(P, ('rouge' if i % 7 == 0 else 'ardoise' if i % 3 else 'ivoire'), .06)
    return [partie('coeur')]


def roche(rx, ry, creux=0, h=26, graine=3):
    """plateau de roche stratifiée"""
    from mathutils import noise
    matiere('roche', (.105, .058, .038), usure=0, rug=.94, rouille=.15, crasse=1.3, relief=2.2, graine=80, poussiere=.5); bm = bmesh.new(); N, Q = 260, 110; V = []
    fb = lambda x, y, z, o=6: noise.fractal((x + graine * 7, y, z), .8, 2.1, o)
    for j in range(Q + 1):
        t = j / Q; L = []
        for i in range(N):
            a = 2 * math.pi * i / N; ca, sa = math.cos(a), math.sin(a); bord = 1 + .16 * fb(ca * 1.6, sa * 1.6, 0) + .05 * fb(ca * 6, sa * 6, 4)
            if t < .62: q = t / .62; x, y = ca * q * rx * bord, sa * q * ry * bord; z = -.5 + fb(x * .055, y * .055, 1) * 1.5 * min(1, q * 1.4) + abs(fb(x * .2, y * .2, 2)) * .55 + max(0, q - .84) * 16 * max(0, fb(ca * 3, sa * 3, 7) + .1) - max(0, q - .95) * 30
            else: q = (t - .62) / .38; k = (1 - q ** 1.7) * bord; s = math.floor(q * 13) / 13; z = -2 - q * h; k *= 1 + .1 * fb(ca * 4, sa * 4, q * 9) + .035 * ((q * 13) % 1); x, y = ca * k * rx, sa * k * ry
            L.append(bm.verts.new((x * K, y * K, z * K)))
        V.append(L)
    for j in range(Q):
        for i in range(N): bm.faces.new((V[j][i], V[j][(i + 1) % N], V[j + 1][(i + 1) % N], V[j + 1][i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4); F._obj(bm, 'roche', 0, lisse=40)
    for i in range(110):
        a, q = R.uniform(0, 6.28), R.choice((R.uniform(.78, .98), R.uniform(.2, .95))); s = R.uniform(.3, 1) ** 2 * 2.2; x, y = math.cos(a) * q * rx, math.sin(a) * q * ry
        H([(x + R.gauss(0, s), y + R.gauss(0, s), R.uniform(-.8, 1) * s * .9) for _ in range(11)], 'roche', .08)
    return [partie('roche')]


# ------------------------------------------------------------------- les trois pistes
def anneau():
    RA = 43; n = 24; pas = 360 / n; varis = []
    for v in range(4):
        R.seed(40 + v); l = 2 * math.pi * (RA + 7) / n - .35; li = l * (RA - 7) / (RA + 7)
        H([(x, s * (l if x > 0 else li) / 2, z) for s in (-1, 1) for x, z in ((-7, -.4), (7, -.4), (-5, -6), (5.4, -6))], 'sombre', .1)
        for x0, y0, x1, y1 in decoupe(-7, -li / 2, 7, li / 2, 1.4, 3.4): B((x0 + x1) / 2, (y0 + y1) / 2, -.45, x1 - x0 - .08, y1 - y0 - .08, R.choice((.4, .45, .5)), R.choices(('ardoise', 'acier', 'sombre', 'beton'), (5, 2, 2, 2))[0], .05)
        face(7, 0, -3.4, l, 3.2, rz=90, fen=.34, maxi=2.6); face(6, 0, -6.2, l * .96, 2.6, rz=90, fen=.1, mats=('ardoise', 'sombre', 'rouge')); face(-7, 0, -3.4, li, 3.2, rz=-90, fen=.4)
        for s in (-1, 1): B(s * 7, 0, -.3, .5, l if s > 0 else li, .9, 'rouge' if v == 1 else 'ivoire', .08)
        B(0, l / 2 - .1, -6.3, 15.4, .7, 7, 'acier', .1); C([(7.3, -l / 2, -1), (7.6, 0, -1.4), (7.3, l / 2, -1)], .12)
        for y in (-l * .3, l * .3): B(7.4, y, -.1, .3, .3, .3, 'fenetre', 0)
        varis.append([partie(f'seg{v}')])
    R.seed(50); l = 2 * math.pi * RA / n
    for x, z in ((-5.5, -1), (5.5, -1), (0, -5)): treillis((x, -l / 2 - .6, z), (x, l / 2 + .6, z), 1, 'acier', 1.6)
    for y in (-l / 2, 0, l / 2): treillis((-5.5, y, -1), (5.5, y, -1), .6, 'rouge', 1.4); treillis((-5.5, y, -1), (0, y, -5), .5, 'sombre', 1.4); treillis((5.5, y, -1), (0, y, -5), .5, 'sombre', 1.4)
    for i in range(5): B(R.uniform(-4, 4), R.uniform(-4, 4), -.7, 2.4, 2.6, .3, 'ardoise', .06, rz=R.uniform(-9, 9))
    vide = [partie('vide')]
    absents = {3, 4, 14, 15, 16}
    for i in range(n): a = math.radians(i * pas); poser(vide if i in absents else varis[(i * 7) % 4], math.cos(a) * RA, math.sin(a) * RA, 0, i * pas)
    for v in varis + [vide]: cacher(v)
    # quatre rayons jusqu'au cœur
    R.seed(60)
    for i in range(3):
        a = math.radians(38 + i * 120); c, s = math.cos(a), math.sin(a)
        for d in (-1.7, 1.7): treillis((c * 9 - s * d, s * 9 + c * d, -2), (c * 36 - s * d, s * 36 + c * d, -2), 1.3, 'acier', 1.9)
        for q in range(11, 36, 3): caisse(c * q, s * q, -3, 2.8, 3.2, R.uniform(1.6, 2.4), rz=math.degrees(a), faces='ns', maxi=2, fen=.3)
        H([(c * q - s * d, s * q + c * d, z) for q, w, zz in ((6.4, 1.6, 3), (11, 3, 1)) for d in (-w, w) for z in (-4, zz)], 'rouge', .15)
    for i in range(12):
        a = i * math.pi / 6; B(math.cos(a) * 8.4, math.sin(a) * 8.4, -3.4, 1.5, 4.3, 2, 'ardoise' if i % 3 else 'ivoire', .14, rz=math.degrees(a))
    OBJ.extend([partie('rayons')]); q = coeur(6.6); poser(q, 0, 0, 5.5); cacher(q)
    villes(lambda i: (math.cos(math.radians(i)) * RA, math.sin(math.radians(i)) * RA), [(262, 'forge'), (294, 'cuves'), (322, 'c'), (236, 'dock'), (205, 'a'), (172, 'b'), (116, 'para'), (90, 'a'), (30, 'b'), (0, 'c')])


def villes(ou, liste, s=.95):
    F_ = {'forge': lambda: forme(essai.atelier), 'cuves': cuves, 'para': parabole, 'a': lambda: batisse(3, 7, 6, 3.4, 6), 'b': lambda: batisse(12, 8, 6.4, 4.2), 'c': lambda: batisse(27, 6.4, 6, 5, 5, 'froid'), 'dock': lambda: navire(4)}
    fait = {}
    for a, k in liste:
        if k not in fait: fait[k] = F_[k](); cacher(fait[k])
        x, y = ou(a); poser(fait[k], x, y, 1.6 if k == 'dock' else 0, 20 if k == 'dock' else R.uniform(-14, 14), .8 if k == 'dock' else s)


def plots():
    fd = forme(essai.terrain); cacher(fd); return fd


def reacteur():
    R.seed(7); OBJ.extend(roche(58, 42)); fd = plots(); L = [(-34, -14), (-14, -23), (10, -24), (33, -15), (-42, 6), (-22, 0), (24, 0), (43, 5), (-28, 24), (0, 30), (28, 24)]
    for x, y in L: poser(fd, x, y, 0, R.uniform(-20, 20))
    R.seed(70)
    # trois bras énormes, coudés, qui tiennent l'étoile
    for i in range(3):
        a = math.radians(-90 + 60 + i * 120); c, s = math.cos(a), math.sin(a); G = lambda q, d, z: (c * q - s * d, s * q + c * d, z)
        prof = [(16, 0, 3.6), (18, 9, 3), (16.5, 18, 2.4), (11.5, 25, 1.8), (6.6, 27.5, 1.1)]
        for (q0, z0, w0), (q1, z1, w1) in zip(prof, prof[1:]):
            H([G(q + e, d, z) for q, z, w in ((q0, z0, w0), (q1, z1, w1)) for d in (-w * .55, w * .55) for e in (-w * .7, w * .7)], 'sombre', .1); m = 4
            for j in range(m):
                t0, t1 = j / m + .02, (j + 1) / m - .02
                for sd in (-1, 1):
                    if R.random() < .1: continue
                    P = []
                    for t in (t0, t1):
                        q, z, w = q0 + (q1 - q0) * t, z0 + (z1 - z0) * t, w0 + (w1 - w0) * t
                        for e in (-w * .78, w * .78): P += [G(q + e, sd * w * .4, z), G(q + e * .86, sd * w * .72, z)]
                    H(P, R.choices(('ivoire', 'ardoise', 'rouge'), (5, 4, 1))[0], .07)
            C([G(q0 + w0, .6, z0 + .5), G((q0 + q1) / 2 + w0 + .6, 1, (z0 + z1) / 2), G(q1 + w1, .6, z1)], .22, 'rouge')
        caisse(*G(18, 0, 0)[:2], -.3, 8, 8, 3.4, rz=math.degrees(a) + 90, fen=.3); toit(*G(18, 0, 0)[:2], 3.1, 8, 8, 6, plein=True)
        B(*G(5.8, 0, 0)[:2], 26.2, 2.4, 3, 2.6, 'rouge', .2, rz=math.degrees(a)); B(*G(4.6, 0, 0)[:2], 26.9, .5, 1.6, 1.2, 'feu', 0, rz=math.degrees(a))
    for i in range(16): a = i * math.pi / 8; H([(math.cos(a + d) * r, math.sin(a + d) * r, z) for d in (-.17, .17) for r, z in ((8, -.5), (12.5, -.5), (8.4, 2.6), (11, 1.8))], 'ardoise' if i % 4 else 'ivoire', .1)
    T((0, 0, -1), (0, 0, 1.4), 8, 'sombre', 16); T((0, 0, 1.4), (0, 0, 1.6), 4.5, 'braise', 16)
    OBJ.append(partie('bras')); q = coeur(6.2); poser(q, 0, 0, 23); cacher(q)
    villes(lambda i: L[i], [(0, 'a'), (1, 'forge'), (3, 'dock'), (5, 'b'), (6, 'para'), (7, 'cuves'), (8, 'c')])


def epave():
    R.seed(17); OBJ.extend(roche(62, 40, graine=9)); fd = plots(); L = [(-42, -14), (-22, -22), (0, -24), (22, -22), (42, -12), (-46, 6), (47, 8)]
    for x, y in L: poser(fd, x, y, 0, R.uniform(-20, 20))
    R.seed(77); prof = [(-1, -.9), (-1.12, -.1), (-.94, .52), (-.5, .95), (.5, .95), (.94, .52), (1.12, -.1), (1, -.9)]
    # coque géante couchée, éventrée au milieu : la lumière est dans la brèche
    N = 23; lon = 84
    def coupe(i): t = i / N; r = 11.5 * min(1, .3 + 2.4 * t) * min(1, .5 + 1.6 * (1 - t)); return -lon / 2 + t * lon, 13 + 2.2 * math.sin(t * 3), r
    for i in range(N + 1):
        x, y, r = coupe(i); breche = 9 <= i <= 14
        for a, b in zip(prof, prof[1:]):
            if breche and i in (11, 12) and a[1] > .3 and R.random() < .6: continue
            H([(x + d, y + q[0] * r * k, 5 + q[1] * r * k) for q in (a, b) for k in (.9, .98) for d in (-.35, .35)], 'rouge' if breche else 'sombre', .08)
        if i == N or breche and i < 14 and i > 8: continue
        x1, y1, r1 = coupe(i + 1)
        for s, (a, b) in enumerate(zip(prof, prof[1:])):
            for t0, t1 in ((0, .5), (.5, 1)) if math.dist(a, b) > .7 else ((0, 1),):
                if R.random() < (.3 if i in (7, 8, 14, 15) else .05): continue
                e = R.choice((0, .015, .03)); P = []
                for xx, yy, rr in ((x + .1, y, r), (x1 - .1, y1, r1)):
                    for t in (t0 + .012, t1 - .012):
                        for k in (.95, 1 + e): P.append((xx, yy + (a[0] + (b[0] - a[0]) * t) * rr * k, 5 + (a[1] + (b[1] - a[1]) * t) * rr * k))
                H(P, R.choices((('ardoise' if s in (0, 6) else 'ivoire'), 'acier', 'ardoise', 'rouge'), (14, .7, .9, .5 if i not in (4, 18) else 60))[0], .07)
                if R.random() < .3 and s in (0, 1, 2):
                    m = sum((Vector(p) for p in P), Vector()) / len(P)
                    for w in range(3): B(m.x - .8 + w * .8, m.y - .45 - .1 * s, m.z, .45, .5, .3, 'fenetre' if R.random() < .6 else 'gomme', 0)
    for i in range(26): x = R.uniform(-8, 9); B(x, 13 + R.uniform(-8, 5), R.uniform(-1, 7), R.uniform(1, 4), R.uniform(1, 3), R.uniform(.3, 1), R.choice(('sombre', 'acier', 'rouge', 'ardoise')), .08, rx=R.uniform(-30, 30), ry=R.uniform(-30, 30), rz=R.uniform(0, 90))
    for z, x in ((14.5, -26), (15, -22), (14, 26)): caisse(x, 14, z, 7, 6, 3.4, fen=.45, maxi=2); toit(x, 14, z + 3.4, 7, 6, 8)
    for s in (-1, 0, 1): T((lon / 2 - 1, 13 + s * 6, 5), (lon / 2 + 5, 13 + s * 6, 5), 2.2, 'sombre', 12, .15, r2=3)
    for x in (-13, 13): treillis((x, 0, 0), (x, 0, 24), 1.4, 'rouge', 2)
    treillis((-13, 0, 24), (13, 0, 24), 1.6, 'rouge', 2.2); B(2, 0, 22.4, 3, 2.4, 1.8, 'ocre', .15); T((2, 0, 22), (2, 2, 14), .08, 'gomme', 4)
    OBJ.append(partie('mere')); q = coeur(5.4); poser(q, .5, 9, 9.5); cacher(q)
    villes(lambda i: L[i], [(0, 'para'), (1, 'a'), (2, 'forge'), (4, 'cuves'), (6, 'c'), (3, 'dock')])


# ------------------------------------------------------------------- le comptoir : un astéroïde habité
from mathutils import noise as NZ
_fb = lambda x, y, z, o=6: NZ.fractal((x + 31, y - 7, z), .85, 2.1, o)
PLOTS = [(-43, -15), (-25, -24), (-8, -27), (12, -26), (30, -21), (46, -11), (-34, -4), (33, -3)]


def lisse(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)


def sol(x, y):
    """hauteur du sol : une plaine devant, le massif derrière, la faille qui le fend jusqu'au coeur"""
    r = math.hypot(x / 64, (y - 6) / 50); b = _fb(x * .05, y * .05, 1); d = _fb(x * .17, y * .17, 3)
    z = b * 1.6 + abs(d) * .7
    av = 3 + 5 * _fb(x * .06, 0, 9, 3) + (abs(x) / 60) ** 2 * 3
    m = lisse(av, av + 13, y) * (1 - lisse(.8, 1.02, r) * .75) * (31 - 13 * (abs(x + 6) / 56) ** 1.6 + 9 * _fb(x * .045, y * .045, 5) + 3.2 * d)
    g = lisse(5.6, 9.4, abs(x - 1.5 - 1.6 * _fb(y * .09, 2, 2, 3)) + max(0, y - 22) * .9 + d * 1.2); m *= g
    if m > 3: q = 3.1; k = math.floor(m / q); m = m * .45 + .55 * q * (k + lisse(.35, .95, m / q - k))      # bancs de roche
    p = min([1] + [lisse(7, 11, math.hypot(x - a, (y - c) * 1.1)) for a, c in PLOTS])
    return (z + max(0, m)) * p - (1 - p) * .1 - lisse(.9, 1.04, r) * 5


def asteroide():
    matiere('roche', (.098, .062, .045), usure=0, rug=.95, rouille=.12, crasse=1.35, relief=2.6, graine=80, poussiere=.42); bm = bmesh.new(); N, Q = 420, 230; V = []
    for j in range(Q + 1):
        t = j / Q; L = []
        for i in range(N):
            a = 2 * math.pi * i / N; ca, sa = math.cos(a), math.sin(a); bord = 1 + .15 * _fb(ca * 1.5, sa * 1.5, 0) + .05 * _fb(ca * 6, sa * 6, 4)
            if t < .7: q = t / .7; x, y = ca * q * 62 * bord, 6 + sa * q * 47 * bord; z = sol(x, y)
            else:
                q = (t - .7) / .3; k = max(0, math.cos(q * math.pi / 2)) ** .62 * bord * (1 + .16 * _fb(ca * 2.4, sa * 2.4, q * 3) * math.sin(q * math.pi) + .05 * _fb(ca * 9, sa * 9, q * 9)); x, y = ca * k * 62, 6 + sa * k * 47; z = sol(ca * 62 * bord, 6 + sa * 47 * bord) * (1 - q) ** 4 - q * 46 - 3.5 * abs(_fb(ca * 5, sa * 5, q * 6))
            # cassures : la roche se fend en blocs anguleux (cellules), sauf sur la plaine et les terrains
            w = 1 if t >= .7 else lisse(1.5, 6, z) * (1 if min(math.hypot(x - a2, y - c) for a2, c in PLOTS) > 10 else 0)
            if w:
                for ech, amp in ((.105, 2.9), (.27, 1.05)):
                    p = Vector((x, y, z * .8)) * ech; d2, pts = NZ.voronoi(p); c0 = pts[0]; h = NZ.cell_vector(c0 * 7.3) - Vector((.5, .5, .5)); n = (p - c0); e = (h.x * 1.1 + n.dot(h) * 1.6 - .35 * lisse(.12, 0, d2[1] - d2[0])) * amp * w
                    if t < .7: y -= e; z += e * .5
                    else: q2 = math.hypot(x, y - 6) or 1; x += x / q2 * e; y += (y - 6) / q2 * e; z += h.z * amp * .5
            L.append(bm.verts.new((x * K, y * K, z * K)))
        V.append(L)
    for j in range(Q):
        for i in range(N): bm.faces.new((V[j][i], V[j][(i + 1) % N], V[j + 1][(i + 1) % N], V[j + 1][i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4); F._obj(bm, 'roche', 0, lisse=30)
    for i in range(150):
        a, q = R.uniform(0, 6.28), R.uniform(.12, .97); x, y = math.cos(a) * q * 60, 6 + math.sin(a) * q * 45; s = R.uniform(.25, 1) ** 2 * 2
        if min(math.hypot(x - a2, y - c) for a2, c in PLOTS) < 8 or abs(x - 1.5) < 6 and y < 24: continue
        z = sol(x, y); H([(x + R.gauss(0, s), y + R.gauss(0, s), z + R.uniform(-.8, 1) * s * .9) for _ in range(11)], 'roche', .08)
    for i in range(34 if FLOTTE else 0):
        a, q = R.uniform(0, 6.28), R.uniform(1.25, 2.3); s = R.uniform(.4, 1) ** 2 * 3.4; x, y, z = math.cos(a) * q * 60, math.sin(a) * q * 52 + 10, R.uniform(-26, 34)
        H([(x + R.gauss(0, s), y + R.gauss(0, s), z + R.gauss(0, s * .8)) for _ in range(13)], 'roche', .1)
    return [partie('roche')]


def flanc(x, z):
    """le point du massif, face au joueur, où le sol atteint la hauteur z"""
    y = 0.
    while y < 40 and sol(x, y) < z: y += .5
    return y


def porte(stade):
    """au fond de la faille : ce qui enferme le coeur. Fermée, forcée, puis éclatée."""
    y = 21; e = (0.35, 1.5, 4.2)[stade - 1]
    for s in (-1, 1):
        H([(1.5 + s * a, y + d, z) for a, z in ((9, -1), (9, 22), (6.4, 25), (5.2, 19), (5.6, -1)) for d in (-2, 2)], 'sombre', .2); caisse(1.5 + s * 7.6, y - 2.2, 0, 2.6, 1.4, 21, faces='s', fen=.12, maxi=2.4, mats=('ardoise', 'ardoise', 'acier', 'rouge'))
        for j in range(5):
            z = 1 + j * 3.7; pen = 0 if stade < 3 else R.uniform(-.8, .8); a = 1.5 + s * (e + pen)
            H([(a + s * q, y + d, zz) for q, zz in ((0, z), (5.4, z), (5.4, z + 3.5), (0, z + 3.5), (-.25 if j % 2 else .1, z + 1.75)) for d in (-.7, .7)], ('ivoire', 'ardoise', 'ivoire', 'rouge', 'ardoise')[j], .12)
            B(a + s * 2.4, y - 1, z + 1.3, 2.6, .5, .8, 'acier', .08); boulons([((a + s * q) * K, (y - .72) * K, (z + .4) * K) for q in (.8, 2, 3.2, 4.4)], .16 * K, .12 * K)
    H([(1.5 + a, y + d, z) for a, z in ((-9, 19.4), (9, 19.4), (7, 25), (-7, 25)) for d in (-2.2, 2.2)], 'ardoise', .2); B(1.5, y - 2.4, 20.4, 7, .5, 2.4, 'rouge', .12)
    if stade < 3:
        for z in (4.6, 10.6, 15.4): B(1.5, y - 1.6, z, 9.6, .8, 1.1, 'rouge' if stade == 1 else 'acier', .14)      # barres : fermé de l'extérieur
    for x in (-3, 6): B(x, y - 2.7, 21.2, .5, .3, .5, 'temoin', 0)


def quai(x, y, z, l=9):
    B(x, y - l / 2, z - .5, 5.4, l, .5, 'acier', .06); treillis((x - 2, y, z - 3.4), (x - 2, y - l + .6, z - .7), .5, 'rouge', 1.4); treillis((x + 2, y, z - 3.4), (x + 2, y - l + .6, z - .7), .5, 'rouge', 1.4); garde([(x - 2.6, y, z), (x - 2.6, y - l, z)]); garde([(x + 2.6, y, z), (x + 2.6, y - l, z)])
    for i in range(4): 
        for s in (-1, 1): B(x + s * 2.6, y - 1 - i * (l - 2) / 3, z, .2, .2, .3, 'fenetre', 0)


def comptoir(stade):
    R.seed(17); OBJ.extend(asteroide()); fd = plots()
    for x, y in PLOTS: poser(fd, x, y, 0, R.uniform(-20, 20))
    R.seed(90 + stade * 0); porte(stade)
    # habitations accrochées aux bancs du massif : trois au début, une ville ensuite
    sites = [(-20, 8), (17, 7), (-13, 15), (25, 14), (-30, 7), (13, 17), (37, 8), (-24, 18), (31, 19), (-41, 9), (-10, 24), (20, 23), (44, 6), (-34, 15), (10, 26)]
    for n, (x, z) in enumerate(sites[:3 if stade == 1 else 15]):
        y = flanc(x, z + 1.5); w, h = R.uniform(4.4, 7), R.uniform(2.6, 4.4); caisse(x, y + 1.2, z - .6, w, 5, h, faces='seo', fen=.5, eteint=.75 if stade == 1 else .28, maxi=2); toit(x, y + 1.2, z - .6 + h, w, 5, 6)
        for s in (-1, 1): T((x + s * w * .4, y - 1.2, z - .5), (x + s * w * .3, y + 1, z - 4), .16, 'acier', 6)
        if n % 3 == 1: quai(x, y - 1, z, 8)
        if n % 4 == 2: B(x + w * .2, y - 1.5, z + h * .3, 1.1, .2, 2, 'braise' if n % 8 else 'froid', .05)
        if n and stade > 1: xo, zo = sites[n - 1]; C([(x, y - 1.6, z + 1), ((x + xo) / 2, y - 3, (z + zo) / 2 - 1.5), (xo, flanc(xo, zo + 1.5) - 1.2, zo + 1)], .07)
    # un morceau de cargo soudé dans la roche : l'entrée du comptoir
    for i in range(6):
        x = -27 + i * 2.6; r = 5.6 - i * .28; y = flanc(-22, 3) + 2.4
        for k in range(9):
            a0, a1 = -.5 + k * .48, -.5 + (k + 1) * .48 - .03
            if R.random() < .1: continue
            H([(x + d, y - math.sin(a) * r * q, 1.6 + math.cos(a - 1.5) * r * q * .5 + 2) for a in (a0, a1) for q in (.93, 1) for d in (0, 2.45)], R.choices(('ivoire', 'ardoise', 'rouge'), (6, 2, .6))[0], .06)
    if stade > 1:                                            # passerelles au-dessus de la faille, enseignes, grues
        for z in (8.4, 15): treillis((-7.4, 12, z), (10.6, 12, z), 1.4, 'acier', 1.8); B(1.5, 12, z + .7, 18, 1.8, .2, 'ardoise', .04)
        for i in range(9): B(-6 + i * 2, 11, z - .9, .22, .22, .3, 'fenetre', 0)
        for x, y in ((-14, -14), (20, -13)):
            treillis((x, y, 0), (x, y, 13), 1, 'rouge', 1.5); treillis((x - 3, y, 13.4), (x + 8, y - 2, 13.8), .8, 'rouge', 1.3); B(x - 2.6, y, 12.2, 1.6, 1.4, 1.6, 'beton', .1); B(x + .4, y - .2, 11.6, 1.4, 1.3, 1.5, 'ocre', .1); T((x + 6.6, y - 1.8, 13.3), (x + 6.6, y - 1.8, 7), .06, 'gomme', 4); B(x + 6.6, y - 1.8, 5.2, 2.6, 1.8, 1.8, 'ocre', .08)
        for i in range(70):                                  # caisses, étals et bâches du marché
            x, y = R.gauss(0, 13), R.uniform(-17, -3)
            if min(math.hypot(x - a, y - c) for a, c in PLOTS) < 8.5: continue
            z = sol(x, y); q = R.random(); rz = R.choice((0, 90)) + R.uniform(-14, 14)
            if q < .6: B(x, y, z, R.uniform(1.2, 3.4), R.uniform(1, 1.6), R.uniform(.8, 1.7), R.choice(('ocre', 'rouge', 'ivoire', 'ardoise', 'vert2')), .07, rz=rz)
            else:
                B(x, y, z + 2, 2.8, 2.2, .12, R.choice(('rouge', 'ivoire', 'ocre')), .03, rx=9, rz=rz); B(x, y, z, 2, .9, .9, 'sombre', .05, rz=rz); B(x, y - .6, z + 1.75, .5, .16, .16, 'fenetre', 0, rz=rz)
                for s in (-1, 1): T((x + s * 1.2, y - .8, z), (x + s * 1.2, y - .8, z + 2), .05, 'acier', 4)
    for i in range(22 if stade > 1 else 7):                   # balises du chemin qui mène à la faille
        q = i / 21 if stade > 1 else i / 6; x = 1.5 + (-1) ** i * 3 + math.sin(q * 5) * 1.6; y = -34 + q * 48; z = sol(x, y); T((x, y, z - .3), (x, y, z + 1), .08, 'acier', 5); B(x, y, z + 1, .3, .3, .3, 'fenetre', 0)
    if stade == 3:                                           # l'essaim gagne la pierre et la tôle
        matiere('chitine', (.055, .018, .016), usure=.1, rug=.42, rouille=.2, crasse=1.2, relief=2, graine=120); matiere('chair', (.16, .035, .028), usure=0, rug=.38, rouille=0, crasse=1., relief=1.6, graine=130)
        for i in range(46):
            a = -math.pi / 2 + R.gauss(0, .75); L = R.uniform(14, 46); P = []; x, y = 1.5 + R.uniform(-3, 3), 17.
            for k in range(9):
                P.append((x, y, sol(x, y) + .15 + .35 * R.random())); a += R.uniform(-.38, .38); x += math.cos(a) * L / 8; y += math.sin(a) * L / 8
            r = R.uniform(.25, .75)
            for k in range(8): cable([[q * K for q in P[max(0, k - 1)]], [q * K for q in P[k]], [q * K for q in P[k + 1]], [q * K for q in P[min(8, k + 2)]]][1:3], r * (1 - k / 9) * K, 'chitine' if i % 3 else 'chair', 6, 4)
        for i in range(30):                                  # racines sur les montants et les parois
            s = R.choice((-1, 1)); x = 1.5 + s * R.uniform(3, 8); z = R.uniform(2, 20); C([(1.5 + s * 1.5, 23, 10), (x, 18.4, z), (x + s * R.uniform(1, 5), 14 + R.uniform(-2, 2), z + R.uniform(-5, 6)), (x + s * R.uniform(5, 11), 11 + R.uniform(-3, 3), z + R.uniform(-8, 6))], R.uniform(.18, .6), 'chitine' if i % 3 else 'chair', 6)
        for i in range(26):
            a = R.uniform(-2.6, -.5); q = R.uniform(6, 34); x, y = 1.5 + math.cos(a) * q, 14 + math.sin(a) * q; z = sol(x, y); s = R.uniform(.5, 1.5); H([(x + R.gauss(0, s * .5), y + R.gauss(0, s * .5), z + R.uniform(-.3, 1.5) * s) for _ in range(12)], 'chair', .12); H([(x + R.gauss(0, s * .16), y - s * .5, z + s * .7 + R.gauss(0, s * .16)) for _ in range(9)], 'braise', 0)
        for s in (-1, 1):                                    # épines autour de la porte : une gueule
            for j in range(8): z = 2 + j * 2.5; H([(1.5 + s * (7 + R.uniform(-.4, .4)), 18 + d, z + e) for d, e in ((0, -.6), (0, .6), (1, 0))] + [(1.5 + s * 2.6, 14.6, z + R.uniform(-1, 1))], 'chitine', .06)
    OBJ.append(partie('comptoir')); q = coeur((4.6, 5.4, 7)[stade - 1], cage=stade < 3); poser(q, 1.5, 27, 10); cacher(q)
    ou = lambda i: PLOTS[i]
    if stade == 1: villes(ou, [(1, 'forge'), (6, 'para'), (4, 'dock')], .92)
    else: villes(ou, [(0, 'a'), (1, 'forge'), (2, 'b'), (3, 'dock'), (4, 'cuves'), (5, 'c'), (6, 'para'), (7, 'a')], .92)


for _s in (1, 2, 3): globals()[f'comptoir{_s}'] = (lambda q: lambda: comptoir(q))(_s)


CAM = {**{f'comptoir{q}': ((-24, -150, 58), (0, 0, 7), 35) for q in (1, 2, 3)}, 'anneau': ((-20, -148, 92), (0, -4, 0), 32), 'reacteur': ((-14, -146, 64), (0, 0, 7), 34), 'epave': ((-20, -146, 60), (0, 0, 5), 34)}


def rendre(nom):
    vider(); communs(7.); matiere('vert2', VERT, usure=.6, graine=33)
    lueur('soleil', (1, .72, .4))
    # communs() est rappelé par les pièces d'essai.py : on garde une seule famille de matières
    essai.communs = lambda *a, **k: None; globals()[nom]()
    passage = {'comptoir1': [(62, 74, 40, 200, 1.3)], 'comptoir2': [(-70, 50, 40, 14, 1.8), (62, 74, 46, 200, 2.2), (66, -4, 24, 172, 1.1), (-58, -22, 17, 24, 1), (26, -46, 13, 118, .8), (-30, 40, 48, -8, .9), (-6, -52, 9, 86, .7)], 'comptoir3': [(66, 74, 44, 24, 1.8), (-72, 30, 30, 196, 1.1)]}.get(nom, [(-74, 70, 34, 20, 1.5), (66, 92, 44, 200, 1.9), (92, 20, 20, 160, .9)])
    for q, (x, y, z, r, s) in enumerate(passage): v = navire(q + 11); poser(v, x, y, z, r, s); cacher(v)
    for n, f in (('fenetre', 7), ('froid', 6), ('braise', 9), ('temoin', 14), ('cuve', 3), ('feu', 30), ('soleil', 26)):
        for m in bpy.data.materials:
            if m.name.split('.')[0] == n: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = f
    sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.10, .075, .062, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .85
    def soleil(rot, c, e, ang=.02): l = bpy.data.lights.new('s', 'SUN'); l.energy = e * 1.25; l.color = c; l.angle = ang; o = bpy.data.objects.new('s', l); sc.collection.objects.link(o); o.rotation_euler = [math.radians(q) for q in rot]
    soleil((58, 0, -62), (1, .74, .52), 3.4); soleil((-66, 0, 28), (.45, .7, .85), 1.6, .1)
    p = {'anneau': (0, 0, 5.5), 'reacteur': (0, 0, 23), 'epave': (.5, 9, 9.5)}.get(nom, (1.5, 15.5, 10)); l = bpy.data.lights.new('c', 'POINT'); l.energy = {'epave': 1500, 'comptoir1': 260, 'comptoir2': 900, 'comptoir3': 2400}.get(nom, 2600); l.color = (1, .62, .3) if nom != 'comptoir3' else (1, .26, .1); l.shadow_soft_size = .9; o = bpy.data.objects.new('c', l); sc.collection.objects.link(o); o.location = [q * K for q in p]
    m = MATS['soleil']; g = N(m.node_tree); b = m.node_tree.nodes['Principled BSDF']; co = g.n('ShaderNodeTexCoord').outputs['Object']; q = g.rampe(g.bruit(co, 2.6, 8, .62, 1.6), .36, .66)
    lw = g.n('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .35; g.lier(g.mix(q, (1, .16, .015), (1, .60, .24)), b.inputs['Emission Color']); g.lier(g.m('ADD', 1.6, g.m('MULTIPLY', q, g.m('ADD', 4., g.m('MULTIPLY', lw.outputs[1], 9.)))), b.inputs['Emission Strength'])
    for m in bpy.data.objects:
        if m.data and getattr(m.data, 'materials', None) and any(x and x.name.startswith('soleil') for x in m.data.materials): m.visible_shadow = False
    c = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', c); sc.collection.objects.link(co); sc.camera = co; pos, vis, fov = CAM[nom]; co.location = [q * K for q in pos]; d = (Vector(vis) - Vector(pos)); co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); c.angle = math.radians(fov * 1.27); c.clip_end = 500
    r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = ECH; sc.cycles.use_denoising = True; sc.cycles.use_adaptive_sampling = True; sc.cycles.max_bounces = 4; r.film_transparent = True; r.resolution_x = LARG; r.resolution_y = LARG * 9 // 16; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    sortie = os.environ.get('SORTIE', '/tmp'); r.filepath = f'{sortie}/{nom}-brut.png'; bpy.ops.render.render(write_still=True)
    im = Image.open(r.filepath).convert('RGBA'); W, Hh = im.size; f = Image.open(os.path.join(SORTIE, '..', '..', 'phare', 'nebuleuse.webp')).convert('RGB'); k = max(W / f.width, Hh / f.height); f = f.resize((int(f.width * k) + 1, int(f.height * k) + 1), Image.LANCZOS); f = f.crop(((f.width - W) // 2, (f.height - Hh) // 2, (f.width - W) // 2 + W, (f.height - Hh) // 2 + Hh))
    f = f.point(lambda v: int(v * .8)); f.paste(im, (0, 0), im); lum = f.point(lambda v: max(0, v - 188) * 3)
    for q, g in ((.006, .7), (.025, .6), (.08, .5)): f = ImageChops.screen(f, lum.filter(ImageFilter.GaussianBlur(W * q)).point(lambda v, g=g: int(v * g)))
    vg = np.asarray(f, np.float32); yy, xx = np.mgrid[0:Hh, 0:W]; e = 1 - .45 * np.clip(np.hypot((xx - W / 2) / (W / 2), (yy - Hh / 2) / (Hh / 2)) - .55, 0, 1) ** 1.3; vg = vg * e[..., None] + np.random.default_rng(1).normal(0, 2.2, (Hh, W, 1)); Image.fromarray(np.clip(vg, 0, 255).astype('uint8')).save(f'{sortie}/{nom}.jpg', quality=93); print(nom, 'ok', len(bpy.data.objects))


if __name__ == '__main__': rendre(sys.argv[1])
