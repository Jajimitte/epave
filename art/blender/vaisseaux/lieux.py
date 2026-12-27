"""Ce qu'on croise en vol : trois épaves, trois champs de débris, le comptoir ambulant, la balise,
la porte ancienne, les nids et le gardien. Mêmes mesures que les vaisseaux (1 unité = 1 mètre).

Vus d'en haut à 53° : le dessus compte plus que les flancs. Une épave, c'est un volume qu'on reconnaît
(croiseur, cargo, anneau) auquel il manque un morceau franc ; la cassure montre ses membrures.
"""
from coques import *
import creatures
from creatures import patte, faux, eclat

MORT = dict(eteint=.95, manque=.2, fen=.12)


def zone(dx, dy, dz, fn, rz=0, ry=0, rx=0):
    """construit fn() puis déplace ce qu'elle a posé"""
    from mathutils import Euler, Matrix
    n = len(F.PIECES); fn(); M = Matrix.Translation(Vector((dx, dy, dz)) * kit.K) @ Euler([math.radians(q) for q in (rx, ry, rz)]).to_matrix().to_4x4()
    for o in F.PIECES[n:]: o.data.transform(M)


def cotes(x0, x1, w, h, pas=1.5, plein=.65, braise=True):
    """tronçon écorché : plancher, arceaux dont certains manquent, câbles, une braise au fond"""
    n = max(2, round((x1 - x0) / pas)); B((x0 + x1) / 2, 0, -h * .42, x1 - x0, w * 1.5, .5, 'fonce', .06); B((x0 + x1) / 2, 0, -h * .1, x1 - x0, w * 1.7, .22, 'sombre', .03)
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        for s in (-1, 1):
            P = [(x, s * w * .8, -h * .45), (x, s * w, 0), (x, s * w * .7, h * .5)] + ([(x, 0, h * .56)] if R.random() < plein else [])
            for a, b in zip(P, P[1:]): H([(q[0] + dx, q[1] + dy, q[2] + dz) for q in (a, b) for dx in (-.16, .16) for dy, dz in ((-.17, 0), (.17, 0), (0, -.17), (0, .17))], 'acier' if i % 3 else 'clair', .02)
    for s in (-1, 1): T((x0, s * w, 0), (x1, s * w, 0), .14, 'acier', 5); T((x0, s * w * .45, -h * .05), (x1, s * w * .5, h * .1), .22, R.choice(('rouge', 'ardoise')), 7)
    for i in range(int((x1 - x0) * 1.2)): B(R.uniform(x0, x1), R.uniform(-w, w) * .75, 0, R.uniform(.4, 1.3), R.uniform(.4, 1.1), R.uniform(.3, h * .35), R.choice(('sombre', 'acier', 'ardoise', 'rouge', 'fonce')), .06, rz=R.uniform(-20, 20))
    for i in range(4): x = R.uniform(x0, x1); C([(x, -w * .8, h * .3), (x + 1, -w * .2, -.1), (x + .5, w * .5, h * .35)], .08)
    if braise: [H([(q + R.gauss(0, .5), R.gauss(0, w * .3), R.uniform(-h * .12, h * .05)) for _ in range(7)], 'braise', .02) for q in (x0 + (x1 - x0) * k for k in (.3, .7))]


def lambeau(x, w, h, sens, n=11):
    """bord déchiré : tôles tordues tout autour de la coque"""
    for i in range(n): a = i * math.tau / n + R.uniform(-.2, .2); y, z = math.cos(a) * w, math.sin(a) * h * .5; eclat_m(x + sens * R.uniform(.3, 1.4), y, z, R.uniform(1.4, 3.2), R.uniform(1, 2.2), R.choice(('coque', 'clair', 'fonce', 'rouge')), math.degrees(a) - 90, R.uniform(-28, 28), R.uniform(-20, 20))


def eclat_m(x, y, z, l, w, mat, rx=0, ry=0, rz=0, e=.2):
    from mathutils import Euler
    M = Euler([math.radians(q) for q in (rx, ry, rz)]).to_matrix(); n = R.choice((4, 4, 5, 6)); P = [(math.cos(q) * l * .5 * R.uniform(.55, 1.2), math.sin(q) * w * .5 * R.uniform(.55, 1.2)) for q in ((i + R.uniform(-.3, .3)) * math.tau / n for i in range(n))]
    H([tuple(M @ Vector((p[0] * c, p[1] * c, d)) + Vector((x, y, z))) for d, c in ((0, 1), (e, .94)) for p in P], mat, .03)


def flotte(n, r0, r1, z=1.5, t=(.6, 2.6)):
    for i in range(n): a, r = R.uniform(0, math.tau), R.uniform(r0, r1); eclat_m(math.cos(a) * r, math.sin(a) * r, R.uniform(-z, z), R.uniform(*t), R.uniform(*t) * .7, R.choice(('coque', 'clair', 'fonce', 'rouge', 'acier', 'franche')), *(R.uniform(-70, 70) for _ in range(3)))


def roche(cx, cy, cz, r, plat=.7, mat='roche', graine=1, fin=5):
    """caillou : une boule taillée à grands coups, puis érodée"""
    import bmesh; from mathutils import noise
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=fin, radius=1); d = Vector((graine * 3.1, 7, graine)); plans = [(Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized(), R.uniform(.72, .96)) for _ in range(16)]
    for v in bm.verts:
        p = v.co.copy(); q = 1 + .22 * noise.noise(p * 1.3 + d); p *= q
        for n, l in plans: e = p.dot(n) - l; p -= n * max(0, e) * .85
        c = noise.voronoi(p * 2.6 + d)[0]; p *= 1 - .10 * max(0, .34 - c[0]) / .34 + .05 * noise.noise(p * 5 + d) + .02 * noise.noise(p * 13 + d); v.co = Vector(((p.x * r + cx) * kit.K, (p.y * r + cy) * kit.K, (p.z * r * plat + cz) * kit.K))
    return F._obj(bm, mat, 0, lisse=30)


def canon_mort(x, y, z, a, r, pique=0):
    def f(): T((0, 0, 0), (0, 0, r * .4), r * 1.1, 'fonce', 10, .08); bl([(-r, -r * .7), (r * .9, -r * .8), (r * 1.25, 0), (r * .9, r * .8), (-r, r * .7)], r * .3, r * 1.15, 'coque', haut=r * .25, bas=.1); [T((r, s * r * .32, r * .7), (r * 3.2, s * r * .32, r * .7 - pique), r * .13, 'acier', 8) for s in (-1, 1)]
    zone(x, y, z, f, rz=a)


def pont(x0, x1, w0, w1, z, bande_=True):
    """dessus d'une coque : plaques posées, machines, tranchée centrale"""
    n = max(2, round((x1 - x0) / 3))
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n + .1, x0 + (x1 - x0) * (i + 1) / n - .1; wa, wb = w0 + (w1 - w0) * i / n, w0 + (w1 - w0) * (i + 1) / n
        for s in (-1, 1):
            if R.random() < .14: tranchee(a, min(s * .9, s * wa * .8), b, max(s * .9, s * wa * .8), z - .1, 9, .7); continue
            pl([(a, s * .9), (b, s * .9), (b, s * wb * .82), (a, s * wa * .82)], z - .05, R.choice((.16, .22, .34)), R.choice(('coque', 'coque', 'clair', 'fonce', 'franche' if bande_ else 'rouge')), .04)
    tranchee(x0, -.8, x1, .8, z - .1, int((x1 - x0) * 2.2), .8)


# ------------------------------------------------------------------- épaves
def epave0():
    """croiseur de guerre, brisé en deux"""
    matieres(401, (.22, .05, .02), [('coque', 'blanc', 'CR-19', 18, -4.4, 6)])
    def proue():
        bl([(-12, -5.6), (4, -5.2), (14, -2.6), (18, -.7), (18, .7), (14, 2.6), (4, 5.2), (-12, 5.6)], -2.8, 2.9, 'coque', haut=1.6, bas=1.8, pan=.12); H([(18.6, 0, -1.4), (18.2, 0, 1.2), (12, 2.9, -.6), (12, -2.9, -.6), (12, 2.4, 1.6), (12, -2.4, 1.6), (12.5, 0, -2.4)], 'franche', .1)
        pont(-11, 10, 4.6, 2.9, 2.9); canon_mort(4.5, 0, 3.0, 24, 1.7, .5); canon_mort(-6, 1.4, 3.0, -38, 1.5); [face(0, s * 5.0, -1.6, 20, 2.6, 0 if s < 0 else 180, mats=('coque', 'clair', 'fonce'), **MORT) for s in (-1, 1)]; lambeau(-12, 5.2, 5, -1); cotes(-19, -12, 4.8, 5.4)
    def poupe():
        bl([(-11, -6.2), (8, -5.6), (8, 5.6), (-11, 6.2)], -3, 3.1, 'coque', haut=1.3, bas=1.5, pan=.12); pont(-10, 7, 5, 5, 3.1); lambeau(8, 5.4, 5.4, 1); [face(-1.5, s * 5.7, -1.7, 17, 2.9, 0 if s < 0 else 180, mats=('coque', 'clair', 'fonce'), **MORT) for s in (-1, 1)]
        caisse(-3.5, 0, 3.0, 6, 5, 3.2, faces='nseo', mats=('clair', 'coque', 'fonce'), **MORT); toit(-3.5, 0, 6.2, 6, 5, 5, mats=('fonce', 'coque', 'acier')); caisse(-2.6, .4, 6.2, 3, 3.4, 1.8, faces='nseo', mats=('clair', 'fonce'), **MORT); T((-4, 1, 7), (-5.4, 1.6, 12.5), .16, 'acier', 5); treillis((-6, -1.5, 6), (-7.4, -2.6, 11), .6, 'acier', 1, .08)
        for y, z, r in ((-3.4, .2, 2.0), (0, .6, 1.7), (3.4, .2, 2.0)): T((-15.5, y, z), (-10.5, y, z), r, 'acier', 12, .12, r * .75); T((-15.3, y, z), (-14.6, y, z), r * 1.12, 'fonce', 12, .08); T((-15.6, y, z), (-15.3, y, z), r * .78, 'gomme', 12)
        for s in (-1, 1): H([(-9, s * 5.6, .8), (-2, s * 5.6, .8), (-9, s * 5.6, -.5), (-2, s * 5.6, -.5), (-11, s * 11, .2), (-7.5, s * 11, .2), (-11, s * 11, -.4), (-7.5, s * 11, -.4)], 'coque' if s > 0 else 'fonce', .1)
    zone(20, 2.6, .6, proue, rz=9, rx=-7); zone(-22, -1.5, -.4, poupe, rz=-7, rx=6); zone(-10.5, -1.4, -.6, lambda: cotes(-4, 5.5, 5, 5.6), rz=-3); flotte(26, 8, 24, 3, (.8, 3)); return [('corps', partie('corps'))]


def epave1():
    """porte-conteneurs : l'échine a plié, la charge s'est répandue"""
    matieres(423, (.38, .18, .025), [('coque', 'blanc', 'TESSERAL', 19.5, -3.6, 6.5)])
    def boite(x, y, z, l, w, h, m, rx=0, ry=0, rz=0, ouvert=False):
        def f():
            B(0, 0, 0, l, w, h, 'sombre' if ouvert else m, .06)
            for i in range(int(l / .8)): q = -l / 2 + .45 + i * .8; [B(q, s * w / 2, .15, .3, .14, h - .3, m, .03) for s in (-1, 1)]; B(q, 0, h - .04, .3, w - .3, .16, m, .03)
            for q in (-l / 2, l / 2): [B(q, s * w / 2, -.05, .3, .3, h + .1, 'acier', .03) for s in (-1, 1)]; B(q, 0, h - .1, .3, w, .26, 'acier', .03)
        zone(x, y, z, f, rz, ry, rx)
    M_ = ('rouge', 'ardoise', 'clair', 'franche', 'fonce', 'ocre')
    def avant():
        treillis((-12, 0, -1), (10, 0, -1), 2.6, 'acier', 2.6, .22); B(-1, 0, -2.9, 22, 5.4, .8, 'fonce', .1)
        for i in range(3):
            for s in (-1, 1): boite(-8 + i * 6.4, s * 2.7, -1.9, 5.9, 2.5, 2.6, R.choice(M_)); (R.random() < .6) and boite(-8 + i * 6.4, s * 2.7, .8, 5.9, 2.5, 2.6, R.choice(M_), rz=R.uniform(-5, 5))
        bl([(10, -4.6), (15, -4.4), (17.6, -2.4), (17.6, 2.4), (15, 4.4), (10, 4.6)], -3, 2.2, 'coque', haut=.9, bas=.9, pan=.12); caisse(12.6, 0, 2.1, 3.6, 6.4, 3.0, faces='nseo', mats=('clair', 'coque', 'fonce'), eteint=.8, fen=.4, manque=.08); toit(12.6, 0, 5.1, 3.6, 6.4, 5, mats=('fonce', 'coque', 'franche')); T((12, 2, 5), (12, 2, 10), .14, 'acier', 5); pl(rc(14.8, -3, 16.8, 3), 2.0, .3, 'franche', pente=(-.2, 0))
    def arriere():
        treillis((-2, 0, -1), (12, 0, -1), 2.6, 'acier', 2.6, .22); boite(3, 2.7, -1.9, 5.9, 2.5, 2.6, 'clair', ouvert=True); boite(8, -2.6, -1.9, 5.9, 2.5, 2.6, 'rouge', rz=9); boite(3.4, -2.8, -1.8, 5.9, 2.5, 2.6, 'ardoise', rx=8)
        bl([(-12, -5), (-2, -5.4), (-2, 5.4), (-12, 5)], -3.2, 3, 'coque', haut=1, bas=1.2, pan=.12); pont(-11.4, -2.6, 4.6, 4.8, 3.0); [face(-7, s * 5.1, -1.8, 9.6, 3, 0 if s < 0 else 180, mats=('coque', 'clair', 'fonce'), **MORT) for s in (-1, 1)]; T((-7, 0, 3), (-7, 0, 5.2), 1.7, 'fonce', 10, .12); T((-7, 0, 5), (-7, 0, 5.5), 1.95, 'acier', 10, .08)
        for y in (-3, 3): T((-16.5, y, 0), (-11.5, y, 0), 2.1, 'acier', 12, .12, 1.6); T((-16.4, y, 0), (-15.6, y, 0), 2.35, 'fonce', 12, .08); T((-16.7, y, 0), (-16.4, y, 0), 1.7, 'gomme', 12)
    zone(17, 1.5, 0, avant, rz=6); zone(-20, -2, .5, arriere, rz=-11, rx=5); zone(-1, 0, -.4, lambda: cotes(-6, 5, 2.6, 4), rz=-4)
    for i in range(11): a = R.uniform(0, math.tau); boite(math.cos(a) * R.uniform(3, 20) - 3, (9 + R.uniform(0, 6)) * (1 if i % 2 else -1), R.uniform(-3, 2), 5.6 if i % 3 else 2.8, 2.4, 2.5, M_[i % 6], *(R.uniform(-60, 60) for _ in range(3)), ouvert=i % 4 == 0)
    flotte(20, 6, 22, 3, (.6, 2)); return [('corps', partie('corps'))]


def epave2():
    """vaisseau-anneau : la roue a perdu un quart, l'axe tient encore"""
    matieres(445, (.05, .11, .13), [('clair', 'noir', 'IRIS', 24, -1.4, 5)])
    RR = 20; N = 20
    for i in range(N):
        a = i * math.tau / N + .08
        if i in (3, 4, 5): continue
        if i in (2, 6, 13): zone(math.cos(a) * RR, math.sin(a) * RR, .6, lambda: cotes(-3, 3, 2, 3.4, 1.3, .5, i != 13), rz=math.degrees(a) + 90); continue
        def f():
            bl([(-3.05, -2.1), (3.05, -2.35), (3.05, 2.35), (-3.05, 2.1)], -1.5, 2.1, 'coque' if i % 4 else 'clair', haut=.55, bas=.6, pan=.1); pl(rc(-2.6, -1.3, -.2, 1.3), 2.05, .22, R.choice(('coque', 'fonce', 'franche'))); pl(rc(.1, -1.4, 2.6, 1.4), 2.05, .16, R.choice(('clair', 'fonce', 'coque'))); tranchee(-2.6, -1, 2.6, 1, 2.1, 7, .5); [face(0, s * 2.15, -.8, 5.6, 1.9, 0 if s < 0 else 180, mats=('coque', 'clair', 'fonce'), eteint=.85, fen=.4) for s in (-1, 1)]; B(3.05, 0, -1.6, .5, 4.4, 3.9, 'acier', .1)
        zone(math.cos(a) * RR, math.sin(a) * RR, .6 + math.sin(a * 2) * .4, f, rz=math.degrees(a) + 90)
    for a in (.35, 2.1, 3.5, 5.2):
        r1 = 18 if a > .5 else 11; treillis((math.cos(a) * 4, math.sin(a) * 4, .6), (math.cos(a) * r1, math.sin(a) * r1, .6), 1.6, 'acier', 1.8, .16); zone(math.cos(a) * 10, math.sin(a) * 10, -.6, lambda: B(0, 0, 0, 4.4, 2.1, 2.2, 'fonce', .15), rz=math.degrees(a))
    T((0, 0, -4), (0, 0, 5.2), 4, 'coque', 14, .2); T((0, 0, 5), (0, 0, 6.6), 3.2, 'fonce', 12, .15); T((0, 0, 6.5), (0, 0, 8.4), 1.9, 'clair', 10, .12); T((0, 0, 8), (0, 0, 13), .2, 'acier', 6); [B(math.cos(q) * 3.7, math.sin(q) * 3.7, .5, 1, 1.6, 3.4, 'acier', .1, rz=math.degrees(q)) for q in (j * math.tau / 8 for j in range(8))]; [B(math.cos(q) * 3.3, math.sin(q) * 3.3, 5.5, .2, 1.1, .5, 'fenetre' if j % 5 == 0 else 'gomme', 0, rz=math.degrees(q)) for j, q in enumerate(j * math.tau / 12 for j in range(12))]
    # l'axe, vers l'avant : le module de commande
    treillis((3, 0, 0), (26, 0, 0), 2.2, 'acier', 2.2, .2); bl([(25, -2.6), (31, -2.8), (35, -1.1), (35, 1.1), (31, 2.8), (25, 2.6)], -1.7, 2.1, 'clair', haut=.6, bas=.6, pan=.1); pl(rc(26, -1.7, 30.5, 1.7), 2.05, .24, 'franche'); face(28.5, -2.62, -.6, 6, 1.6, 0, mats=('clair', 'coque'), eteint=.7, fen=.6); flotte(24, 9, 25, 3, (.6, 2.4)); return [('corps', partie('corps'))]


# ------------------------------------------------------------------- champs de débris
def debris0():
    """convoi broyé : trois petites coques prises les unes dans les autres"""
    matieres(467, (.26, .06, .02))
    def petit(l, m):
        bl([(-l, -1.5), (l * .4, -1.7), (l, -.6), (l, .6), (l * .4, 1.7), (-l, 1.5)], -1, 1.2, m, haut=.5, bas=.4, pan=.09); pont(-l + .3, l * .4, 1.4, 1.4, 1.2); [T((-l - 1.2, s * .8, 0), (-l + .3, s * .8, 0), .7, 'acier', 10, .06, .5) for s in (-1, 1)]; B(l * .3, 0, 1.2, 1.6, 1.4, .8, 'fonce', .15)
    zone(-6, 4, .8, lambda: petit(5, 'coque'), 28, -10, 8); zone(5, -3, -.3, lambda: petit(6, 'clair'), -40, 8, -14); zone(2, 7, -1, lambda: petit(3.6, 'fonce'), 110, 20, 10); zone(-3, -3, 0, lambda: cotes(-4, 4, 1.9, 2.6, 1.1), 65, 0, 12); flotte(46, 3, 14, 3, (.5, 2.4)); return [('corps', partie('corps'))]


def debris1():
    """station éventrée : un morceau de roue et son moyeu"""
    matieres(489, (.38, .18, .025)); RR = 10.5
    for i in range(16):
        a = i * math.tau / 16
        if i in (9, 10, 11, 12): continue
        def f(): bl([(-2.0, -1.3), (2.0, -1.5), (2.0, 1.5), (-2.0, 1.3)], -1, 1.4, ('coque', 'clair', 'fonce')[i % 3], haut=.4, bas=.4, pan=.08); pl(rc(-1.6, -.9, 1.6, .9), 1.36, .18, R.choice(('fonce', 'franche', 'coque'))); B(2.0, 0, -1.1, .36, 2.9, 2.6, 'acier', .06); face(0, -1.38, -.4, 3.6, 1.2, 0, mini=.7, maxi=1.4, mats=('clair', 'coque'), eteint=.85, fen=.5)
        zone(math.cos(a) * RR, math.sin(a) * RR, math.sin(a) * .5, f, rz=math.degrees(a) + 90)
    for a in (.3, 1.7, 3.0): treillis((math.cos(a) * 2, math.sin(a) * 2, 0), (math.cos(a) * 9.5, math.sin(a) * 9.5, 0), 1, 'acier', 1.2, .1)
    T((0, 0, -2), (0, 0, 3), 2.3, 'coque', 12, .14); T((0, 0, 2.9), (0, 0, 4), 1.7, 'franche', 10, .1); T((0, 0, 4), (.6, 0, 8), .12, 'acier', 5); [B(math.cos(q) * 2.1, math.sin(q) * 2.1, 0, .7, 1, 2, 'acier', .06, rz=math.degrees(q)) for q in (j * math.tau / 6 for j in range(6))]; flotte(34, 7, 16, 2.5, (.5, 2.2)); return [('corps', partie('corps'))]


def debris2():
    """avant-poste mort, sur son caillou"""
    matieres(511, (.23, .05, .02)); matiere('roche', (.105, .078, .058), usure=0, rug=.95, rouille=.3, crasse=1.2, relief=2.4, graine=540)
    roche(0, 0, -5.2, 9.6, .78); caisse(1.6, .4, 1.0, 5, 4.4, 2.6, faces='nseo', mats=('clair', 'coque', 'fonce'), **MORT); toit(1.6, .4, 3.6, 5, 4.4, 5, mats=('fonce', 'coque', 'franche')); caisse(-4.2, -2.6, .3, 3.4, 3, 2, rz=24, faces='nseo', mats=('coque', 'clair'), **MORT); toit(-4.2, -2.6, 2.3, 3, 2.6, 3); T((-3, 3.4, 0), (-3, 3.4, 2.6), 1.5, 'fonce', 12, .12); T((-3, 3.4, 2.5), (-3, 3.4, 3), 1.65, 'acier', 12, .06)
    treillis((1.6, .4, 3.6), (1.8, .6, 9), .8, 'acier', 1, .07); H([(1.2 + math.cos(a) * r, .6 + math.sin(a) * r, 8.4 + z) for a in (j * math.tau / 8 for j in range(8)) for r, z in ((1.5, .9), (.4, 0))], 'clair', .04); T((-1, -1, 1.6), (-4, -2.4, 1.4), .3, 'acier', 8); T((0, 1.8, 1.4), (-2.6, 3.2, 1.2), .34, 'rouge', 8); C([(3.6, -1.8, 2.4), (5.4, -3.4, 1), (6.6, -4.4, -.8)], .1); debris(0, 0, 4, 7.5, 16, .6); flotte(22, 10, 16, 3, (.4, 1.8)); return [('corps', partie('corps'))]


# ------------------------------------------------------------------- ceux qui sont encore debout
def marchand():
    """barge de troc : une coque ventrue, quatre bras où l'on s'amarre, des bâches, trop de lampes"""
    matieres(533, (.05, .13, .085), [('clair', 'noir', 'TROC', -3.0, -5.6, 5)])
    bl([(-9, -4.6), (5, -5.2), (9.5, -3), (9.5, 3), (5, 5.2), (-9, 4.6)], -2.6, 1.7, 'coque', haut=.7, bas=1.1, pan=.12); pont(-8.4, 7, 4.4, 4.4, 1.7); [face(-1.5, s * 4.75, -1.3, 13.5, 2.3, 0 if s < 0 else 180, mats=('clair', 'coque', 'fonce', 'franche'), eteint=.25, fen=.5, manque=.05) for s in (-1, 1)]
    caisse(-3.4, 0, 1.7, 6, 5, 3, faces='nseo', mats=('clair', 'coque', 'franche'), eteint=.2, fen=.5, manque=.04); toit(-3.4, 0, 4.7, 6, 5, 7, mats=('fonce', 'coque', 'clair')); caisse(-4.6, .6, 4.7, 3, 3, 2.2, faces='nseo', mats=('franche', 'clair'), eteint=.1, fen=.7, manque=0); T((-4.6, .6, 6.9), (-4.6, .6, 11), .13, 'acier', 5); treillis((-1.6, -1.4, 4.7), (-1.6, -1.4, 8.6), .6, 'acier', .9, .06)
    for i, (x, y, m) in enumerate(((3.4, -2.6, 'franche'), (3.4, 2.6, 'rouge'), (6.6, 0, 'ocre'))): B(x, y, 3.6, 3, 2.8, .16, m, .03, rx=9 if y < 0 else -9); [T((x + a, y + b, 1.7), (x + a, y + b, 3.6), .08, 'acier', 4) for a in (-1.3, 1.3) for b in (-1.2, 1.2)]; [B(x + R.uniform(-1, 1), y + R.uniform(-.9, .9), 1.8, .7, .6, R.uniform(.4, .9), R.choice(('ocre', 'rouge', 'ivoire', 'ardoise')), .05) for _ in range(5)]
    for a, l in ((50, 16), (130, 15), (230, 15), (310, 16)):
        def f(): treillis((5, 0, -.4), (l - 1.6, 0, -.4), 1.1, 'acier', 1.3, .11); B(l - .6, 0, -1.3, 2.4, 3, 1.5, 'fonce', .14); pl(rc(l - 1.5, -1.2, l + .4, 1.2), .2, .16, 'franche'); T((l + .4, 0, -.5), (l + 1.2, 0, -.5), .8, 'acier', 10, .06); C([(4.6, .6, .6), (9, .8, -.2), (l - 1.6, .5, .3)], .1)
        zone(0, 0, 0, f, rz=a)
    for s in (-1, 1): T((-11.4, s * 2, -.4), (-8.6, s * 2, -.4), 1.3, 'acier', 12, .1, 1); T((-11.5, s * 2, -.4), (-11.3, s * 2, -.4), 1.05, 'gomme', 12)
    for i in range(6): C([(-1.4 + i * .1, -1.4, 8.4), (1.5 + i, -2.5 + i, 5.4), (4.2 + (i % 3) * 1.6, -3.4 + i * 1.4, 3.8)], .035); H([(2.0 + i * .9 + R.gauss(0, .12), -2.6 + i * 1.0 + R.gauss(0, .12), 4.9 + R.gauss(0, .12)) for _ in range(6)], 'fenetre', 0)
    enseigne(-.3, -.05, 3.2, 1.0, 1.4, 'cuve', 90); return [('corps', partie('corps'))]


def enseigne(x, y, z, w, h, m='braise', rz=0): B(x, y, z - .12, .16, w + .3, h + .24, 'sombre', .05); B(x + .1, y, z, .1, w, h, m, 0)


def signal():
    """balise de détresse : un tripode lesté, un feu, des antennes"""
    matieres(555, (.42, .19, .025)); T((0, 0, -1.4), (0, 0, 1.6), 1.7, 'coque', 10, .12, 1.35); T((0, 0, 1.5), (0, 0, 2.1), 1.5, 'franche', 10, .08); T((0, 0, 2), (0, 0, 4.2), .8, 'fonce', 8, .08); T((0, 0, 4.1), (0, 0, 5.1), 1.0, 'acier', 8, .05); T((0, 0, 4.35), (0, 0, 4.85), 1.04, 'temoin', 8); T((0, 0, 5), (0, 0, 5.5), .7, 'franche', 8, .08, .3); T((0, 0, 5.4), (0, 0, 8.6), .07, 'acier', 5)
    for i in range(3):
        a = i * math.tau / 3 + .5
        def f(): B(2.6, 0, -.5, 3.4, .5, .6, 'fonce', .06); T((1.4, 0, 1), (3.8, 0, 0), .12, 'acier', 5); B(4.4, 0, -1.3, 1.6, 1.3, 1.9, 'coque', .16); pl(rc(3.8, -.5, 5.0, .5), .58, .12, 'franche'); pl([(5.4, -1.6), (8.4, -1.6), (8.4, 1.6), (5.4, 1.6)], -.3, .12, 'ardoise', .02); [B(5.8 + k * .75, 0, -.2, .08, 3.0, .07, 'acier', 0) for k in range(4)]
        zone(0, 0, 0, f, rz=math.degrees(a))
    C([(1.2, .6, 1.6), (2.6, 1.4, 1.2), (4, 1.2, .8)], .07); return [('corps', partie('corps'))]


def porte():
    """anneau de la porte ancienne, à plat (axe z) : pierre et métal noirs, clavettes, une lueur dans la gorge"""
    matieres(577, (.05, .13, .15)); matiere('roche', (.060, .064, .066), usure=.25, rug=.8, rouille=.15, crasse=1.3, relief=1.8, fond=(.16, .16, .15), nu_metal=0, graine=601); N = 24
    for i in range(N):
        a = math.degrees(i * math.tau / N)
        def f():
            c = i in (7,); m = 'roche'
            H([(20.2, y, z) for y in (-2.62, 2.62) for z in (-1.9, 1.9)] + [(23.6, y * (1.16 if not c else .8), z) for y in (-2.62, 2.62) for z in (-1.6, 1.6)] + [(24.6 if not c else 22.4, y, z) for y in (-1.7, 1.7) for z in (-.7, .7)], m, .12)
            B(21.6, 0, 1.75, 1.7, 3.2 if i % 2 else 1.6, .5, 'fonce', .08); B(21.6, 0, 2.2, .7, 2.2 if i % 2 else .8, .12, 'froid', .02); B(20.2, 0, -1.4, .5, 1.2, 2.8, 'acier', .06)
            if i % 4 == 0: H([(23, y, z) for y in (-1.5, 1.5) for z in (-1.8, 1.8)] + [(27.4, y, z) for y in (-.7, .7) for z in (-.8, .8)], 'fonce', .12); H([(24, y, z) for y in (-.8, .8) for z in (1.4, 1.9)] + [(27, y, z) for y in (-.4, .4) for z in (.7, 1.0)], 'franche', .04)
        zone(0, 0, 0, f, rz=a)
    return [('corps', partie('corps'))]


# ------------------------------------------------------------------- l'essaim, posé
def _nid(r, n, g, mere):
    creatures.matieres_c(g, veine=1.5); k = kit.K = .25; creatures.E_K = .25
    # la motte : chair fendue, sous des plaques qui se recouvrent en couronnes
    H([(math.cos(a) * r * .8 * math.cos(b), math.sin(a) * r * .8 * math.cos(b), r * .5 * math.sin(b)) for a in (j * math.tau / 11 for j in range(11)) for b in (-.5, .1, .7, 1.2)], 'chair', .15)
    for c, (q, z, m, w) in enumerate(((.98, .02, n + 5, .52), (.8, .2, n + 2, .46), (.56, .36, n - 1, .42), (.32, .47, max(4, n - 4), .36))):
        for i in range(m):
            a = i * math.tau / m + c * .5 + R.uniform(-.06, .06); mt = R.choice(('chitine', 'chitine', 'chitine', 'tole', 'tole_n', 'tole_r')) if mere or c < 3 else 'chitine'
            def f(): L = r * w * R.uniform(.9, 1.15); l = r * 3.3 * q / m; H([(-L * .45, s * l * .42, .1) for s in (-1, 1)] + [(L * .5, s * l * .55, -r * .06) for s in (-1, 1)] + [(-L * .4, s * l * .2, r * .11) for s in (-1, 1)] + [(L * .62, 0, r * .05), (L * .3, 0, r * .16), (L * .72, 0, -r * .05)], mt, .06)
            zone(math.cos(a) * r * q * .8, math.sin(a) * r * q * .8, r * z, f, rz=math.degrees(a), ry=34 - c * 9)
    # épines d'os, tournées vers le ciel ; pattes qui tiennent la roche
    for i in range(n + 3):
        a = i * math.tau / (n + 3) + .2; q = R.uniform(.55, .8); h = r * R.uniform(.55, .95); P = [(math.cos(a) * r * q * j, math.sin(a) * r * q * j, r * .3 + h * e) for j, e in ((1, 0), (1.18, .45), (1.12, .8), (.92, 1.1))]; [creatures.O(p, u, r * .075 * (1 - j * .3), r * .075 * (.7 - j * .33) if j < 2 else .02, 'os') for j, (p, u) in enumerate(zip(P, P[1:]))]
        b = a + .3; patte([(math.cos(b) * r * .8, math.sin(b) * r * .8, r * .1), (math.cos(b) * r * 1.15, math.sin(b) * r * 1.15, r * .3), (math.cos(b + .12) * r * 1.5, math.sin(b + .12) * r * 1.5, -r * .28)], r * .085, 'chair' if i % 2 else 'chitine')
    # la bouche, au sommet : couronne de dents autour d'une braise
    H([(math.cos(a) * r * .2, math.sin(a) * r * .2, r * .56 + z) for a in (j * math.tau / 9 for j in range(9)) for z in (0, .3)], 'braise', .05)
    for j in range(9): a = j * math.tau / 9; H([(math.cos(a + d) * r * e, math.sin(a + d) * r * e, r * z) for d in (-.22, .22) for e, z in ((.21, .5), (.32, .46))] + [(math.cos(a) * r * .13, math.sin(a) * r * .13, r * .82)], 'os', .03)
    for i in range(5 if mere else 3):                                    # les poches d'oeufs
        a = i * math.tau / (5 if mere else 3) + .7; [H([(math.cos(a) * r * .95 + R.gauss(0, r * .07) + dx, math.sin(a) * r * .95 + R.gauss(0, r * .07) + dy, r * .16 + R.gauss(0, r * .06)) for _ in range(12)], 'chair', .06) for dx, dy in ((0, 0), (r * .13, r * .08), (-r * .1, r * .14))]
    if mere:                                                            # une proue avalée
        zone(-r * .75, r * .5, r * .3, lambda: (H([(-3.4, y, z) for y in (-1.9, 1.9) for z in (-1.2, 1.2)] + [(3.2, y, z) for y in (-1.3, 1.3) for z in (-.8, .9)] + [(5, 0, 0)], 'tole', .1), B(0, 0, 1.0, 2.4, 1.6, .7, 'tole_o', .1), T((-4.6, 0, 0), (-3, 0, 0), 1.2, 'acier', 10, .08)), rz=130, ry=-38)


def nid(): _nid(9, 7, 601, False); return [('corps', partie('corps'))]
def nidmere(): _nid(15, 10, 623, True); return [('corps', partie('corps'))]


def gardien():
    """une carcasse de croiseur, debout, que l'essaim habite : proue en l'air, faux déployées"""
    creatures.matieres_c(645, veine=1.4); kit.K = .25; creatures.E_K = .25
    bl([(-6, -4), (4, -4.6), (9, -2), (9, 2), (4, 4.6), (-6, 4)], -2, 2.6, 'tole', haut=1.2, bas=1, pan=.12); pl(rc(-5, -2.6, -.4, 2.6), 2.55, .3, 'tole_n'); pl([(.2, -3), (4.6, -2.8), (7.4, -1), (7.4, 1), (4.6, 2.8), (.2, 3)], 2.5, .3, 'tole_r')
    for i in range(6): x = 3 - i * 2.1; w = (2.2, 3, 3.3, 3.0, 2.4, 1.7)[i]; creatures.bande(x, 2.3, w * 1.05, 2.8, 1.5); creatures.ecaille(x, 2.6, w, 3.5, 1.7, 'chitine' if i != 3 else 'tole_o', 1.1, 1.3)
    for s in (-1, 1):
        for i in range(4): x = 5 - i * 3.6; patte([(x, s * 3.8, .6), (x + 2.4 - i * 1.3, s * 9.2, 4.6), (x + 4.4 - i * 2.4, s * 14.5, -2.6)], 1.05, 'chitine' if i % 2 else 'chair')
        creatures.O((5.5, s * 2.8, 2), (6.5, s * 8, 6.2), 1.15, .9, 'chitine'); faux([(6.3, s * 7.8, 6.2), (11.5, s * 9.6, 5), (16, s * 7.8, 2.4), (18.6, s * 4, .4)], 1.5); faux([(8.6, s * 1.8, .4), (12, s * 2.8, .2), (13.6, s * .9, 0)], .7)
    H([(8.2, s * 2.2, 1.8) for s in (-1, 1)] + [(12, s * .7, .8) for s in (-1, 1)] + [(8.4, s * 1.2, 3.6) for s in (-1, 1)] + [(11, 0, 2.2), (8.6, 0, -.8), (11.6, 0, -.4)], 'os', .12); [H([(9.6 + R.gauss(0, .25), s * 1.5 + R.gauss(0, .2), 2.4 + R.gauss(0, .2)) for _ in range(7)], 'braise', 0) for s in (-1, 1)]; creatures.trainee(-9, 2, 7, 12, 7, .7); return [('corps', partie('corps'))]


LIEUX = {f.__name__: f for f in (epave0, epave1, epave2, debris0, debris1, debris2, marchand, signal, porte, nid, nidmere, gardien)}
