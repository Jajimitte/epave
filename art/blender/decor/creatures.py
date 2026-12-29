"""Ce qui rôde dans les épaves (Rejeton, Carcasse, Sentinelle), en pièces articulées.
   python3 creatures.py [apercu IMAGE]  ->  assets/modeles/decor/essaim.glb
   Origine de chaque pièce au point d'articulation (src/visiereCreatures.js) ; avant vers -Y ; membres du côté +X."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vivant import *
import essaim as E0
RES = int(os.environ.get('RES', 4096)); SPP = int(os.environ.get('SPP', 4)); SORTIE = E0.SORTIE
OS = (.30, .235, .150)


def matieres():
    matiere('chitine', (.050, .030, .024), usure=.42, rug=.46, rouille=.2, crasse=1.2, fond=(.16, .11, .07), nu_metal=0, appret=(.085, .045, .028), graine=201, relief=1., poussiere=.1)
    matiere('os', OS, usure=.3, rug=.5, rouille=.35, crasse=1.6, fond=(.40, .33, .23), nu_metal=0, appret=(.12, .07, .04), graine=203, relief=.8, poussiere=0)
    matiere('chair', (.105, .026, .020), usure=.12, rug=.36, rouille=.5, crasse=1.6, fond=(.26, .11, .08), nu_metal=0, appret=(.07, .015, .012), graine=205, relief=1.6, poussiere=0)
    matiere('tole_i', (.33, .285, .20), usure=.6, rug=.6, rouille=.9, graine=207, relief=.7); matiere('tole_r', (.24, .040, .020), usure=.62, rug=.6, rouille=.9, graine=209, relief=.7); matiere('tole_o', (.50, .200, .030), usure=.62, rug=.6, rouille=.9, graine=211, relief=.7); matiere('tole_a', (.062, .068, .066), usure=.55, rug=.55, rouille=1., graine=223, relief=.7)
    matiere('acier', ACIER, metal=1, rug=.42, rouille=.7, graine=213, relief=.7); matiere('toile', (.115, .088, .058), usure=.05, rug=.9, rouille=.6, crasse=1.5, fond=(.09, .07, .05), nu_metal=0, graine=215, relief=1.6, poussiere=.2)
    matiere('gomme', (.022, .021, .020), usure=.1, rug=.7, rouille=0, relief=.8, graine=219); matiere('toile_', (.115, .088, .058), usure=.05, rug=.9, rouille=.6, crasse=1.5, fond=(.09, .07, .05), nu_metal=0, graine=215, relief=1.6, poussiere=.2); lueur('oeil', (1., .50, .20)); matiere('noir', (.006, .005, .005), usure=0, rug=.9, rouille=0, graine=221)


# ---------------------------------------------------------------- Rejeton : bas, blindé, tout en lames
def rj_corps():
    P = os_([(0, -.25, .52), (0, 0, .54), (0, .30, .52)], [.095, .12, .10], 'muscle', .03)
    for y in (-.17, 0, .18): P += os_([(.06, y, .51), (.20, y * 1.02, .505)], [.075, .060], 'muscle', .03, sym=True) + os_([(.10, y - .05, .46), (.17, y - .02, .47)], [.024, .020], 'gueule', .012, sym=True)
    for y, w, h, z in ((-.19, .165, .105, .605), (-.02, .205, .125, .620), (.17, .185, .115, .600)):      # trois écailles qui se recouvrent, carénées
        P += boule((0, y, z), (w, .135, h), 'chitine', .010, axe=(1, 0, 0), rot=(13, 0, 0)) + os_([(0, y - .09, z + h * .72), (0, y + .10, z + h * 1.16)], [.020, .030], 'chitine', .030)
        P += boule((w * .86, y + .02, z - .05), (.055, .105, .050), 'chitine_r', .010, axe=(0, 1, 0), rot=(10, 28, 6), sym=True)
    L = [forme(P, 3000, .0042)]
    for y, z, h, r in ((-.10, .735, .13, .026), (.08, .765, .21, .034), (.26, .72, .17, .030)): L.append(griffe_([(0, y, z - .02), (0, y + h * .35, z + h * .62), (0, y + h * 1.15, z + h)], r, 'chitine_r', .6))
    for s in (-1, 1): L.append(griffe_([(s * .19, .22, .60), (s * .27, .33, .66), (s * .29, .47, .66)], .026, 'chitine_r', .6))
    plaque([(-.15, .0), (-.02, .035), (.12, .03), (.17, .01)], [.13, .20, .19, .10], 'tole_i', .014, .45, T4(.115, .03, .725, 6, 40, 12)); plaque([(-.10, .0), (.0, .02), (.10, .0)], [.10, .15, .11], 'tole_r', .013, .4, T4(-.135, -.13, .685, -4, -46, -14))
    return assembler('rj_corps', L + [ferraille()])


def rj_abdomen():
    P = os_([(0, -.04, -.05), (0, .20, -.065), (0, .50, -.085)], [.105, .145, .060], 'muscle', .03)
    for y in (.06, .18, .30): P += boule((.075, y, -.13), (.062, .068, .055), 'gueule', .022, sym=True)                    # poches du ventre
    for y, w, h, z in ((.02, .165, .125, .02), (.13, .205, .150, .025), (.25, .200, .145, .020), (.36, .160, .118, .0), (.455, .112, .085, -.03)):
        P += boule((0, y, z), (w, .105, h), 'chitine', .009, axe=(1, 0, 0), rot=(15, 0, 0)) + boule((w * .82, y + .035, z - .055), (.042, .075, .036), 'chitine_r', .009, rot=(8, 30, 8), sym=True) + os_([(0, y - .05, z + h * .80), (0, y + .09, z + h * 1.12)], [.014, .024], 'chitine', .022)
    P += os_([(0, .50, -.07), (0, .70, -.06), (0, .86, .04), (0, .91, .20)], [.062, .046, .038, .034], 'chitine', .02)
    L = [forme(P, 2300, .0044), griffe_([(0, .90, .17), (0, .93, .34), (0, .84, .50), (0, .70, .56)], .042, 'os', .7)]
    for s in (-1, 1): L.append(griffe_([(s * .03, .90, .16), (s * .08, .95, .24), (s * .08, .93, .34)], .018, 'chitine_r', .7, 6))
    plaque([(-.09, .0), (.0, .022), (.11, .0)], [.10, .17, .12], 'tole_o', .013, .5, T4(-.07, .20, .150, -4, -24, 9)); return assembler('rj_abdomen', L + [ferraille()])


def rj_tete():
    # un soc : front lisse qui file en arrière, yeux enfoncés sous l'arcade, gueule verticale
    P = boule((0, -.05, -.02), (.082, .17, .062), 'muscle', .02) + os_([(0, .02, .0), (0, .20, .0)], [.075, .070], 'muscle', .02)
    P += os_([(0, -.29, .0), (0, -.12, .055), (0, .08, .090)], [.036, .075, .095], 'chitine', .02, 1.35) + os_([(0, .06, .11), (0, .24, .165), (0, .40, .175)], [.085, .066, .026], 'chitine', .03, 1.9)
    P += os_([(.030, -.27, .040), (.092, -.14, .080), (.128, .02, .105), (.125, .20, .150)], [.013, .021, .026, .016], 'chitine_r', .010, sym=True) + os_([(0, -.30, .015), (0, -.10, .125), (0, .16, .200), (0, .38, .200)], [.010, .014, .018, .010], 'chitine_r', .018)
    P += os_([(.105, .06, .015), (.105, -.08, -.020), (.062, -.21, -.045)], [.040, .036, .020], 'chitine_r', .010, .7, sym=True)
    P += trou((.083, -.155, .040), (.026, .036, .017), rot=(0, 0, 26), sym=True) + trou((.106, -.075, .046), (.020, .028, .014), rot=(0, 0, 14), sym=True) + trou((0, -.25, -.050), (.040, .085, .030)) + trou((0, -.31, -.035), (.026, .05, .030))
    L = [forme(P, 2600, .0032)]
    for s in (-1, 1):
        L += [oeil_((s * .079, -.160, .038), .0135), oeil_((s * .102, -.078, .044), .0095), griffe_([(s * .115, .10, .10), (s * .175, .22, .13), (s * .185, .40, .10)], .030, 'chitine_r', .6)]
        for i in range(5): L.append(griffe_([(s * (.024 + .012 * i), -.285 + i * .042, -.030), (s * (.028 + .012 * i), -.300 + i * .042, -.075), (s * (.018 + .012 * i), -.285 + i * .042, -.108 + .006 * i)], .0095, 'os', .8, 4))
    return assembler('rj_tete', L)


def rj_mandibule():
    return assembler('rj_mandibule', [forme(os_([(0, .05, 0), (.05, -.05, -.005), (.062, -.12, -.01)], [.034, .032, .024], 'chitine_r', .012), 180, .0032), griffe_([(.055, -.09, -.01), (.090, -.19, -.015), (.055, -.30, -.022), (-.050, -.345, -.020)], .034, 'os', .6, 9), griffe_([(.080, -.18, -.012), (.035, -.215, -.014), (.012, -.25, -.016)], .013, 'os', .7, 4)])


def rj_patte():
    P = os_([(0, 0, 0), (.05, 0, .06)], [.058, .050], 'muscle', .02) + os_([(.04, 0, .06), (.15, 0, .185), (.30, 0, .31)], [.044, .060, .030], 'chitine', .012, .72, dos=(-.7, 0, .7)) + os_([(.03, 0, .01), (.17, 0, .135), (.30, 0, .275)], [.030, .026, .018], 'muscle', .012)
    P += boule((.318, 0, .312), (.034, .032, .034), 'muscle', .010) + os_([(.33, 0, .315), (.43, 0, .245), (.57, 0, .115)], [.031, .043, .022], 'chitine', .010, .72, dos=(.6, 0, .8)) + os_([(.34, 0, .285), (.56, 0, .085)], [.019, .014], 'muscle', .010) + boule((.585, 0, .100), (.026, .024, .026), 'muscle', .010)
    P += os_([(.09, 0, .16), (.20, 0, .27), (.30, 0, .345)], [.008, .013, .009], 'chitine_r', .012, dos=(0, 1, 0))
    return assembler('rj_patte', [forme(P, 620, .0036), griffe_([(.565, 0, .125), (.69, 0, .0), (.775, 0, -.24), (.80, 0, -.50)], .044, 'chitine', .55, 10), griffe_([(.31, 0, .33), (.345, 0, .40), (.31, 0, .49)], .023, 'chitine_r', .6, 5), griffe_([(.68, 0, .01), (.74, 0, .035), (.80, 0, .10)], .014, 'chitine_r', .7, 4)])


def rj_bras():
    P = os_([(0, .05, -.05), (.05, -.05, .08), (.10, -.12, .20)], [.060, .072, .046], 'muscle', .02) + boule((.075, -.045, .085), (.052, .115, .066), 'chitine', .010, axe=(0, -.5, .8), rot=(-58, 0, 0)) + boule((.10, -.10, .185), (.045, .07, .045), 'chitine_r', .010, rot=(-58, 0, 0))
    return assembler('rj_bras', [forme(P, 560, .0038), griffe_([(.105, -.09, .20), (.135, -.02, .28), (.125, .09, .34)], .026, 'chitine_r', .6, 6)])


def rj_faux():
    """la lame : l'avant-bras s'est allongé jusqu'à n'être plus qu'un tranchant"""
    P = os_([(0, .01, 0), (.015, -.16, .035), (.02, -.30, .055)], [.042, .050, .040], 'muscle', .015) + boule((.018, -.17, .062), (.044, .165, .038), 'chitine', .010, rot=(-10, 0, 0)) + boule((.02, -.305, .055), (.034, .06, .052), 'chitine_r', .010)
    return assembler('rj_faux', [forme(P, 420, .0036), griffe_([(.02, -.27, .062), (.02, -.50, .105), (.02, -.74, .045), (.02, -.93, -.150)], .078, 'os', .20, 13)])


# ---------------------------------------------------------------- Carcasse : un matelot que l'essaim a repris, encore dans sa combinaison
HANCHE = lambda s: (s * .10, .0, .93)
GENOU = lambda s: (s * .140, -.075, .53)


def _jambe(s): return os_([(s * .085, .0, .95), (s * .125, -.055, .72), (s * .140, -.075, .53), (s * .150, .045, .28), (s * .155, .055, .10)], [.092, .080, .058, .058, .042], 'morte', .03)
def _hors(L, o):
    """replace une pièce sur son articulation"""
    for p in L:
        for q in p: q.data.transform(Matrix.Translation((-o[0], -o[1], -o[2])))
    return L


def cc_bassin():
    Q = boule((0, .0, .985), (.165, .115, .115), 'morte', .05) + _jambe(1)[:1] + _jambe(-1)[:1]
    L = [toile_(Q, 900, .034, lambda X: np.minimum(1.06 - X[:, 2], X[:, 2] - .855 + .25 * np.maximum(0, .06 - np.abs(X[:, 0]))), .0048, .011), toile_(Q, 420, .046, lambda X: .024 - np.abs(X[:, 2] - 1.02), .005, .014, 'toile_n', .25, .05)]
    bloc(.03, -.178, 1.02, .070, .022, .058, 'acier', .008); [bloc(x, y, .975, .075, .06, .12, 'toile_', .016, rz=a) for x, y, a in ((-.205, -.05, 70), (-.13, .14, 10))]
    return assembler('cc_bassin', L + [ferraille()])


def _cuisse(s):
    L = [toile_(_jambe(s)[:3], 850, .024, lambda X: np.minimum(np.minimum(X[:, 2] - .475, .985 - X[:, 2]), np.linalg.norm((X - np.array((-.16, -.14, .78))) * np.array((1, .6, .7)), axis=1) - .055), .0048, .011)]
    if s < 0: L.append(forme(os_([(-.125, -.05, .86), (-.142, -.075, .68)], [.074, .066], 'muscle', .02), 220, .0042)); plaque([(-.135, .43), (-.168, .50), (-.172, .58), (-.140, .66)], [.09, .135, .135, .08], 'tole_o', .014, .85, T4(-.137, 0, 0), n=9); L.append(ferraille())
    return assembler('cc_cuisse_g' if s < 0 else 'cc_cuisse_d', _hors(L, HANCHE(s)))
def cc_cuisse_g(): return _cuisse(-1)
def cc_cuisse_d(): return _cuisse(1)


def _tibia(s):
    if s < 0: L = [toile_(_jambe(s)[1:], 850, .016, lambda X: np.minimum(X[:, 2] - .15, .60 - X[:, 2]), .0048, .011)]
    else:                                                    # la toile a lâché sous le genou, l'os affleure
        J = os_([(.140, -.075, .57), (.146, -.035, .40), (.152, .035, .24), (.155, .055, .09)], [.052, .046, .036, .034], 'muscle', .02) + os_([(.146, .01, .42), (.152, .062, .28)], [.044, .036], 'muscle', .02) + os_([(.142, -.108, .53), (.150, -.066, .36), (.155, .012, .14)], [.026, .018, .015], 'os', .006) + boule((.140, -.112, .545), (.040, .028, .045), 'os', .008); L = [forme(J, 640, .0042)]
    B = os_([(s * .157, .055, .07), (s * .157, .055, .235)], [.074, .070], 'toile_n', .03, rel=.35) + os_([(s * .158, .075, .055), (s * .166, -.06, .055), (s * .172, -.165, .040)], [.064, .066, .052], 'toile_n', .03, 1.12, rel=.35) + boule((s * .173, -.170, .050), (.066, .062, .052), 'chitine', .006, rel=.4) + os_([(s * .157, .055, .175), (s * .157, .055, .190)], [.080, .080], 'toile_n', .006, rel=.1)
    L.append(forme(B, 520, .0044)); bloc(s * .172, -.150, .012, .112, .130, .024, 'gomme', .012); bloc(s * .160, .060, .016, .118, .120, .032, 'gomme', .012); L.append(ferraille())
    return assembler('cc_tibia_g' if s < 0 else 'cc_tibia_d', _hors(L, GENOU(s)))
def cc_tibia_g(): return _tibia(-1)
def cc_tibia_d(): return _tibia(1)


def _torse():
    P = os_([(0, .055, -.02), (0, .065, .22), (0, .085, .50), (0, .055, .73)], [.075, .078, .092, .070], 'peau', .04) + os_([(0, -.005, -.02), (0, .0, .20)], [.105, .108], 'muscle', .05, 1.25) + boule((0, .005, .42), (.180, .138, .235), 'peau', .05)
    P += os_([(.03, -.115, .575), (.17, -.045, .625), (.29, .0, .65)], [.046, .066, .078], 'muscle', .035, sym=True) + os_([(.0, .060, .765), (.17, .065, .705), (.29, .02, .66)], [.066, .074, .074], 'muscle', .035, sym=True) + os_([(.17, .06, .55), (.14, .07, .30)], [.068, .040], 'muscle', .04, sym=True) + os_([(0, .03, .70), (0, -.035, .845)], [.066, .054], 'muscle', .03)
    P += boule((.215, .115, .665), (.150, .130, .135), 'muscle', .05); return P                                       # la bosse : c'est de là que ça part


def cc_torse():
    P = _torse()
    for i in range(8):                                       # les côtes, sous la peau
        z = .215 + i * .052; e = math.sqrt(max(.05, 1 - ((z - .42) / .245) ** 2)); a, b = .186 * e, .144 * e
        P += os_([(a * math.cos(t), .005 + b * math.sin(t), z + .035 * math.sin(t)) for t in [math.radians(d) for d in (75, 45, 15, -15, -45, -68)]], [.012] * 6, 'os' if i in (2, 5) else 'peau', .016, sym=True)
    for i in range(6): P += boule((0, .150 + .022 * math.sin(i * .6), .08 + i * .11), (.020, .030, .024), 'os', .020)          # la colonne
    P += os_([(.0, -.128, .55), (.0, -.146, .44)], [.018, .016], 'os', .015) + trou((.025, -.150, .325), (.060, .075, .135), k=.018, rot=(0, 0, 0)) + trou((-.01, -.125, .20), (.045, .060, .08), k=.02)
    P += boule((.320, .080, .775), (.150, .170, .070), 'chitine', .008, axe=(1, 0, 0), rot=(10, 26, 0)) + boule((.190, .150, .800), (.125, .150, .066), 'chitine', .008, axe=(1, 0, 0), rot=(-10, 10, 0)) + boule((.150, .235, .680), (.110, .070, .120), 'chitine', .008, axe=(1, 0, 0), rot=(-20, 0, 0)) + boule((.140, .235, .530), (.080, .055, .100), 'chitine', .008, axe=(1, 0, 0), rot=(-8, 0, 0))
    L = [forme(P, 3300, .0046), oeil_((.028, -.094, .345), .017), oeil_((.0, -.086, .275), .010)]
    for i in range(5):                                       # côtes cassées au bord de la plaie
        for s in (-1, 1): z = .225 + i * .050; w = .078 - .006 * abs(i - 2); L.append(griffe_([(.02 + s * w, -.128, z + .012), (.02 + s * (w * .82), -.176, z), (.02 + s * (w * (.30 + .14 * ((i + s) % 2))), -.186, z - .014)], .0125, 'os', .75, 5))
    for Q, r in (([(.17, .20, .78), (.22, .33, .92), (.17, .48, 1.05)], .040), ([(.31, .14, .78), (.41, .25, .90), (.43, .39, .98)], .034), ([(.06, .20, .74), (.05, .33, .84), (.0, .46, .88)], .030)): L.append(griffe_(Q, r, 'chitine_r', .65, 8))
    G = [p for p in _torse()][:-1]; L.append(toile_(G, 1900, .030, lambda X: np.minimum(np.minimum(np.maximum(X[:, 1] - .035, -X[:, 0] - .095), np.linalg.norm(X - np.array((.24, .09, .69)), axis=1) - .205), np.minimum(.745 - X[:, 2], X[:, 2] + .06)), .005, .011))
    for k, (c, R, z0) in enumerate((((-.300, .015, .655), (.125, .140, .125), .665), ((-.318, .015, .600), (.118, .128, .120), .590))):      # épaulière : deux coques bombées, l'une sous l'autre
        L.append(toile_(boule(c, R, 'os', .01), (520, 380)[k], .026 - .010 * k, lambda X, z0=z0: np.minimum(np.minimum(X[:, 2] - z0 + .35 * (X[:, 0] + .30), -.215 - X[:, 0] + .4 * (X[:, 2] - .70)), z0 + .16 - X[:, 2] + .02), .0045, .014, 'tole_o' if not k else 'tole_i', effil=.18))
    bloc(-.06, .225, .36, .235, .115, .34, 'tole_r', .030, rz=5); bloc(-.06, .292, .42, .15, .035, .16, 'gomme', .010, rz=5); [bloc(-.06, .312, .37 + i * .035, .13, .012, .012, 'acier', .003, rz=5) for i in range(4)]; tube((-.205, .235, .20), (-.205, .235, .50), .042, 'tole_i', 14, .012); [tube((-.205, .235, z), (-.205, .235, z + .02), .047, 'acier', 14, .004) for z in (.25, .43)]
    cable([(-.12, .27, .54), (-.24, .22, .66), (-.22, .02, .75), (-.10, -.09, .73)], .017, 'gomme', 8); cable([(-.02, .27, .20), (.08, .25, .06), (.13, .10, .02)], .013, 'gomme', 7); bloc(.200, -.165, .520, .085, .050, .075, 'acier', .010, rz=20); bloc(.200, -.186, .505, .055, .012, .018, 'gomme', .003, rz=20)
    for a in range(12):                                      # collier du casque, arraché d'un côté
        if a in (0, 1, 7, 8, 9, 10, 11): continue
        t = math.radians(a * 30); bloc(.142 * math.cos(t), .137 * math.sin(t) - .01, .770 - .012 * math.cos(t), .026, .078, .046, 'acier', .008, rz=math.degrees(t))
    return assembler('cc_torse', L + [ferraille()])


def coquille(R, z0, z1, a0, a1, mat, ep=.016, n=9, m=8, ecrase=(1, 1.08, 1.05), M=None):
    """morceau de casque : portion de sphère épaisse (angles en degrés, 0 = droite, -90 = devant)"""
    bm = bmesh.new(); V = []
    for r in (R, R - ep):
        L = []
        for j in range(m + 1):
            f = math.radians(z0 + (z1 - z0) * j / m); L.append([bm.verts.new((r * math.cos(f) * math.cos(a) * ecrase[0], r * math.cos(f) * math.sin(a) * ecrase[1], r * math.sin(f) * ecrase[2])) for a in [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]])
        V.append(L)
    for k, L in enumerate(V):
        for j in range(m):
            for i in range(n): q = (L[j][i], L[j][i + 1], L[j + 1][i + 1], L[j + 1][i]); bm.faces.new(q if not k else q[::-1])
    A, B = V
    for j in range(m):
        for i in (0, n): bm.faces.new((A[j][i], A[j + 1][i], B[j + 1][i], B[j][i]))
    for i in range(n):
        for j in (0, m): bm.faces.new((A[j][i], A[j][i + 1], B[j][i + 1], B[j][i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5); o = F._obj(bm, mat, .003, lisse=40)
    if M: o.data.transform(M)
    return o


def cc_tete():
    # le visage est encore là : la peau a séché sur le crâne, l'essaim a pris l'arrière
    P = boule((0, .02, .065), (.080, .108, .092), 'peau', .03) + os_([(0, -.062, .055), (0, -.082, -.005), (0, -.088, -.036)], [.060, .044, .034], 'peau', .03, 1.02) + os_([(.050, -.088, .010), (.046, -.070, -.045), (.052, -.030, -.065)], [.0065, .0050, .0060], 'muscle', .010, sym=True) + os_([(.028, -.112, -.012), (.022, -.112, -.048)], [.0060, .0040], 'peau', .010, sym=True) + os_([(0, .05, -.02), (0, .06, -.17)], [.048, .056], 'muscle', .03) + os_([(.035, .02, -.05), (.040, .035, -.19)], [.015, .017], 'muscle', .014, sym=True)
    P += os_([(.010, -.112, .076), (.040, -.108, .086), (.070, -.070, .080), (.080, -.02, .070)], [.012, .016, .015, .012], 'peau', .012, sym=True) + os_([(.026, -.112, .012), (.060, -.082, .020), (.076, -.030, .026), (.078, .02, .020)], [.012, .015, .013, .010], 'peau', .012, sym=True)
    P += os_([(0, -.122, .058), (0, -.136, .024)], [.010, .009], 'peau', .012) + trou((.036, -.116, .045), (.0225, .044, .0150), k=.012, rot=(0, 12, 0), sym=True) + trou((.0, -.136, .008), (.012, .022, .013), k=.006) + trou((.064, -.062, -.020), (.018, .040, .030), 'morte', .018, sym=True) + trou((0, -.108, -.062), (.040, .050, .022), k=.008)
    P += boule((.045, .085, .110), (.075, .095, .062), 'chitine', .010, axe=(1, 0, 0), rot=(-14, 18, 0)) + boule((.075, .045, .060), (.030, .080, .055), 'chitine_r', .012, rot=(0, 10, 0)) + boule((.035, .150, .075), (.066, .070, .062), 'chitine', .010, axe=(1, 0, 0))
    L = [forme(P, 2100, .0027), oeil_((.035, -.098, .045), .0048), oeil_((-.035, -.098, .045), .0040)]
    for i in range(9): x = (i - 4) * .0105; L.append(griffe_([(x, -.124 + abs(i - 4) ** 1.6 * .0032, -.036), (x * 1.04, -.131 + abs(i - 4) ** 1.6 * .0032, -.046), (x, -.127 + abs(i - 4) ** 1.6 * .0032, -.052 - .005 * ((i * 5) % 4))], (.0062, .0048, .0070)[i % 3], 'dent', .85, 3))
    for Q, r in (([(.075, .10, .135), (.135, .21, .185), (.130, .34, .165)], .025), ([(.03, .14, .135), (.055, .26, .205), (.03, .38, .205)], .023), ([(.085, .03, .095), (.140, .10, .125), (.160, .19, .110)], .017)): L.append(griffe_(Q, r, 'chitine_r', .65, 7))
    # ce qui reste du casque : une coque éclatée, à gauche et derrière
    C = boule((0, .02, .045), (.150, .162, .160), 'os', .01); f = lambda X: np.minimum(X[:, 1] * 1.0 - X[:, 0] * .85 - .045 - .25 * np.maximum(0, X[:, 2] - .10), X[:, 2] + .085)
    L.append(toile_(C, 700, .022, f, .0040, .013, 'tole_i', effil=.75)); L.append(toile_(C, 260, .034, lambda X: np.minimum(f(X) - .035, .026 - np.abs(X[:, 0] + .02)), .0042, .012, 'tole_o', effil=.1)); bloc(-.183, .03, .06, .030, .085, .085, 'acier', .012); tube((-.19, -.045, .075), (-.19, -.085, .075), .019, 'acier', 10, .004)
    cable([(-.06, .10, -.08), (-.13, .15, -.14), (-.10, .18, -.24)], .012, 'gomme', 6); return assembler('cc_tete', L + [ferraille()])


def cc_machoire():
    P = os_([(.066, .070, .045), (.060, .025, -.020), (.036, -.038, -.036), (0, -.058, -.040)], [.013, .015, .014, .017], 'peau', .014, sym=True) + os_([(0, .02, -.030), (0, -.035, -.044)], [.024, .018], 'muscle', .02, 1.5) + os_([(.066, .062, .055), (.058, .0, -.010)], [.007, .006], 'muscle', .008, sym=True)
    L = [forme(P, 520, .0026)]
    for i in range(8): x = (i - 3.5) * .0105; y = -.064 + abs(i - 3.5) ** 1.6 * .0034; L.append(griffe_([(x, y, -.032), (x * 1.04, y - .007, -.012), (x, y - .002, -.004 + .006 * ((i * 3) % 4))], (.0060, .0070, .0050)[i % 3], 'dent', .85, 3))
    return assembler('cc_machoire', L)


def cc_bras():
    """le bras qui reste humain : maigre, dans sa manche déchirée, des doigts trop longs"""
    e, c, m = (.02, .0, -.02), (.065, -.09, -.40), (.03, -.36, -.76); H = os_([e, (.055, -.03, -.20), c], [.074, .060, .044], 'morte', .03)
    P = H + os_([c, (.060, -.18, -.52), m, (.030, -.40, -.82)], [.044, .048, .028, .030], 'peau', .02) + os_([(.075, -.13, -.44), (.045, -.35, -.75)], [.017, .012], 'muscle', .010) + os_([(.045, -.13, -.47), (.022, -.35, -.75)], [.015, .011], 'os', .008) + boule((.030, -.425, -.855), (.044, .026, .060), 'peau', .018, axe=(0, 0, 1), rot=(18, 0, 0)); L = []
    for i, x in enumerate((-.036, -.012, .013, .037)):       # phalanges, une à une
        l = (.86, 1.02, 1., .84)[i]; q = [(.030 + x * .8, -.44, -.895), (.030 + x * 1.35, -.475, -.895 - .085 * l), (.030 + x * 1.6, -.478, -.895 - .165 * l), (.030 + x * 1.55, -.455, -.895 - .225 * l)]; P += os_(q, [.0125, .0115, .0105, .009], 'morte', .006) + [w for z in q[1:3] for w in boule(z, (.0145,) * 3, 'morte', .008)]; L.append(griffe_([q[3], (q[3][0], -.445, q[3][2] - .035), (q[3][0], -.415, q[3][2] - .075)], .0095, 'os', .7, 4))
    P += os_([(-.010, -.40, -.83), (-.045, -.425, -.885), (-.055, -.44, -.95)], [.014, .012, .010], 'morte', .008); L.append(griffe_([(-.055, -.44, -.945), (-.056, -.435, -.98), (-.050, -.41, -1.01)], .009, 'os', .7, 4))
    L.append(forme(P, 1250, .0036)); L.append(toile_(H + os_([c, (.060, -.18, -.52)], [.046, .050], 'morte', .03), 800, .024, lambda X: np.minimum(X[:, 2] + .50 + .6 * (X[:, 1] + .12), .06 - X[:, 2]), .0046, .010))
    return assembler('cc_bras', L)


def cc_bras_g():
    """le bras que l'essaim a refait : une masse, des écailles, trois lames"""
    P = os_([(.03, .0, .0), (.075, -.03, -.20), (.085, -.09, -.40)], [.125, .104, .074], 'muscle', .04) + os_([(.02, -.06, -.06), (.03, -.10, -.32)], [.066, .040], 'muscle', .025) + os_([(.085, -.09, -.40), (.080, -.19, -.55), (.050, -.32, -.72), (.040, -.41, -.86)], [.076, .118, .094, .070], 'muscle', .04)
    P += os_([(.030, -.17, -.46), (.010, -.30, -.70)], [.040, .026], 'gueule', .015) + os_([(.04, -.41, -.86), (.04, -.45, -.94)], [.070, .062], 'muscle', .03, 1.35, dos=(0, 1, 0))
    for y, z, w, a in ((-.105, -.440, .092, 34), (-.185, -.555, .108, 36), (-.275, -.665, .098, 38), (-.355, -.765, .078, 38)): P += boule((.158, y - .012, z), (.062, w * .92, w * 1.05), 'chitine', .008, axe=(0, 1, 0), rot=(-a, 14, 0))
    P += boule((.115, .010, -.06), (.100, .150, .130), 'chitine', .008, axe=(0, 1, 0), rot=(0, 24, 0)) + boule((.150, -.02, -.215), (.062, .125, .120), 'chitine', .008, axe=(0, 1, 0), rot=(-12, 14, 0)) + boule((.150, -.055, -.340), (.045, .090, .080), 'chitine', .008, axe=(0, 1, 0), rot=(-20, 10, 0)); L = []
    for i, x in enumerate((-.058, .000, .060)):
        l = (.92, 1.12, 1.)[i]; q = [(.04 + x * .9, -.47, -.95), (.04 + x * 1.35, -.53, -1.01), (.04 + x * 1.5, -.575, -1.06)]; P += os_(q, [.040, .036, .030], 'muscle', .012) + boule((.04 + x * 1.35, -.545, -1.005), (.034, .034, .050), 'chitine_r', .008, rot=(-30, 0, 0)); L.append(griffe_([(.04 + x * 1.45, -.56, -1.04), (.04 + x * 1.8, -.66, -1.04 - .17 * l), (.04 + x * 1.75, -.66, -1.04 - .33 * l), (.04 + x * 1.4, -.56, -1.04 - .47 * l)], .040, 'os', .36, 10))
    L.append(griffe_([(-.02, -.42, -.88), (-.085, -.47, -.98), (-.075, -.45, -1.12)], .030, 'os', .5, 7)); L += [griffe_(q, r, 'chitine_r', .6, 6) for q, r in (([(.10, -.03, -.42), (.13, .10, -.44), (.12, .22, -.36)], .036), ([(.155, -.14, -.52), (.23, -.10, -.50), (.28, -.02, -.42)], .026), ([(.150, -.25, -.66), (.215, -.22, -.63), (.26, -.15, -.56)], .021))]
    L.append(forme(P, 1900, .0044)); return assembler('cc_bras_g', L)


# ---------------------------------------------------------------- Sentinelle : le drone de sécurité du bord
def carene(A='tole_a', B='tole_i'):
    """la machine elle-même, sans rien dessus : une proue basse, un oeil au fond d'une fente (A, B : tôles). Sert aussi à l'Intendant (equipement.py)"""
    coque([(.0, -.47, .070), (.075, -.44, .085), (.175, -.30, .135), (.215, -.05, .175), (.185, .20, .185), (.12, .30, .150), (.0, -.40, .140), (.0, -.10, .245), (.0, .22, .235), (.10, -.12, .225), (.10, .18, .220), (.215, -.05, .105), (.175, -.28, .075), (.18, .22, .09)], A, .010, sym=True)      # le front, en visière
    coque([(.0, -.36, -.065), (.070, -.35, -.070), (.150, -.24, -.060), (.185, -.02, -.050), (.150, .20, -.03), (.0, -.27, -.175), (.065, -.24, -.180), (.105, -.03, -.215), (.080, .18, -.170), (.0, .22, -.14)], A, .010, sym=True)                             # la mâchoire
    coque([(.150, -.27, .09), (.150, -.27, -.07), (.175, .20, .13), (.160, .20, -.07), (.0, -.28, .09), (.0, -.28, -.07)], 'noir', .004, sym=True)      # le creux de la fente
    for s in (-1, 1):
        coque([(s * x, y, z) for x, y, z in ((.165, -.33, .110), (.235, -.20, .130), (.255, .04, .160), (.215, .17, .165), (.225, -.18, .010), (.250, .04, -.030), (.215, .17, -.01), (.190, -.26, .030), (.200, .02, .180), (.205, .0, -.06))], B if s > 0 else A, .008)   # joues
        bloc(s * .268, -.01, .07, .030, .15, .085, 'acier', .008, rx=6); [bloc(s * .286, -.055 + q * .045, .072, .010, .020, .060, 'gomme', .003, rx=6) for q in range(3)]
        bloc(s * .315, .02, .0, .13, .13, .11, 'acier', .022); tube((s * .36, .02, 0), (s * .425, .02, 0), .070, 'gomme', 12, .010); tube((s * .345, .02, 0), (s * .365, .02, 0), .082, 'acier', 12, .006)
        # les tuyères : deux caissons basculés, au-dessus et derrière
        n = [bloc(0, 0, 0, .150, .290, .150, A, .030, haut=(.72, .80)), bloc(0, .02, .078, .085, .16, .020, 'tole_r' if s < 0 else B, .006), bloc(0, -.010, -.085, .125, .235, .040, 'acier', .010), *[bloc(0, -.090 + q * .042, -.106, .105, .016, .020, 'noir', .002) for q in range(5)], *[bloc(0, .150, -.045 + q * .034, .110, .016, .014, 'gomme', .003) for q in range(4)], bloc(s * .078, -.02, .0, .014, .10, .060, 'gomme', .004)]
        for o in n: o.data.transform(T4(s * .285, .175, .225, -14, s * 16, s * -7))
        tube((s * .16, .14, .16), (s * .245, .165, .205), .040, 'acier', 10, .006); cable([(s * .17, .06, .20), (s * .24, .02, .27), (s * .285, .10, .30)], .013, 'gomme', 6)
    bloc(.060, .03, .238, .090, .26, .016, 'tole_o', .005, rx=1); [bloc(-.075, -.02 + q * .055, .236, .070, .022, .014, 'gomme', .003, rx=2) for q in range(4)]
    # l'oeil : un canon optique qui sort de la fente, deux petits à côté
    tube((.0, -.26, .012), (.0, -.375, .008), .058, 'acier', 16, .010); tube((.0, -.365, .008), (.0, -.398, .007), .047, 'gomme', 16, .008, r2=.052); tube((.0, -.386, .007), (.0, -.402, .007), .033, 'oeil', 16, .004); [tube((x, -.27, z), (x, -.335, z), .020, 'acier', 10, .004) for x, z in ((.100, .020), (.092, -.030))]; [tube((x, -.330, z), (x, -.342, z), .012, 'oeil', 10, .002) for x, z in ((.100, .020), (.092, -.030))]
    tube((-.120, .20, .20), (-.165, .30, .60), .007, 'acier', 5, 0); tube((-.090, .22, .20), (-.105, .30, .47), .005, 'acier', 5, 0); bloc(.0, .285, .05, .20, .11, .17, 'tole_r', .024); [bloc(0, .345, -.005 + q * .038, .150, .022, .016, 'gomme', .004) for q in range(4)]
    cable([(.08, .30, .10), (.17, .34, .02), (.12, .22, -.12)], .015, 'gomme', 6); cable([(-.06, .32, .0), (-.10, .33, -.12), (-.03, .16, -.19)], .018, 'gomme', 6)


def sn_corps():
    """le drone de garde du bord, éventré : l'essaim s'est logé dedans et le pilote"""
    carene()
    L = [ferraille()]
    # la chair : elle sort par le flanc gauche, tient le front, se tend sous la mâchoire
    P = os_([(-.05, -.20, -.06), (-.155, -.27, .0), (-.215, -.20, .10), (-.195, -.05, .215), (-.10, .10, .245)], [.030, .040, .046, .042, .026], 'muscle', .03) + os_([(-.13, -.30, -.02), (-.20, -.27, .06), (-.15, -.22, .165), (-.06, -.16, .225)], [.018, .025, .022, .012], 'muscle', .02) + os_([(-.215, -.12, .09), (-.27, .0, .13), (-.27, .13, .13)], [.040, .040, .026], 'muscle', .03)
    P += os_([(.06, -.05, -.19), (.12, .06, -.17), (.15, .19, -.08)], [.030, .034, .024], 'muscle', .02) + os_([(-.08, -.10, -.19), (.0, -.05, -.225), (.0, .10, -.20)], [.034, .050, .055], 'muscle', .03) + boule((-.205, -.165, .165), (.070, .115, .060), 'chitine', .010, axe=(1, 0, 0), rot=(18, -34, 0)) + boule((-.185, -.03, .235), (.075, .110, .048), 'chitine', .010, axe=(1, 0, 0), rot=(4, -22, 0)) + boule((-.120, .100, .262), (.070, .100, .040), 'chitine', .010, axe=(1, 0, 0), rot=(-10, -10, 0))
    P += [w for x, y, z, r in ((-.150, -.300, .045, .021), (-.118, -.312, .012, .015), (-.176, -.272, .012, .016)) for w in boule((x, y, z), (r,) * 3, 'gueule', .006)]
    L.append(forme(P, 2300, .0044)); L += [oeil_((-.150, -.317, .046), .009), oeil_((-.118, -.324, .012), .0065)]
    for Q, r in (([(-.20, -.10, .25), (-.27, -.02, .37), (-.25, .13, .44)], .034), ([(-.17, .04, .27), (-.21, .14, .36), (-.17, .27, .38)], .026), ([(-.25, -.16, .14), (-.35, -.13, .20), (-.40, -.03, .22)], .026)): L.append(griffe_(Q, r, 'chitine_r', .6, 7))
    for x, l in ((-.095, .13), (-.045, .17), (.035, .15), (.085, .11)): L.append(griffe_([(x, -.285, -.125), (x * 1.15, -.365, -.150 - l * .35), (x * 1.1, -.345, -.140 - l)], .021, 'os', .6, 6))      # des crocs sous la proue
    return assembler('sn_corps', L)


def sn_queue():
    """ce qui pend dessous : une échine, des câbles, un crochet ; origine : sous la coque"""
    q = [(0, .0, .0), (.0, .045, -.17), (.0, .035, -.34), (.0, -.015, -.50), (.0, -.045, -.62)]; P = os_(q, [.066, .050, .038, .028, .020], 'muscle', .03) + os_([(.045, .0, .0), (.055, .06, -.16), (.020, .045, -.34)], [.024, .020, .010], 'gueule', .012, sym=True); L = []
    for i in range(9):
        t = i / 8 * 3.6; n = min(3, int(t)); u = t - n; c = [a + (b - a) * u for a, b in zip(q[n], q[n + 1])]; g = 1 - .07 * i; P += boule((0, c[1] + .042 * g, c[2]), (.040 * g, .030 * g, .026 * g), 'os', .012)
        if i % 2 == 0 and i < 8: L += [griffe_([(s * .035 * g, c[1] + .01, c[2]), (s * .115 * g, c[1] - .02, c[2] - .03), (s * .100 * g, c[1] - .105 * g, c[2] - .055)], .015 * g, 'os', .6, 5) for s in (-1, 1)]
        if i % 2: L.append(griffe_([(0, c[1] + .055 * g, c[2] + .01), (0, c[1] + .12 * g, c[2] - .02), (0, c[1] + .145 * g, c[2] - .085)], .017 * g, 'chitine_r', .6, 5))
    L.append(griffe_([(0, -.035, -.60), (0, -.095, -.72), (0, -.045, -.86), (0, .075, -.88)], .036, 'os', .42, 10)); L.append(forme(P, 1100, .0042))
    cable([(.06, .02, .02), (.13, .08, -.16), (.07, .10, -.33), (.09, .06, -.52)], .012, 'gomme', 6); cable([(-.06, .03, .02), (-.11, .10, -.20), (-.10, .02, -.42)], .015, 'gomme', 6); tube((-.10, .02, -.42), (-.10, .005, -.47), .020, 'acier', 8, .004); tube((.09, .06, -.52), (.092, .055, -.555), .016, 'acier', 8, .003); tube((0, .0, .05), (0, .0, -.03), .085, 'acier', 12, .012)
    return assembler('sn_queue', L + [ferraille()])


def sn_canon():
    """canon rotatif sous carter ; origine : l'axe de l'épaule"""
    coque([(-.06, .16, .07), (.07, .16, .06), (-.075, .10, -.09), (.08, .10, -.08), (-.07, -.14, .085), (.075, -.14, .070), (-.06, -.20, -.06), (.065, -.20, -.055), (0, -.02, .105)], 'tole_a', .010); bloc(.055, .0, .02, .055, .15, .085, 'tole_o', .010); bloc(0, .02, .100, .065, .13, .026, 'acier', .008)
    tube((0, -.16, -.005), (0, -.235, -.005), .062, 'acier', 12, .010); [tube((.034 * math.cos(a), -.22, -.005 + .034 * math.sin(a)), (.034 * math.cos(a), -.56, -.005 + .034 * math.sin(a)), .0145, 'acier', 7, .002) for a in [math.tau * i / 5 for i in range(5)]]
    [tube((0, y, -.005), (0, y - .028, -.005), .056, 'gomme' if n else 'acier', 12, .005) for n, y in enumerate((-.36, -.50))]; bloc(0, .185, -.02, .095, .11, .11, 'tole_r', .018); bloc(.012, .06, -.135, .095, .15, .085, 'acier', .012); cable([(.02, .20, .04), (.10, .10, .12), (.03, -.08, .10)], .013, 'gomme', 6)
    L = [ferraille()]; P = os_([(-.10, .06, .02), (-.02, .03, .095), (.02, -.08, .09)], [.030, .026, .014], 'muscle', .015) + os_([(-.10, .03, -.04), (-.03, -.04, -.10), (.02, -.14, -.07)], [.026, .022, .012], 'muscle', .015); L.append(forme(P, 520, .0042)); return assembler('sn_canon', L)


PIECES = (rj_corps, rj_abdomen, rj_tete, rj_mandibule, rj_patte, rj_bras, rj_faux, cc_bassin, cc_cuisse_g, cc_cuisse_d, cc_tibia_g, cc_tibia_d, cc_torse, cc_tete, cc_machoire, cc_bras, cc_bras_g, sn_corps, sn_queue, sn_canon)


def montage(P):
    I = Matrix.Identity(4); mi = Matrix.Scale(-1, 4, (1, 0, 0)); cote = lambda s: I if s > 0 else mi
    rj = [(P['rj_corps'], I), (P['rj_abdomen'], T4(0, .36, .5)), (P['rj_tete'], T4(0, -.30, .56))]
    for s in (-1, 1):
        rj.append((P['rj_mandibule'], T4(s * .075, -.47, .50) @ cote(s)))
        for i, z in enumerate((.16, 0, -.18)): rj.append((P['rj_patte'], T4(s * .17, -z, .5, 0, 0, (1 - i) * -s * 24) @ cote(s)))
        rj += [(P['rj_bras'], T4(s * .15, -.2, .6) @ cote(s)), (P['rj_faux'], T4(s * .25, -.32, .80, 66) @ cote(s))]
    t = T4(0, 0, 1., 26); h = t @ T4(0, -.05, .84, -17); cc = [(P['cc_bassin'], I), *[(P[f'cc_{n}_{c}'], T4(*o(s))) for c, s in (('g', -1), ('d', 1)) for n, o in (('cuisse', HANCHE), ('tibia', GENOU))], (P['cc_torse'], t), (P['cc_tete'], h), (P['cc_machoire'], h @ T4(0, -.08, -.08, 14))] + [(P['cc_bras_g' if s > 0 else 'cc_bras'], t @ T4(s * .3, 0, .65, -12) @ cote(s)) for s in (-1, 1)]
    sn = [(P['sn_corps'], T4(0, 0, 1.3)), (P['sn_queue'], T4(0, .07, 1.12))] + [(P['sn_canon'], T4(s * .47, -.0, 1.3) @ cote(s)) for s in (-1, 1)]
    return rj, cc, sn


def tout(quoi=None):
    """{nom: (fin, léger)} ; GR=2 : grossier et rapide"""
    P = {}
    for f in PIECES:
        if quoi and f.__name__[:2] not in quoi and f.__name__ not in quoi: continue
        r = f(); P[f.__name__] = r if isinstance(r, list) else assembler(f.__name__, [dur(r)])
    return P


if __name__ == '__main__':
    vider(); matieres(); matiere_vivant()
    if sys.argv[1:2] == ['apercu']:                          # QUOI=rj,cc GR=2 python3 creatures.py apercu IMAGE [leger]
        for n, m in list(MATS.items()):                      # tôles simplifiées : on juge les formes en moins d'une minute
            if n not in ('vivant', 'oeil'): c = tuple(m['teinte']); q = bpy.data.materials.new(n); q.use_nodes = True; b = q.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*[v * .7 for v in c], 1); b.inputs['Roughness'].default_value = .6; b.inputs['Metallic'].default_value = float(n == 'acier'); MATS[n] = q
        P = tout(os.environ.get('QUOI', 'rj,cc,sn').split(',')); k = int(sys.argv[3:4] == ['leger'])
        class D(dict): __missing__ = lambda s, k: None
        for p in P.values():
            for o in p: o.location = (0, 0, -90)
        gs = [[(o, M) for o, M in g if o] for g in montage(D({n: p[k] for n, p in P.items()}))]; regarder([g for g in gs if g], sys.argv[2])
    else:
        P = tout(); ECH = 2.5                                 # cuite agrandie : l'usure de la tôle garde un grain fin
        for p in P.values():
            for o in p: o.data.transform(Matrix.Scale(ECH, 4))
        cuire_fin('essaim', list(P.values()), RES, SPP, SORTIE)
