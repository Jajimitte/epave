"""Les cinq grands : nid-mère, vaisseau-ruche, croiseur relevé, écho, la Source. Une unité de modèle = 30
unités du jeu (S de bossModeles3d.js), nez vers +x. Même matière que l'essaim : la première couche des
« ombres » porte la lueur de la chair. Les pièces qui bougent sont à part, centrées sur leur pivot.
"""
from coques import *
import creatures, lieux
from creatures import patte, faux, eclat, O
from lieux import zone, cotes, tranchee, eclat_m

TAU = math.tau


def pose(g, **k): creatures.matieres_c(g, **k); kit.K = .25; creatures.E_K = .25; [MATS.setdefault(a, MATS[b]) for a, b in (('fonce', 'tole_n'), ('rouge', 'tole_r'), ('ardoise', 'tole_n'))]


def cercle(r, a, z=0.): return (math.cos(a) * r, math.sin(a) * r, z)


def membre(P, r0, plaques=('chitine', 'chitine', 'tole', 'chitine', 'tole_n', 'chitine', 'tole_r'), dards=True):
    """bras de siège : chair annelée, une plaque posée sur chaque anneau, une faux au bout"""
    n = len(P) - 1; dec = R.randrange(len(plaques))
    for i, (a, b) in enumerate(zip(P, P[1:])):
        k0, k1 = r0 * (1 - .82 * i / n), r0 * (1 - .82 * (i + 1) / n); fin = i == n - 1
        if fin: O(a, b, k0 * .8, .02, 'os', 1.2); continue
        O(a, b, k0 * .82, k1 * .7, 'chair', 1.0, 1.1); m = plaques[(i + dec) % len(plaques)]; d = (Vector(b) - Vector(a)); l = d.length; ang = math.degrees(math.atan2(d.y, d.x)); pi = -math.degrees(math.asin(max(-1, min(1, d.z / l))))
        def f(): H([(-.12 * l, s * k0 * .95, k0 * .12) for s in (-1, 1)] + [(l * .9, s * k1 * 1.15, k1 * .1) for s in (-1, 1)] + [(0, s * k0 * .4, k0 * 1.0) for s in (-1, 1)] + [(l * .98, s * k1 * .4, k1 * 1.25) for s in (-1, 1)], m, .04)
        def g():
            f()
            if dards and i % 2 == 0: H([(l * .3, s * k0 * .3, k0 * .95) for s in (-1, 1)] + [(l * .62, 0, k0 * 1.0), (l * .1, 0, k0 * 2.3)], 'os', .015)
        zone(*a, g, rz=ang, ry=pi)


def arc(a, r, dz, w, n=6):
    """points d'un bras qui part du centre en s'incurvant ; r, dz : rayons et hauteurs"""
    return [cercle(q, a + w * math.sin(i / (len(r) - 1) * 2.4), z) for i, (q, z) in enumerate(zip(r, dz))]


def casque(x, y, z, r, a, allume=False):
    """un casque de scaphandre, pris dans la masse, tourné vers a"""
    def f(): H([(math.cos(b) * r * c, math.sin(b) * r * c, r * h) for b in (i * TAU / 8 for i in range(8)) for c, h in ((.8, -.5), (1, .1), (.62, .82))], 'tole', .04); H([(r * .62, s * r * .62, r * h) for s in (-1, 1) for h in (-.15, .42)] + [(r * 1.06, s * r * .4, r * h) for s in (-1, 1) for h in (-.08, .34)], 'fenetre' if allume else 'verre_mort', .02); T((0, 0, -r * .55), (0, 0, -r * .3), r * .95, 'acier', 8)
    zone(x, y, z, f, rz=math.degrees(a))


def nidmere():
    pose(701, veine=1.7); matiere('verre_mort', (.02, .025, .025), usure=.1, rug=.3, rouille=.1, crasse=.8, graine=9)
    N = 13                                              # la motte : quartiers de chair autour d'un puits
    for i in range(N):
        a = i * TAU / N; H([cercle(r, a + d, z) for d in (-.27, .27) for r, z in ((1.7, .9), (2.3, 1.7), (3.9, 1.25), (5.2, -.2), (4.6, -1.3), (1.9, -1.2))], 'chair', .1)
        for j in range(3): b = a + (j - 1) * .15; O(cercle(2.35, b, 1.65), cercle(4.7, b + .1, .75), .24, .1, 'chair')
    for c, (r, z, n, L, l) in enumerate(((5.25, -.15, 17, 1.7, 1.15), (4.55, .55, 14, 1.6, 1.15), (3.75, 1.12, 11, 1.35, 1.05))):   # trois rangs de blindage
        for i in range(n):
            if R.random() < .1: continue
            m = R.choice(('chitine', 'chitine', 'chitine', 'tole', 'tole_n', 'tole_r')); a = i * TAU / n + c * .37 + R.uniform(-.05, .05)
            def f(): H([(-L * .5, s * l * .45, .12) for s in (-1, 1)] + [(L * .42, s * l * .58, -.1) for s in (-1, 1)] + [(-L * .45, s * l * .2, .5) for s in (-1, 1)] + [(L * .72, 0, -.05), (L * .25, 0, .62)], m, .05); H([(-L * .2, s * .12, .5) for s in (-1, 1)] + [(L * .3, 0, .55), (-L * .1, 0, 1.25)], 'os', .02) if R.random() < .45 else None
            zone(*cercle(r, a, z), f, rz=math.degrees(a), ry=(62, 38, 20)[c])
    for i in range(12):                                  # côtes dressées autour du coeur, sans le cacher
        a = i * TAU / 12 + .17; g = 1.25 if i % 3 == 0 else .85 + (i % 2) * .12; P = [cercle(r, a, z * g) for r, z in ((5.3, -.6), (6.3, .9), (6.2, 2.4), (5.4, 3.5), (4.5, 4.0))]
        for j, (p, q) in enumerate(zip(P, P[1:])): O(p, q, (.3, .29, .22, .15)[j] * g, (.27, .22, .15, .02)[j] * g, 'os', 1.4)
    for j in range(2):
        for i in range(15): a = (i + j * .5) * TAU / 15; H([cercle(2.1 + j * .4, a + d, 1.5 + j * .1) for d in (-.12, .12)] + [cercle(2.5 + j * .4, a, 1.45), cercle(1.55 + j * .55, a, 2.45 + j * .3)], 'os', .02)
    q = -2.35                                             # un morceau de vaisseau avalé
    def nef(): bl([(-2.4, -1), (1.8, -.8), (2.6, 0), (1.8, .8), (-2.4, 1)], -.6, .6, 'tole', haut=.3, bas=.3); pl([(-.2, -.6), (1.6, -.45), (1.6, .45), (-.2, .6)], .58, .1, 'tole_o'); tranchee(-2.2, -.6, -.4, .6, .55, 14, .45); [H([(2.2 + i * .45, math.cos(b) * .85, math.sin(b) * .6) for b in (i, i + .3, i + 2)] + [(2.45 + i * .45, math.cos(i + 1) * .9, math.sin(i + 1) * .6)], 'acier', .02) for i in range(3)]; T((-2.8, .45, 0), (-2.2, .45, 0), .42, 'acier', 9, .05)
    zone(*cercle(5.3, q, 1.5), nef, rz=math.degrees(q), ry=-24)
    for a, r, z in ((-.5, 4.3, 1.45), (-3.6, 4.1, 1.6), (-4.5, 4.7, 1.15), (-1.35, 4.4, 1.4)): casque(*cercle(r, a, z), .42, a, r > 4.5)
    for i in range(7):                                    # grappes d'oeufs
        a = i * .93 + .4; [H([Vector(cercle(5.1 + R.uniform(-.3, .5), a, .45)) + Vector((R.gauss(0, .3), R.gauss(0, .3), R.gauss(0, .22))) + Vector(d) for _ in range(10)], 'chair', .04) for d in ((0, 0, 0), (.35, .4, -.1), (-.4, .3, .05), (.1, -.5, -.05))]
    for i in range(12):
        a = i * TAU / 12 + .26; L = 10.5 + (i % 3) * 1.9; membre(arc(a, [4.4, 5.6, 6.8, 7.9, 9, L - 1.9, L], [-.3, .5, .6, .3, -.1, -.3, -.1], .3), .78)
    out = [('corps', partie('corps'))]
    H([(1.35, 0, .1), (.9, 0, 1.15), (-.8, .2, 1.25), (-1.4, 0, 0), (0, 1.35, .1), (0, -1.3, .2), (.8, .85, .7), (.7, -.9, .7), (-.8, .85, .75), (-.8, -.8, .7), (0, 0, 1.55), (.2, .1, -1.4), (.9, .8, -.6), (-.9, -.7, -.7)], 'chair', .1)
    for i in range(7): a = i * TAU / 7; O(cercle(.35, a, 1.4), cercle(1.3, a + .3, .75), .16, .2, 'chair'); O(cercle(1.3, a + .3, .75), cercle(1.55, a + .2, -.5), .2, .1, 'chair')
    for x, y, h in ((.5, -.2, 1.1), (-.35, -.45, .9), (-.1, .5, 1)): O((x * .6, y * .6, 1.1), (x * 1.6, y * 1.6, 1.8), .3, .28, 'chair'); O((x * 1.6, y * 1.6, 1.8), (x * 4, y * 4, 1.1), .28, .2, 'chair')
    out.append(('coeur', partie('coeur')))
    for nom, l, w, t in (('plaque1', 1.85, 1.25, 16), ('plaque2', 1.7, 1.6, 35)):
        def f():
            H([(-l, s * w * .75, .05) for s in (-1, 1)] + [(l * .85, s * w * .95, -.1) for s in (-1, 1)] + [(l * 1.15, 0, -.05)] + [(-l * .9, s * w * .35, .75) for s in (-1, 1)] + [(l * .6, s * w * .4, .7) for s in (-1, 1)], 'os', .07); H([(-l * .75, s * w * .3, .7) for s in (-1, 1)] + [(l * .4, s * w * .42, .68) for s in (-1, 1)] + [(l * .75, 0, .6), (-l * .5, 0, 1.1), (l * .2, 0, 1.12)], 'chitine', .05)
            for i in range(4): x = .9 - i * .62; H([(x - .2, .1, .9), (x - .2, -.1, .9), (x + .25, 0, .9), (x - .55, 0, 1.95 - abs(i - 1.5) * .2)], 'os', .02)
            for s in (-1, 1): [H([(.7 - i * .7, s * w * .8, .1), (.2 - i * .7, s * w * .8, .1), (.45 - i * .7, s * w * .7, .35), (.1 - i * .7, s * w * 1.45, .1)], 'os', .02) for i in range(3)]
        zone(0, 0, 0, f, ry=t); out.append((nom, partie(nom)))
    return out


def ruche():
    """un transport mangé : trois tronçons de tôle, l'échine, la mâchoire"""
    pose(711, chit=(.07, .042, .028), chair=(.18, .04, .014), veine=1.5)
    for x, l, h, p, z in ((-5.4, 3.2, 2.3, 2, 0), (-1.2, 3.4, 2.0, 2.25, 0), (3.4, 3.0, 1.8, 1.95, 0)):
        bl([(x - l / 2, -p * .8), (x - l * .38, -p), (x + l * .38, -p), (x + l / 2, -p * .75), (x + l / 2, p * .75), (x + l * .38, p), (x - l * .38, p), (x - l / 2, p * .8)], -h / 2, h / 2, 'tole', haut=.35, bas=.4)
        for s in (-1, 1):
            for i in range(2): a = x - l * .42 + i * l * .43; pl(rc(a, min(s * .75, s * p * .8), a + l * .4, max(s * .75, s * p * .8)), h / 2 - .03, R.choice((.14, .24)), R.choice(('tole', 'tole_o', 'tole_r', 'tole_n')), .04)
            [B(x - l / 2 + (i + .5) * l / 6, s * (p + .02), -.35, .16, .22, .8, 'tole_n', .03) for i in range(6)]
        tranchee(x - l * .45, -.7, x + l * .45, .7, h / 2 - .08, int(l * 5), .5)
    for x0, x1 in ((-3.75, -2.95), (.55, 1.85), (4.95, 5.9)):
        B((x0 + x1) / 2, 0, -.6, x1 - x0 + .6, 2.6, .8, 'sombre', .05)
        for x in np.linspace(x0, x1, 3):
            for s in (-1, 1): P = [(x, s * 1.4, -.8), (x, s * 1.95, 0), (x, s * 1.4, .95)]; [O(a, b, .13, .13, 'acier', 1) for a, b in zip(P, P[1:])]
        for k in range(5): x = (x0 + x1) / 2; H([(x + R.gauss(0, .55), R.gauss(0, .8), .55 + R.gauss(0, .4)) for _ in range(12)], 'chair', .06)
    for i in range(13):                                    # échine
        x = -6.4 + i * .97; z = 1.5 - abs(x) * .06; h = 1.1 + math.sin(i * 1.3 + 1) * .3 + (.8 if i % 3 == 0 else 0)
        H([(x + a, s * w, z + q) for s in (-1, 1) for a, w, q in ((.4, .3, 0), (-.45, .42, 0), (.3, .16, .35), (-.4, .2, .5))], 'chitine' if i % 4 else 'os', .04); H([(x + .25, s * .13, z + .3) for s in (-1, 1)] + [(x - .35, 0, z + .4), (x - .85, 0, z + .4 + h)], 'os', .02)
        for s in (-1, 1): H([(x + .2, s * .3, z), (x - .25, s * .3, z + .1), (x, s * .3, z + .3), (x - .35, s * 1.15, z + .45)], 'os', .015)
    for i in range(9):                                     # côtes qui serrent la coque
        for s in (-1, 1): x = -5.7 + i * 1.28; w = 2.8 - abs(x) * .06; P = [(x, s * .4, 1.65), (x + .2, s * w * .66, 1.85), (x + .35, s * (w + .15), .75), (x + .75, s * w * .92, -.8)]; [O(a, b, .27 - j * .06, (.22, .16, .02)[j], 'os', 1.5) for j, (a, b) in enumerate(zip(P, P[1:]))]
    for x in (-2, 1.33):                                   # hangars : gueules bordées de dents
        for s in (-1, 1):
            H([(x + a, s * y, z) for a in (-1.1, 1.1) for y, z in ((2.1, -.6), (2.1, .85), (2.75, .7), (2.7, -.45))], 'tole_n', .06); B(x, s * 2.72, -.32, 1.6, .16, .85, 'braise', .02); B(x, s * 2.55, .72, 2.1, .5, .16, 'tole_o', .04)
            for i in range(7): a = x - .78 + i * .26; H([(a - .1, s * 2.75, .68), (a + .1, s * 2.75, .68), (a, s * 2.6, .68), (a, s * 2.95, .12 - (i % 2) * .16)], 'os', .01); H([(a - .08, s * 2.72, -.42), (a + .08, s * 2.72, -.42), (a, s * 2.6, -.4), (a, s * 2.95, -.02)], 'os', .01)
    bl([(4.2, -.85), (5.4, -.6), (5.4, .6), (4.2, .85)], .8, 1.65, 'tole', haut=.18, bas=.05); B(5.42, 0, 1.15, .06, 1.0, .16, 'fenetre', 0)
    H([(5.4, s * .95, z) for s in (-1, 1) for z in (-.7, .6)] + [(7.1, s * .5, z) for s in (-1, 1) for z in (-.35, .3)], 'chair', .08); H([(6.7, s * .55, z) for s in (-1, 1) for z in (-.2, .25)] + [(7.2, 0, 0)], 'braise', .03)
    for s in (-1, 1):
        O((5.0, s * 1.2, .1), (7.0, s * 2.1, .4), .5, .42, 'chitine'); faux([(6.8, s * 2.1, .4), (8.1, s * 1.9, .2), (9.0, s * 1.2, 0), (9.5, s * .3, -.1)], .5); O((4.8, s * .8, .7), (6.6, s * 1.05, 1.4), .3, .25, 'chitine'); faux([(6.5, s * 1.05, 1.4), (7.6, s * .85, 1.0), (8.2, s * .5, .6)], .28)
        for i in range(5): H([(5.9 + i * .42, s * 1.0, .1), (6.2 + i * .42, s * 1.0, .1), (6 + i * .42, s * 1.0, .4), (6.2 + i * .42, s * (.35 + i * .02), .15)], 'os', .01)
        for i in range(3): x = 3.6 - i * 3.3; membre([(x, s * 1.9, -.4), (x - .5, s * 3.4, .1), (x - 1.8, s * 4.3, 0), (x - 3.2, s * 4.4, -.1), (x - 4.6, s * 3.7, -.1)], .46)
    for y, r in ((-1.2, .72), (0, .95), (1.2, .72)): tuyere(-8.2, y, 0, r, 1.4) if y <= 0 else (T((-7.9, y, 0), (-6.8, y, 0), r, 'tole_n', 10, .06), [H([(-7.8 + R.gauss(0, .3), y + R.gauss(0, .5), R.gauss(0, .4)) for _ in range(9)], 'chair', .05) for _ in range(3)])
    creatures.trainee(-7.2, .2, 7, 4.4, 3.2, .3)
    for i in range(5): eclat(-5 + i * 2.3, (-1) ** i * 1.2, 1.55, 1.3, .8, R.choice(('tole', 'tole_r', 'tole_n')), (-1) ** i * 26, R.uniform(-18, 18), R.uniform(-30, 30))
    return [('corps', partie('corps'))]


def croiseur():
    """un croiseur de ligne cassé en cinq, recousu par la chair"""
    pose(721, chit=(.05, .045, .042), chair=(.17, .035, .02), veine=1.4)
    for k, (x0, x1, w0, w1) in enumerate(((-13.4, -9, 2.3, 2.7), (-8.5, -4.2, 2.8, 2.9), (-3.4, 3.3, 2.95, 2.95), (4, 8.3, 2.8, 2.4), (9, 12.6, 2.2, 1.5))):
        d = (0, -.18, 0, .16, -.1)[k]; l = x1 - x0; bl([(x0, d - w0 * .9), (x0 + .4, d - w0), (x1 - .4, d - w1), (x1, d - w1 * .88), (x1, d + w1 * .88), (x1 - .4, d + w1), (x0 + .4, d + w0), (x0, d + w0 * .9)], -1.1, .95, 'tole', haut=.4, bas=.7)
        n = max(2, round(l / 1.6))
        for i in range(n):
            a, b = x0 + l * i / n + .12, x0 + l * (i + 1) / n - .06; w = w0 + (w1 - w0) * (i + .5) / n
            for s in (-1, 1):
                if R.random() < .14: tranchee(a, d + min(s * w * .4, s * w * .8), b, d + max(s * w * .4, s * w * .8), .88, 8, .5); continue
                pl(rc(a, d + min(s * w * .38, s * w * .84), b, d + max(s * w * .38, s * w * .84)), .9, R.choice((.14, .2, .32)), R.choice(('tole', 'tole', 'tole_n', 'tole_r', 'tole_o') if k in (2, 4) else ('tole', 'tole', 'tole_n', 'tole_r')), .04)
                B((a + b) / 2, d + s * (w + .02), -.5, b - a - .15, .2, .85, 'tole_n' if i % 2 else 'tole', .04); [B(a + .25 + j * .3, d + s * (w + .13), .05, .16, .04, .1, 'fenetre', 0) for j in range(3) if R.random() < .3]
        tranchee(x0 + .2, d - .95, x1 - .2, d + .95, .88, int(l * 6), .6); [T((x0 + .3, d + q, 1.3), (x1 - .3, d + q * .95, 1.3), .07, 'acier', 6) for q in (-.6, .6)]
    for x in (-8.75, -3.8, 3.65, 8.65):                     # brèches
        B(x, 0, -.5, 1.2, 3.4, .5, 'sombre', .04)
        for i in range(3):
            for s in (-1, 1): P = [(x - .35 + i * .35, s * 1.5, -.8), (x - .35 + i * .35, s * 2.2, .1), (x - .35 + i * .35, s * R.uniform(1.0, 1.6), 1.1)]; [O(a, b, .12, .12, 'acier', 1) for a, b in zip(P, P[1:])]
        [T((x - .8, y, R.uniform(-.2, .8)), (x + .8, y + R.uniform(-.4, .4), R.uniform(-.2, .8)), .09, R.choice(('acier', 'tole_r')), 6) for y in np.linspace(-1.9, 1.9, 6)]
    H([(12.4, s * 1.35, z) for s in (-1, 1) for z in (-.6, .6)] + [(15.4, s * .75, z) for s in (-1, 1) for z in (-.3, .5)] + [(17.8, .1, 0), (17, -.2, .35)], 'tole', .08); pl([(12.7, -1.1), (15.2, -.6), (15, .2), (12.7, .3)], .55, .22, 'tole_o', pente=(-.06, 0)); [eclat(13.4 + i * .8, (-1) ** i * 1.1, .5, 1.7, .9, ('tole_r', 'tole', 'tole_n')[i % 3], (-1) ** i * -30, -12, i * 9) for i in range(4)]
    B(-8.4, 0, 1.1, 3.1, 2.4, 1.0, 'tole', .12); B(-8.6, 0, 2.1, 2.3, 1.9, .8, 'tole_n', .1); B(-8.3, 0, 2.9, 1.4, 2.5, .55, 'tole', .1); B(-7.58, 0, 3.1, .05, 2.0, .16, 'fenetre', 0); [B(-9.2, y, 3.4, .1, .1, h, 'acier', .02, ry=-7) for y, h in ((-.6, 2.4), (.6, 1.5), (.1, 1.1))]; [B(-9.4, -.6, 3.4 + h, .08, .8, .08, 'acier', .01) for h in (1.2, 1.9)]
    for y, z, r in ((1.35, .1, .9), (-1.35, .1, .9)): T((-15, y, z), (-13.2, y, z), r, 'acier', 12, .05, r * .8); T((-14.97, y, z), (-14.6, y, z), r * 1.1, 'tole_n', 12, .05); T((-15.03, y, z), (-14.95, y, z), r * .78, 'sombre', 12)
    for f in (-.34, -.12, .12, .34): x = f * 820 / 30; T((x, 0, 1.0), (x, 0, 1.85), 1.25, 'tole_n', 12, .08, 1.08); [B(x + math.cos(i * TAU / 10) * 1.12, math.sin(i * TAU / 10) * 1.12, 1.8, .14, .14, .12, 'acier', .02, rz=i * 36) for i in range(10)]
    for i in range(12): a = i * TAU / 12; H([cercle(r, a + d, z) for d in (-.24, .24) for r, z in ((1.6, 1.0), (1.6, 1.85), (2.0, 1.75), (2.15, 1.0))], 'tole_o' if i % 4 == 0 else 'tole', .04)
    for x, y, r in ((-3.8, -1, 1.25), (3.7, 1.1, 1.35), (8.6, -.6, 1.15), (-8.8, 1.7, 1.1), (-11.8, -1.2, 1), (6.4, -1.7, .9), (12.6, .2, .9)):
        [H([(x + R.gauss(0, r * .5), y + R.gauss(0, r * .42), .8 + R.gauss(0, r * .24)) for _ in range(13)], 'chair', .06) for _ in range(3)]
        for i in range(5): a = R.uniform(0, TAU); l = r * R.uniform(1.6, 2.4); q = (x + math.cos(a) * l * .6, y + math.sin(a) * l * .45, 1.55); O((x, y, 1.1), q, .24, .17, 'chair'); O(q, (x + math.cos(a) * l * 1.3, y + math.sin(a) * l * .7, 1.0), .17, .02, 'chair')
        for i in range(3): a = R.uniform(0, TAU); H([(x + dx, y + dy, 1.1) for dx, dy in ((.2, 0), (-.15, .17), (-.15, -.17))] + [(x + math.cos(a) * .7, y + math.sin(a) * .6, 2.3)], 'os', .02)
        for s in (-1, 1):
            if abs(x) > 3.75 and abs(x) < 12: patte([(x, s * 2.2, .2), (x - .6, s * 4.1, 1.2), (x - 1.4, s * 5.6, -.8)], .36, 'chitine')
    out = [('corps', partie('corps'))]
    H([(x, y, z) for x in (-1.85, 1.85) for y in (-1.0, 1.0) for z in (-.2, .1)] + [(x, y, .32) for x in (-1.6, 1.6) for y in (-.7, .7)], 'tole', .08); pl(rc(-1.4, -.75, 1.4, -.25), .3, .12, 'tole_o'); tranchee(-1.4, -.1, 1.4, .7, .28, 14, .3); out.append(('capot', partie('capot')))
    bl([(-1.2, -.7), (-.7, -.95), (.7, -.9), (1.3, -.45), (1.3, .45), (.7, .9), (-.7, .95), (-1.2, .7)], .02, .85, 'tole', haut=.3, bas=.12); pl([(-.8, -.5), (.4, -.45), (.4, .45), (-.8, .5)], .83, .12, 'tole_r'); H([(-.6, .3, .9), (-.2, .5, .9), (-.5, .6, .8), (-.1, .2, .9), (-.7, .5, 1.5)], 'chair', .03)
    for s in (-1, 1): T((1.0, s * .36, .42), (3.4, s * .36, .42), .15, 'acier', 9); T((1.2, s * .36, .42), (1.9, s * .36, .42), .25, 'tole_n', 8, .03); T((3.0, s * .36, .42), (3.5, s * .36, .42), .23, 'acier', 8, .03)
    out.append(('tourelle', partie('tourelle'))); return out


def echo():
    """ce que renvoie le radar : des coques entières, en lames, qui tiennent autour de rien"""
    pose(731, chit=(.022, .026, .028), os=(.17, .19, .19), chair=(.012, .03, .032), veine=1.2)
    def lame(d, r0, l, w, m):
        d = Vector(d).normalized(); u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized(); n = d.cross(u); u, n = u * math.cos(l) + n * math.sin(l), n * math.cos(l) - u * math.sin(l); o = d * r0
        H([tuple(o + d * l * a + u * w * b + n * w * c) for a, b, c in ((0, .25, 0), (0, -.25, 0), (.3, .62, 0), (.36, -.5, 0), (.34, 0, .24), (.34, 0, -.24), (.72, .3, .05), (1, .02, 0))], m, .03)
    for i in range(44):
        y = 1 - 2 * (i + .5) / 44; r = math.sqrt(1 - y * y); a = i * 2.39996; k = R.uniform(.85, 1.3); lame((math.cos(a) * r, math.sin(a) * r, y), 1.6 * k, R.uniform(1.7, 3.4), R.uniform(.6, 1.0), ('chitine', 'tole_n', 'chitine', 'chitine', 'os')[i % 5])
    for i in range(7): a = i * TAU / 7; lame((math.cos(a), math.sin(a), .16), 2.1, 5.8 + (i % 2) * 1.4, 1.15, ('chitine', 'tole_n')[i % 2]); lame((math.cos(a + .3), math.sin(a + .3), -.1), 2.4, 3.6, .7, 'os')
    for i in range(9): a = i * .7; P = [cercle(1.5, a, -1.2), cercle(1.75, a + .6, 0), cercle(1.2, a + 1.3, 1.4)]; [O(p, q, .1, .08, 'chair', 1) for p, q in zip(P, P[1:])]
    out = [('corps', partie('corps'))]
    for i in range(24): a = i * TAU / 24; r = R.uniform(4.6, 6.4); eclat_m(*cercle(r, a, R.uniform(-.9, .9)), R.uniform(.5, 1.5), R.uniform(.35, .9), R.choice(('chitine', 'tole_n', 'os')), *(R.uniform(-80, 80) for _ in range(3)), e=.12)
    out.append(('eclats', partie('eclats'))); return out


def source():
    """la couronne de chair autour de la lanterne ; les quarante casques ; les racines"""
    pose(741, veine=1.7); matiere('verre_mort', (.02, .025, .025), usure=.1, rug=.3, rouille=.1, crasse=.8, graine=9); N = 20
    for i in range(N):
        a = i * TAU / N; H([cercle(r, a + d, z) for d in (-.17, .17) for r, z in ((3.4, 0), (4.0, 1.15), (5.8, 1.6), (7.4, 1.05), (8.3, -.3), (7.2, -1.5), (4.2, -1.4))], 'chair', .12)
        for j in range(2): b = a + j * .16; P = [cercle(3.8, b, 1.0), cercle(5.3, b + .16, 1.8), cercle(7.0, b + .32, 1.35), cercle(8.4, b + .42, -.2)]; [O(p, q, .3 - k * .04, .27 - k * .06, 'chair' if j else 'chitine') for k, (p, q) in enumerate(zip(P, P[1:]))]
    for i in range(22):
        a = i * TAU / 22 + .1; m = R.choice(('chitine', 'chitine', 'tole', 'tole_n', 'tole_r', 'tole_o'))
        if i % 6 == 5: continue
        def f(): H([(-1.2, s * .8, .1) for s in (-1, 1)] + [(1.1, s * 1.1, -.1) for s in (-1, 1)] + [(-1.0, s * .4, .6) for s in (-1, 1)] + [(1.5, 0, -.05), (.5, 0, .75)], m, .06); H([(-.4, s * .15, .6) for s in (-1, 1)] + [(.5, 0, .7), (.1, 0, 1.7)], 'os', .02)
        zone(*cercle(7.8, a, .75), f, rz=math.degrees(a), ry=42)
    for i in range(40): a = i * TAU / 40 + (i % 2) * .05; casque(*cercle(6.35 if i % 2 else 5.1, a, 1.95 if i % 2 else 2.0), .4, a + math.pi, i % 7 == 3)
    for i in range(15): a = i * TAU / 15 + (i % 2) * .1; L = 17 + (i % 4) * 1.9; membre(arc(a, [6.8, 8.4, 10, 11.6, 13.1, 14.5, L - 2.4, L], [-.2, .6, .8, .4, -.1, -.3, 0, .1], .24), 1.05)
    out = [('corps', partie('corps'))]
    T((0, 0, -.4), (0, 0, .4), 2.85, 'tole_n', 8, .1, 2.5); T((0, 0, .4), (0, 0, .55), 2.95, 'tole_r', 16, .04); T((0, 0, .5), (0, 0, .8), 2.4, 'tole', 8, .06, 2.2)
    for k in range(8):
        a = k * TAU / 8; H([cercle(r, a + d, z) for d in (-.07, .07) for r, z in ((1.95, .7), (2.3, .7), (1.95, 3.45), (2.2, 3.45))], 'tole', .04); O(cercle(2.1, a, 3.4), cercle(1.55, a, 4.1), .16, .14, 'acier', 1); O(cercle(1.55, a, 4.1), cercle(.5, a, 4.45), .14, .1, 'tole_r' if k % 3 == 0 else 'acier', 1); [T(cercle(2.1, a, z), cercle(2.1, a + TAU / 8, z), .06, 'acier', 5) for z in (1.2, 2.6)]; T(cercle(2.15, a, 3.45), cercle(2.15, a + TAU / 8, 3.45), .2, 'tole', 6, .03); T(cercle(1.6, a, 4.05), cercle(1.6, a + TAU / 8, 4.05), .1, 'acier', 6)
    for k in range(16): a = k * TAU / 16; T(cercle(2.85, a, .5), cercle(2.85, a, 1.05), .05, 'acier', 5); T(cercle(2.85, a, 1.05), cercle(2.85, a + TAU / 16, 1.05), .05, 'tole_r', 5)
    out.append(('lanterne', partie('lanterne')))
    S = lambda a, h, r=5.: (-math.cos(a) * math.sin(h) * r, -math.sin(a) * math.sin(h) * r, math.cos(h) * r * .95); NA, NH = 4, 4; Q = math.pi / 2
    for i in range(NA):
        for j in range(NH): a0, a1, h0, h1 = i * Q / NA, (i + 1) * Q / NA, j * Q / NH, (j + 1) * Q / NH; H([S(a, h, r) for a in (a0, a1) for h in (h0, h1) for r in (4.6, 5.05)] + [S((a0 + a1) / 2, (h0 + h1) / 2, 5.25)], 'chair', .05)
    for j in range(4):
        n = j + 2
        for i in range(n): a = (i + .5) / n * Q; h = .32 + j * .32; da, dh = .62 * Q / n, .27; H([S(a - da * .8, h - dh * .7, 5.25), S(a + da * .8, h - dh * .7, 5.25), S(a - da, h + dh * .6, 5.3), S(a + da, h + dh * .6, 5.3), S(a, h + dh * 1.25, 5.45), S(a - da * .4, h, 5.75), S(a + da * .4, h, 5.75), S(a, h + dh * .5, 5.95)], R.choice(('chitine', 'chitine', 'tole', 'tole_r', 'tole_n')), .04)
    for a in (.03, Q - .03): [H([S(a, .16 + i * .19, 5.2), S(a, .32 + i * .19, 5.2), S(a, .24 + i * .19, 4.8), S(a + (-.24 if a < 1 else .24), .2 + i * .19, 5.9)], 'os', .02) for i in range(7)]
    P = [S(Q / 2, h, r) for h, r in ((1.5, 5.4), (1.0, 5.8), (.5, 5.9), (.08, 6.6))]; [O(p, q, .4 - k * .1, (.32, .22, .02)[k], 'os') for k, (p, q) in enumerate(zip(P, P[1:]))]
    out.append(('valve', partie('valve'))); return out


def souple(nom, x, y, z):
    """0 à 1 : ce qui ondule (pointes des bras, traîne)"""
    d = math.hypot(x, y)
    if nom == 'nidmere': return max(0., min(1., (d - 6.3) / 6.5)) ** 1.6
    if nom == 'source': return max(0., min(1., (d - 9.) / 11.)) ** 1.6
    if nom == 'ruche': return max(0., min(.6, (abs(y) - 3.1) * .4 if x < 5 else 0, )) + max(0., min(1., (-x - 8.4) / 4)) * .6
    return 0.


def monter(nom, D):
    """aperçu : les pièces mobiles à leur place"""
    def copie(n, x, y, z, a):
        q = bpy.data.objects.new(n, D[n].data); bpy.context.collection.objects.link(q); q.location = (x * kit.K, y * kit.K, z * kit.K); q.rotation_euler = (0, 0, a)
    if nom == 'mere':
        D['coeur'].location = (0, 0, 1.55 * kit.K)
        for k in range(3, 12): d = k < 6; a = k / 6 * TAU + (0 if d else .52); copie('plaque1' if d else 'plaque2', *cercle(1.55 if d else 3.15, a, 2.75 if d else 2.05), a)
    if nom == 'croiseur': [copie('capot', 0, s * 1.15, 2.35, 0 if s < 0 else math.pi) for s in (-1, 1)]; [copie('tourelle', f * 820 / 30, 0, 1.9, f * 3) for f in (-.34, -.12, .12, .34)]
    if nom == 'source': [copie('valve', 0, 0, 0, -k * TAU / 4) for k in range(4)]; D['lanterne'].location = (0, 0, .55 * kit.K)
    for n in ('plaque1', 'plaque2', 'capot', 'tourelle', 'valve'):
        if n in D: D[n].location = (0, 0, -99)


BOSS = {f.__name__ if f.__name__ != 'nidmere' else 'mere': f for f in (nidmere, ruche, croiseur, echo, source)}
