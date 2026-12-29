"""Les deux autres familles vues de près, depuis la tourelle (secteurs 2 et 3). Même méthode que nuee.py.
   python3 nuee_autres.py squatteurs|abyssaux  ->  assets/modeles/decor/<famille>.glb ; GR=2.5 python3 nuee_autres.py FAMILLE apercu IMAGE
   Origine de chaque pièce à son articulation (src/cockpitNuee.js) ; avant vers -Y ; membres du côté +X."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creatures import *
import vivant as VV
RES = int(os.environ.get('RES', 2048))


# ---------------------------------------------------------------- Squatteurs : une chair molle qui s'est fait une maison d'un bout de coque
def _mou(k, L):
    """ce qui dépasse sous la tôle : un ventre, une tête basse, des pinces"""
    P = os_([(0, -.30 * k, -.02), (0, .05 * k, -.04), (0, .42 * k, -.01)], [.17 * k, .23 * k, .13 * k], 'muscle', .05, .8)
    for y in (-.18, -.02, .14, .30): P += boule((.075 * k, y * k, -.185 * k), (.066 * k, .070 * k, .055 * k), 'gueule', .022, sym=True)
    for y in (-.20, .04, .28): P += os_([(.10 * k, y * k, -.03), (.27 * k, y * k, -.01)], [.095 * k, .072 * k], 'chitine_r', .03, sym=True)
    # la tête : large, basse, sans cou
    P += boule((0, -.52 * k, -.05 * k), (.20 * k, .17 * k, .10 * k), 'chitine', .03, axe=(1, 0, 0), rot=(12, 0, 0)) + os_([(.06 * k, -.66 * k, -.01), (.15 * k, -.56 * k, .035 * k), (.20 * k, -.40 * k, .05 * k)], [.026 * k, .034 * k, .030 * k], 'chitine_r', .012, sym=True)
    P += os_([(.05 * k, -.64 * k, -.12 * k), (.12 * k, -.50 * k, -.14 * k)], [.040 * k, .055 * k], 'peau', .02, sym=True) + trou((0, -.66 * k, -.085 * k), (.095 * k, .085 * k, .032 * k), k=.012)
    for x, y in ((.055, -.665), (.115, -.635), (.165, -.575)): P += trou((x * k, y * k, .005 * k), (.026 * k, .020 * k, .020 * k), sym=True)
    L.append(forme(P, 4600, .0050))
    for s in (-1, 1):
        L += [oeil_((s * x * k, y * k, .002 * k), r * k) for x, y, r in ((.055, -.668, .018), (.115, -.638, .015), (.165, -.578, .012))]
        for i in range(5): x, y = s * (.018 + .020 * i) * k, (-.725 + i * .012) * k; L.append(griffe_([(x, y, -.050 * k), (x, y - .025 * k, -.090 * k), (x * .9, y, -.130 * k)], .013 * k, 'os', .8, 4))
        # pinces ravisseuses, repliées sous la face
        L.append(griffe_([(s * .16 * k, -.46 * k, -.12 * k), (s * .30 * k, -.68 * k, -.16 * k), (s * .25 * k, -.92 * k, -.13 * k), (s * .06 * k, -1.02 * k, -.09 * k)], .062 * k, 'os', .55, 10)); L.append(griffe_([(s * .24 * k, -.60 * k, -.15 * k), (s * .17 * k, -.72 * k, -.14 * k), (s * .11 * k, -.80 * k, -.13 * k)], .024 * k, 'os', .7, 5))


def _lambeaux(k, n, z, seed):
    """le bord arraché : des dents de tôle tordues tout autour de la coque"""
    R_ = np.random.default_rng(seed)
    for i in range(n):
        a = math.tau * (i + R_.uniform(-.3, .3)) / n; x, y = math.cos(a) * .335 * k, (math.sin(a) * .43 + .03) * k; l, w = R_.uniform(.07, .17) * k, R_.uniform(.05, .11) * k; m = ('tole_i', 'tole_i', 'tole_a', 'tole_r', 'tole_i', 'acier')[i % 6]
        plaque([(-l, .0), (-l * .2, .02), (l * .5, .01), (l, -.01)], [w * .9, w, w * .55, w * .12], m, .010, .3, T4(x, y, z + R_.uniform(-.02, .05) * k, R_.uniform(-14, 14), R_.uniform(12, 48), math.degrees(a)) @ T4(0, 0, 0, 0, 0, -90 if i % 2 else -90))


def sq_corps():
    L = []; _mou(1., L)
    # le bout de coque : une peau de tôle tordue, ses nervures, un hublot crevé
    coque([(-.30, -.36, .06), (.24, -.44, .05), (.36, -.12, .06), (.33, .30, .06), (-.10, .50, .04), (-.36, .24, .06), (-.25, -.20, .21), (.10, -.33, .24), (.24, .10, .31), (-.14, .27, .24), (-.05, .02, .33)], 'tole_i', .012)
    _lambeaux(1., 15, .07, 5)
    for y in (-.22, -.06, .10): bloc(0, y, .272 + .02 * y, .40, .026, .030, 'acier', .006, ry=-2)
    plaque([(-.16, .0), (.0, .018), (.17, .0)], [.17, .20, .15], 'tole_o', .013, .25, T4(-.06, -.12, .285, -3, -3, 6)); plaque([(-.12, .0), (.0, .03), (.15, .01)], [.14, .19, .11], 'tole_r', .013, .4, T4(.285, .02, .175, 4, 58, -6)); plaque([(-.14, .0), (.02, .03), (.13, .0)], [.12, .17, .13], 'tole_a', .013, .4, T4(-.295, .02, .165, 0, -56, 8)); plaque([(-.12, .0), (.0, .02), (.12, .02)], [.10, .18, .16], 'tole_i', .012, .3, T4(.04, .34, .200, 32, 0, 14))
    tube((.10, .20, .285), (.10, .20, .315), .075, 'acier', 16, .008); tube((.10, .20, .300), (.10, .20, .322), .055, 'noir', 16); boulons([(.10 + .066 * math.cos(a), .20 + .066 * math.sin(a), .316) for a in np.linspace(0, math.tau, 9)[:8]], .007, .008, axe='z')
    for i, h in enumerate((.16, .25, .12)): tube((-.14 + i * .055, .10, .27), (-.150 + i * .06, .13, .27 + h), .010, 'acier', 7)
    tube((-.20, .28, .14), (-.22, .56, .13), .055, 'acier', 12, .008); tube((-.219, .54, .131), (-.2215, .566, .13), .044, 'noir', 12)
    for P in ([(.05, .42, .16), (.10, .58, .20), (.04, .74, .10)], [(-.05, .44, .14), (-.10, .62, .22), (-.02, .80, .16)], [(.14, .40, .12), (.24, .54, .12), (.22, .70, .02)]): cable(P, .013, 'gomme', 7)
    for Q, r in (([(-.30, -.12, .16), (-.42, .02, .28), (-.40, .20, .36)], .032), ([(.31, .16, .16), (.42, .30, .26), (.38, .48, .32)], .030)): L.append(griffe_(Q, r, 'chitine_r', .6, 7))
    return assembler('sq_corps', L + [ferraille()])


def sq_patte():
    """une patte de crabe, trois segments, un crochet ; de la tôle rivée dessus"""
    a, b, c, e = (0, 0, 0), (.40, -.04, .24), (.84, .0, -.04), (1.10, .05, -.52)
    P = os_([(-.03, 0, 0), (.12, -.01, .09), b], [.075, .080, .050], 'muscle', .02) + boule((.16, -.03, .135), (.135, .062, .048), 'chitine', .010, axe=(1, 0, 0), rot=(0, -32, -5)) + boule((.31, -.045, .215), (.095, .054, .042), 'chitine', .010, axe=(1, 0, 0), rot=(0, -28, -5))
    P += boule(b, (.055, .052, .055), 'chitine_r', .012) + os_([b, (.60, -.03, .165), c], [.046, .058, .034], 'chitine', .012, .8) + os_([(.42, -.03, .20), (.80, .0, -.03)], [.034, .024], 'muscle', .012) + boule(c, (.040, .038, .042), 'chitine_r', .012)
    L = [forme(P, 1500, .0044), griffe_([(.825, .0, -.01), (.99, .02, -.16), (1.09, .04, -.36), e], .060, 'chitine', .6, 11), griffe_([(.98, .02, -.14), (1.10, .02, -.15), (1.20, .04, -.25)], .022, 'chitine_r', .7, 5), griffe_([(.40, -.05, .28), (.45, -.08, .40), (.40, -.02, .52)], .030, 'chitine_r', .6, 6), griffe_([(.62, -.05, .20), (.68, -.08, .28), (.72, -.05, .37)], .020, 'chitine_r', .6, 5)]
    plaque([(-.10, .0), (.0, .016), (.11, .0)], [.085, .11, .075], 'tole_i', .011, .5, T4(.585, -.045, .222, 0, 24, -88)); return assembler('sq_patte', L + [ferraille()])


def sq_cables():
    """ce qui traîne derrière : les câbles arrachés, qu'il s'est mis à bouger"""
    for i in range(7):
        a = -1.1 + i * .37; x = math.sin(a) * .11; l = (1.05, .82, 1.22, .94, 1.30, .78, 1.0)[i]; cable([(x * .6, -.03, .03 * math.cos(a * 2)), (x * 1.5, .28 * l, .05 * math.cos(a * 3)), (x * 1.1, .62 * l, -.05 + .03 * (i % 3)), (x * 2.0, l, .05 * math.sin(a * 4))], (.021, .014, .025, .012, .018, .015, .020)[i], 'gomme' if i % 3 else 'tole_o', 8, 9)
        if i % 2 == 0: tube((x * 1.95, l - .05, .05 * math.sin(a * 4)), (x * 2.05, l + .03, .05 * math.sin(a * 4)), .028, 'acier', 10, .005)
    return assembler('sq_cables', [forme(os_([(0, -.05, 0), (0, .10, 0)], [.12, .085], 'chitine', .02), 260, .005), ferraille()])


def sq_garde():
    """toute une proue, et sa tourelle qui marche encore"""
    L = []; _mou(1.22, L)
    coque([(-.44, -.46, .06), (.38, -.60, .06), (.54, -.20, .07), (.52, .42, .07), (.10, .70, .05), (-.50, .46, .07), (-.36, -.28, .29), (.20, -.48, .31), (.38, .20, .37), (-.26, .40, .33)], 'tole_i', .015)
    _lambeaux(1.45, 18, .09, 8)
    for y in (-.30, .32): bloc(.01, y, .362, .60, .036, .036, 'acier', .008)
    plaque([(-.20, .0), (.0, .02), (.22, .0)], [.20, .26, .20], 'tole_r', .015, .3, T4(-.36, .06, .240, 0, -56, 5)); plaque([(-.20, .0), (.0, .02), (.24, .0)], [.18, .25, .17], 'tole_a', .015, .3, T4(.44, .10, .235, 0, 58, -5)); plaque([(-.12, .0), (.0, .02), (.14, .0)], [.34, .42, .30], 'tole_o', .014, .2, T4(-.02, -.44, .25, -40, 0, 5))
    # la tourelle
    tube((.0, .02, .34), (.0, .02, .43), .215, 'tole_a', 20, .012); boulons([(.19 * math.cos(a), .02 + .19 * math.sin(a), .43) for a in np.linspace(0, math.tau, 13)[:12]], .011, .011, axe='z')
    coque([(s * x, y, z) for s in (-1, 1) for x, y, z in ((.17, -.18, .43), (.19, .16, .43), (.10, .26, .44), (.12, -.14, .57), (.13, .10, .585))], 'tole_o', .012); bloc(-.05, .02, .592, .10, .13, .018, 'tole_i', .005)
    for s in (-1, 1): tube((s * .078, -.12, .505), (s * .078, -.30, .505), .046, 'tole_a', 14, .006); tube((s * .078, -.28, .505), (s * .078, -.70, .505), .026, 'acier', 14, .004); tube((s * .078, -.66, .505), (s * .078, -.75, .505), .038, 'acier', 14, .005); tube((s * .078, -.744, .505), (s * .078, -.753, .505), .024, 'noir', 12)
    tube((-.24, .40, .20), (-.26, .84, .19), .092, 'acier', 14, .010); tube((-.259, .82, .191), (-.2605, .85, .19), .076, 'noir', 14); tube((.20, .52, .20), (.22, .78, .21), .060, 'tole_a', 12, .008); tube((.2185, .76, .21), (.2205, .786, .21), .048, 'noir', 12)
    for P in ([(.05, .60, .18), (.10, .78, .26), (.04, .98, .14)], [(-.05, .62, .18), (-.10, .82, .28), (-.02, 1.04, .20)], [(-.12, .02, .45), (-.30, .10, .52), (-.34, .22, .37)]): cable(P, .017, 'gomme', 8)
    for Q, r in (([(-.46, -.16, .20), (-.64, .02, .36), (-.62, .28, .46)], .046), ([(.49, .20, .22), (.66, .38, .36), (.60, .64, .42)], .044), ([(.46, -.26, .20), (.60, -.20, .32), (.64, -.04, .42)], .034)): L.append(griffe_(Q, r, 'chitine_r', .6, 8))
    return assembler('sq_garde', L + [ferraille()])


# ---------------------------------------------------------------- Abyssaux : une gueule qui pêche à la lampe
def _poisson(k, L, tris):
    P = os_([(0, -.30, .0), (0, -.02, .01), (0, .30, .02), (0, .58, .02)], [.20 * k, .225 * k, .150 * k, .070 * k], 'muscle', .05, 1.15)
    # les côtes sous la peau, l'une après l'autre
    for i in range(7): y = -.10 + i * .095; g = (1.0, 1.0, .92, .80, .66, .52, .40)[i] * k; P += os_([(.05 * g, y - .03, .235 * g), (.195 * g, y, .10 * g), (.205 * g, y + .03, -.08 * g), (.08 * g, y + .06, -.215 * g)], [.020, .022, .019, .012], 'os' if i % 2 else 'peau', .022, sym=True)
    for i in range(6): y = -.20 + i * .125; g = (1., 1.0, .88, .72, .55, .40)[i] * k; P += boule((0, y, .215 * g), (.125 * g, .10, .060 * g), 'chitine', .010, axe=(1, 0, 0), rot=(16, 0, 0))
    # crâne, mâchoire décrochée, joues tendues
    P += os_([(0, -.34 * k, .16 * k), (0, -.58 * k, .17 * k), (0, -.80 * k, .12 * k)], [.155 * k, .130 * k, .070 * k], 'chitine', .03, .62) + os_([(.13 * k, -.30 * k, .13 * k), (.185 * k, -.52 * k, .13 * k), (.10 * k, -.80 * k, .09 * k)], [.050 * k, .044 * k, .034 * k], 'chitine_r', .015, sym=True)
    P += os_([(.17 * k, -.28 * k, -.05 * k), (.215 * k, -.52 * k, -.19 * k), (.13 * k, -.80 * k, -.215 * k), (.0, -.90 * k, -.205 * k)], [.060 * k, .046 * k, .036 * k, .034 * k], 'chitine', .015, sym=True) + os_([(.18 * k, -.30 * k, .06 * k), (.20 * k, -.40 * k, -.05 * k)], [.032 * k, .024 * k], 'gueule', .02, sym=True)
    P += os_([(0, -.60 * k, -.200 * k), (0, -.38 * k, -.16 * k)], [.060 * k, .090 * k], 'gueule', .05, .5) + trou((0, -.50 * k, -.03 * k), (.125 * k, .22 * k, .105 * k), k=.02)
    P += trou((.150 * k, -.56 * k, .175 * k), (.030 * k, .040 * k, .026 * k), sym=True)
    for i in range(3): P += trou((.185 * k, (-.20 + i * .06) * k, .02 * k), (.030 * k, .011 * k, .085 * k), rot=(18, 0, 0), sym=True, k=.008)
    L.append(forme(P, tris, .0050))
    for s in (-1, 1):
        L += [oeil_((s * .150 * k, -.565 * k, .172 * k), .021 * k), oeil_((s * .168 * k, -.475 * k, .160 * k), .011 * k)]
        for i in range(8):
            u = i / 7; x = s * (.012 + .16 * math.sin(u * 1.5)) * k; y = (-.845 + .40 * u ** 1.5) * k; h = (.15, .10, .19, .11, .16, .09, .12, .07)[i] * k
            L.append(griffe_([(x, y, .075 * k), (x * 1.05, y - .022 * k, .075 * k - h * .5), (x * .93, y - .002, .075 * k - h)], .0155 * k, 'dent', .8, 5)); L.append(griffe_([(x * 1.15, y - .045 * k, -.185 * k), (x * 1.22, y - .080 * k, -.185 * k + h * .55), (x * 1.05, y - .055 * k, -.185 * k + h * 1.15)], .0165 * k, 'dent', .8, 5))
        for i in range(3): L.append(griffe_([(s * .19 * k, (-.36 + i * .14) * k, -.12 * k), (s * .29 * k, (-.28 + i * .15) * k, -.21 * k), (s * .27 * k, (-.12 + i * .15) * k, -.27 * k)], .022 * k, 'chitine_r', .6, 5))
    for i in range(6): y = -.16 + i * .125; h = (.17, .26, .23, .18, .13, .08)[i] * k; z = .225 * k * (1 - .09 * i); L.append(griffe_([(0, y, z), (0, y + h * .5, z + h * .7), (0, y + h * 1.4, z + h)], .024 * k, 'os', .5, 6))


def ab_corps(): L = []; _poisson(1., L, 5200); return assembler('ab_corps', L)


def ab_garde():
    L = []; _poisson(1.3, L, 6000)
    plaque([(-.22, .0), (.0, .04), (.24, .01)], [.17, .26, .17], 'tole_a', .015, .5, T4(-.22, .06, .215, 0, -44, 6)); plaque([(-.18, .0), (.0, .03), (.20, .0)], [.15, .22, .15], 'tole_i', .015, .5, T4(.23, .16, .185, 4, 48, -8)); plaque([(-.14, .0), (.0, .02), (.15, .0)], [.13, .18, .11], 'tole_o', .014, .5, T4(.15, -.12, .280, 0, 30, 10))
    for s in (-1, 1): tube((s * .30, .10, -.03), (s * .31, -.36, -.05), .038, 'acier', 14, .006); tube((s * .31, -.32, -.048), (s * .312, -.41, -.052), .050, 'tole_a', 14, .006); tube((s * .312, -.405, -.052), (s * .3122, -.413, -.0523), .032, 'noir', 12); bloc(s * .285, .10, -.03, .09, .16, .10, 'tole_a', .010)
    return assembler('ab_garde', L + [ferraille()])


def _voile(rayons, tris, trous, bord, g=.006):
    V = []; n = 1 + int(sum(math.dist(a, b) for a, b in zip(rayons[0], rayons[0][1:])) / .075)
    def fin(r): t = np.linspace(0, len(r) - 1, n + 1); a = np.array(r, float); return np.stack([np.interp(t, range(len(r)), a[:, q]) for q in range(3)], 1)
    F_ = [fin(r) for r in rayons]                                     # des fils serrés, tendus d'un rayon à l'autre : fondus, ils font une peau
    for A, B in zip(F_, F_[1:]):
        for a, b in zip(A, B): m = (a + b) / 2 * (1, 1, 1) + (0, 0, -.012); V += os_([tuple(a), tuple(m), tuple(b)], [.014, .010, .014], 'peau', .05)
    T_ = np.array(trous)
    def reste(X):
        r = bord(X)
        for x, y, z, R in T_: r = np.minimum(r, np.sqrt((X[:, 0] - x) ** 2 + (X[:, 1] - y) ** 2 + (X[:, 2] - z) ** 2) - R)
        return r
    return toile_(V, tris, g, reste, .0050, .010, 'peau', .7, .7)


def ab_nageoire():
    """un éventail de rayons d'os, un voile mince entre eux, déchiré au bout"""
    R = []
    for i in range(6): a = math.radians(-14 + i * 17); l = (1.12, 1.20, 1.10, .94, .76, .58)[i]; R.append([(.05 + .03 * i * math.cos(a), .02 * i, 0)] + [(.05 + l * t * math.cos(a) - .05 * t * t * i * .3, .02 * i + l * t * math.sin(a) + .10 * t * t, .07 * math.sin(t * 3) - .10 * t * t) for t in (.33, .66, 1.)])
    P = os_([(-.04, .02, 0), (.10, .02, .02), (.22, .05, .03)], [.090, .075, .045], 'muscle', .03) + boule((.08, .0, .05), (.11, .075, .035), 'chitine', .010, axe=(1, 0, 0), rot=(0, -8, 0))
    for r in R: P += os_(r, [.024, .019, .013, .006], 'os', .012)
    m = np.array([.62, .30, 0.]); trous = [(.55, .18, .05, .050), (.78, .34, -.02, .065), (.52, .50, -.02, .045), (.88, .06, .0, .045), (.34, .30, .03, .028), (.66, .56, -.06, .05)]
    L = [forme(P, 2000, .0046), _voile(R, 1900, trous, lambda X: 1.02 - .16 * np.abs(np.sin(np.arctan2(X[:, 1], X[:, 0] + .01) * 10.6 + .75)) ** .7 - np.hypot(X[:, 0], X[:, 1] * 1.12))]
    L += [griffe_([r[-1], [p + (p - q) * .35 for p, q in zip(r[-1], r[-2])], [p + (p - q) * .7 + (0, 0, -.03)[j] for j, (p, q) in enumerate(zip(r[-1], r[-2]))]], .012, 'os', .8, 4) for r in R[:4]]; return assembler('ab_nageoire', L)


def ab_queue():
    """une anguille : la nageoire court dessus et dessous"""
    q = [(0, 0, 0), (0, .34, .0), (0, .70, .0), (0, 1.08, .0), (0, 1.40, .0)]; P = os_(q, [.085, .066, .048, .030, .012], 'muscle', .03, 1.25)
    for i in range(9): y = .03 + i * .125; g = 1 - .088 * i; P += boule((0, y, .035 * g), (.062 * g, .085, .058 * g), 'chitine', .008, axe=(1, 0, 0), rot=(14, 0, 0))
    L = [forme(P, 1500, .0044)]
    for s in (-1, 1):
        R = [[(0, .06 + i * .17, s * .03), (0, .13 + i * .17 + .02 * i, s * (.09 + .06 * math.sin(.5 + i * .42))), (0, .22 + i * .17 + .03 * i, s * (.14 + .10 * math.sin(.5 + i * .42)))] for i in range(8)]
        L.append(_voile(R, 700, [(0, .50, s * .14, .030), (0, .98, s * .16, .036)], lambda X: .235 - np.abs(X[:, 2]) - .04 * np.abs(np.sin(X[:, 1] * 18)), .005)); L += [griffe_([r[0], r[1], r[2], [a + (a - b) * .5 for a, b in zip(r[2], r[1])]], .012, 'os', .7, 5) for r in R]
    return assembler('ab_queue', L)


def ab_lampe():
    """la tige : du crâne à la cage de la lampe"""
    q = [(0, 0, 0), (0, -.05, .22), (0, -.24, .40), (0, -.50, .42), (0, -.68, .30)]; P = os_(q, [.042, .030, .023, .018, .024], 'chitine', .015)
    for t in range(4): P += boule([(a + b) / 2 for a, b in zip(q[t], q[t + 1])], (.032 - .004 * t,) * 3, 'chitine_r', .010)
    L = [forme(P, 500, .0036)]
    for i in range(5): a = math.tau * i / 5; c, s = math.cos(a), math.sin(a); L.append(griffe_([(c * .012, -.69 + s * .012, .285), (c * .075, -.71 + s * .075, .215), (c * .070, -.71 + s * .070, .140), (c * .018, -.71 + s * .018, .090)], .011, 'os', .8, 7))
    return assembler('ab_lampe', L)


def ab_ampoule(): return assembler('ab_ampoule', [oeil_((0, 0, 0), .050)])


FAMILLES = {'squatteurs': 'sq_corps,sq_patte,sq_cables,sq_garde', 'abyssaux': 'ab_corps,ab_nageoire,ab_queue,ab_lampe,ab_ampoule,ab_garde'}
FROID = {'muscle': ((.030, .066, .070), (.006, .014, .017), (.13, .20, .19)), 'peau': ((.050, .105, .108), (.010, .024, .028), (.17, .25, .23)), 'chitine': ((.028, .042, .046), (.006, .010, .012), (.12, .155, .145)), 'chitine_r': ((.042, .064, .066), (.008, .014, .016), (.18, .215, .19)), 'gueule': ((.075, .022, .024), (.012, .004, .005), (.20, .085, .080)), 'os': ((.36, .34, .25), (.060, .058, .042), (.56, .53, .41))}

if __name__ == '__main__':
    fam = sys.argv[1]; vider(); matieres(); matiere_vivant()
    if fam == 'abyssaux':
        for n, c in FROID.items(): VIF[n] = (*c, *VIF[n][3:])
    P = {n: globals()[n]() for n in os.environ.get('QUOI', FAMILLES[fam]).split(',')}
    if sys.argv[2:3] == ['apercu']:
        for n, m in list(MATS.items()):
            if n not in ('vivant', 'oeil'): c = tuple(m['teinte']); q = bpy.data.materials.new(n); q.use_nodes = True; b = q.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*[v * .7 for v in c], 1); b.inputs['Roughness'].default_value = .6; [setattr(s, 'material', q) for o in bpy.data.objects for s in o.material_slots if s.material == m]
        for p in P.values():
            for o in p: o.location = (0, 0, -90)
        mi = Matrix.Scale(-1, 4, (1, 0, 0)); B = Matrix.Translation((0, 0, 1.0)) @ Matrix.Rotation(math.radians(float(os.environ.get('PENTE', 30))), 4, 'X') @ Matrix.Scale(.62, 4); I_ = Matrix.Identity(4)
        def squat(c, k): return [(P[c][0], B)] + [(P['sq_patte'][0], B @ M @ T4(.24 * k, y * k, -.02, 0, 0, r) @ Matrix.Scale(k, 4)) for M in (I_, mi) for y, r in ((-.20, -34), (.04, 2), (.28, 36))] + [(P['sq_cables'][0], B @ T4(0, .44 * k, .02))]
        def abysse(c, k): return [(P[c][0], B)] + [(P['ab_nageoire'][0], B @ M @ T4(.17 * k, y * k, -.02, 0, 8, r) @ Matrix.Scale(k * e, 4)) for M in (I_, mi) for y, r, e in ((-.12, 0, 1.), (.30, 22, .6))] + [(P['ab_queue'][0], B @ T4(0, .55, .02) @ Matrix.Scale(k, 4)), (P['ab_lampe'][0], B @ T4(0, -.52 * k, .24 * k) @ Matrix.Scale(k, 4)), (P['ab_ampoule'][0], B @ T4(0, -.52 * k, .24 * k) @ Matrix.Scale(k, 4) @ T4(0, -.71, .175))]
        G = [squat(c, k) for c, k in (('sq_corps', 1.), ('sq_garde', 1.22)) if c in P] if fam == 'squatteurs' else [abysse(c, k) for c, k in (('ab_corps', 1.), ('ab_garde', 1.3)) if c in P]
        regarder(G, sys.argv[3])
    else:
        for p in P.values():
            for o in p: o.data.transform(Matrix.Scale(2.5, 4))
        cuire_fin(fam, list(P.values()), RES, SPP, SORTIE)
